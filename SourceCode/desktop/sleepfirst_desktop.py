"""眠时 SleepFirst 桌面应用：内嵌静态服务器 + WebView2 原生窗口。

双击 exe 后：
1. 在 127.0.0.1 的固定端口启动本地静态服务；
2. 用系统自带的 Edge WebView2 打开应用窗口，无需联网；
3. 睡眠记录保存在本机 WebView2 用户数据目录中，关闭窗口即退出。

如果 WebView2 不可用，会退回到系统默认浏览器打开，功能保持一致。
"""
from __future__ import annotations

import ctypes
import json
import mimetypes
import os
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_NAME = "眠时 SleepFirst"
APP_VERSION = "3.0.0"
HOST = "127.0.0.1"
PORT_START = 17817
PORT_TRIES = 12
HEALTH_PATH = "/__sleepfirst/health"
CHOOSE_FOLDER_PATH = "/__sleepfirst/choose-export-folder"
SAVE_EXPORT_PATH = "/__sleepfirst/save-export"
SAVE_EXPORT_AS_PATH = "/__sleepfirst/save-export-as"
REVEAL_PATH = "/__sleepfirst/reveal-in-explorer"


def windows_downloads_dir() -> Path:
    """读取 Windows“下载”已知文件夹的真实位置（可能被用户改到 D 盘等）。"""
    import winreg

    try:
        with winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders",
        ) as key:
            raw = winreg.QueryValueEx(key, "{374DE290-123F-4565-9164-39C4925E467B}")[0]
            p = Path(os.path.expandvars(raw))
            if p.is_dir():
                return p
    except Exception:
        pass
    fallback = Path.home() / "Downloads"
    return fallback if fallback.is_dir() else Path.home()


def pick_export_folder() -> str | None:
    """弹出系统原生“浏览文件夹”对话框，返回用户选中的目录；取消时返回 None。"""
    dl_dir = str(windows_downloads_dir()).replace("'", "''")
    ps_script = (
        "Add-Type -AssemblyName System.Windows.Forms; "
        "$dlg = New-Object System.Windows.Forms.FolderBrowserDialog; "
        "$dlg.Description = '选择眠时备份 JSON 的保存文件夹'; "
        "$dlg.ShowNewFolderButton = $true; "
        f"$dl = '{dl_dir}'; "
        "if (Test-Path -LiteralPath $dl) { $dlg.SelectedPath = $dl }; "
        "if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { "
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
        "Write-Output ('__SF_DIR__' + $dlg.SelectedPath) }"
    )
    res = subprocess.run(
        [
            'powershell.exe', '-NoProfile', '-STA',
            '-ExecutionPolicy', 'Bypass', '-Command', ps_script,
        ],
        capture_output=True,
        text=True,
        encoding='utf-8',
        errors='replace',
        timeout=180,
        creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000),
    )
    for line in res.stdout.splitlines():
        if line.startswith('__SF_DIR__'):
            folder = line[len('__SF_DIR__'):].strip()
            if folder and Path(folder).is_dir():
                return str(Path(folder).resolve())
    return None


def pick_export_save_path(filename: str) -> str | None:
    """弹出原生“另存为”窗口（.json 过滤 + 自动补后缀），取消时返回 None。"""
    safe_name = filename.replace("'", "''")
    dl_dir = str(windows_downloads_dir()).replace("'", "''")
    ps_script = (
        "Add-Type -AssemblyName System.Windows.Forms; "
        "$dlg = New-Object System.Windows.Forms.SaveFileDialog; "
        "$dlg.Title = '导出眠时备份 JSON'; "
        "$dlg.Filter = '眠时备份文件 (*.json)|*.json|所有文件 (*.*)|*.*'; "
        "$dlg.DefaultExt = 'json'; "
        "$dlg.AddExtension = $true; "
        "$dlg.OverwritePrompt = $true; "
        f"$dlg.FileName = '{safe_name}'; "
        f"$dl = '{dl_dir}'; "
        "if (Test-Path -LiteralPath $dl) { $dlg.InitialDirectory = $dl }; "
        "if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { "
        "$p = $dlg.FileName; "
        "if (-not $p.ToLower().EndsWith('.json')) { $p = $p + '.json' }; "
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
        "Write-Output ('__SF_FILE__' + $p) }"
    )
    res = subprocess.run(
        [
            'powershell.exe', '-NoProfile', '-STA',
            '-ExecutionPolicy', 'Bypass', '-Command', ps_script,
        ],
        capture_output=True,
        text=True,
        encoding='utf-8',
        errors='replace',
        timeout=180,
        creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0x08000000),
    )
    for line in res.stdout.splitlines():
        if line.startswith('__SF_FILE__'):
            chosen = line[len('__SF_FILE__'):].strip()
            if chosen:
                return str(Path(chosen).resolve())
    return None


def resource_root() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent


def web_root() -> Path:
    frozen_web = resource_root() / "web"
    if frozen_web.is_dir():
        return frozen_web
    # 开发模式：直接读取项目 dist 目录
    return resource_root().parent / "dist"


def app_icon() -> Path | None:
    icon = resource_root() / "app.ico"
    return icon if icon.is_file() else None


def storage_dir() -> Path:
    base = Path(os.environ.get("LOCALAPPDATA") or (Path.home() / "AppData" / "Local"))
    target = base / "SleepFirst" / "WebView2"
    target.mkdir(parents=True, exist_ok=True)
    return target


def get_server_info(port: int) -> dict | None:
    try:
        with urllib.request.urlopen(f"http://{HOST}:{port}{HEALTH_PATH}", timeout=0.45) as response:
            data = json.loads(response.read().decode("utf-8"))
            if data.get("app") == "sleepfirst":
                return data
            return None
    except Exception:
        return None


def focus_existing_window() -> bool:
    """把已经打开的原生窗口切到前台，避免重复开窗口时退化成浏览器标签页。"""
    target_prefix = f"{APP_NAME} v"
    found: list[int] = []

    if not hasattr(ctypes, "WINFUNCTYPE"):
        return False
    enum_proc_type = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
    user32 = ctypes.windll.user32

    def _callback(hwnd, _lparam):
        try:
            if not user32.IsWindowVisible(hwnd):
                return True
            length = user32.GetWindowTextLengthW(hwnd)
            if length > 0:
                buf = ctypes.create_unicode_buffer(length + 1)
                user32.GetWindowTextW(hwnd, buf, length + 1)
                if buf.value.startswith(target_prefix):
                    found.append(hwnd)
                    return False
        except Exception:
            return True
        return True

    cb = enum_proc_type(_callback)
    try:
        user32.EnumWindows(cb, 0)
        if not found:
            return False
        hwnd = found[0]
        SW_RESTORE = 9
        user32.ShowWindow(hwnd, SW_RESTORE)
        user32.SetForegroundWindow(hwnd)
        return True
    except Exception:
        return False


def native_message(text: str, title: str = APP_NAME, flags: int = 0x40) -> None:
    try:
        ctypes.windll.user32.MessageBoxW(0, text, title, flags)
    except Exception:
        pass


class WebHandler(SimpleHTTPRequestHandler):
    """将 /assets 映射到 output_resource/assets，其余路由回退到 SPA 入口。"""

    web_dir: Path
    output_dir: Path
    resource_assets: Path
    server_mode: str = "window"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(self.web_dir), **kwargs)

    def log_message(self, format, *args):  # noqa: A002
        return

    def _candidate(self, relative: str) -> Path | None:
        relative = relative.lstrip("/\\")
        parts = [part for part in relative.replace("\\", "/").split("/") if part not in ("", ".")]
        if any(part == ".." for part in parts):
            return None
        if parts and parts[0] == "assets":
            base = self.resource_assets
            target = (base / Path(*parts[1:])).resolve() if len(parts) > 1 else None
            root = base.resolve()
        else:
            target = (self.output_dir / Path(*parts)).resolve() if parts else None
            root = self.output_dir.resolve()
        if target is None or not target.is_relative_to(root) or not target.is_file():
            return None
        return target

    def _send(self, target: Path, head_only: bool = False):
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if target.suffix.lower() == ".js":
            content_type = "text/javascript; charset=utf-8"
        elif target.suffix.lower() == ".css":
            content_type = "text/css; charset=utf-8"
        elif target.suffix.lower() == ".html":
            content_type = "text/html; charset=utf-8"
        elif target.suffix.lower() == ".json":
            content_type = "application/json; charset=utf-8"
        elif target.suffix.lower() == ".svg":
            content_type = "image/svg+xml"
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache" if target.suffix.lower() == ".html" else "public, max-age=3600")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if not head_only:
            self.wfile.write(data)

    def do_GET(self):  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == HEALTH_PATH:
            payload = json.dumps(
                {
                    "app": "sleepfirst",
                    "version": APP_VERSION,
                    "mode": self.server_mode,
                    "pid": os.getpid(),
                }
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        relative = urllib.parse.unquote(parsed.path)
        target = self._candidate(relative)
        if target is None and not Path(relative).suffix:
            target = self.output_dir / "index.html"
        if target is None:
            self.send_error(404)
            return
        try:
            self._send(target)
        except (BrokenPipeError, ConnectionResetError):
            return

    def _send_json(self, obj: dict, status: int = 200):
        payload = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(payload)

    def _api_authorized(self) -> bool:
        origin = self.headers.get('Origin') or ''
        if origin and not origin.startswith(f'http://{HOST}:'):
            self._send_json({'ok': False, 'error': '非法的请求来源'}, status=403)
            return False
        if self.headers.get('X-SleepFirst-Client') != '1':
            self._send_json({'ok': False, 'error': '缺少本地客户端请求标识'}, status=403)
            return False
        return True

    def _read_json_body(self) -> dict:
        length = int(self.headers.get('Content-Length') or '0')
        if length < 0 or length > 20_000_000:
            raise ValueError('请求体大小超出限制')
        raw = self.rfile.read(length) if length else b'{}'
        data = json.loads(raw.decode('utf-8'))
        if not isinstance(data, dict):
            raise ValueError('请求格式应为 JSON 对象')
        return data

    def do_POST(self):  # noqa: N802
        path = urllib.parse.urlparse(self.path).path
        if path not in (CHOOSE_FOLDER_PATH, SAVE_EXPORT_PATH, SAVE_EXPORT_AS_PATH, REVEAL_PATH):
            self._send_json({'ok': False, 'error': '接口不存在'}, status=404)
            return
        if not self._api_authorized():
            return
        try:
            body_data = self._read_json_body()
            if path == CHOOSE_FOLDER_PATH:
                folder = pick_export_folder()
                if folder is None:
                    self._send_json({'ok': True, 'cancelled': True})
                else:
                    self._send_json({'ok': True, 'cancelled': False, 'path': folder})
                return

            if path in (SAVE_EXPORT_PATH, SAVE_EXPORT_AS_PATH):
                filename = Path(str(body_data.get('filename') or '眠时_备份.json')).name
                if not filename.lower().endswith('.json'):
                    filename += '.json'
                content = body_data.get('content')
                if content is None:
                    content = json.dumps(body_data.get('data', {}), ensure_ascii=False, indent=2)
                elif not isinstance(content, str):
                    content = json.dumps(content, ensure_ascii=False, indent=2)

                if path == SAVE_EXPORT_AS_PATH:
                    chosen_file = pick_export_save_path(filename)
                    if chosen_file is None:
                        self._send_json({'ok': True, 'cancelled': True})
                        return
                    target_file = Path(chosen_file)
                    if not target_file.parent.is_dir():
                        self._send_json({'ok': False, 'error': '保存目录不存在或不可访问'}, status=400)
                        return
                    target_file.write_text(content, encoding='utf-8')
                    self._send_json({
                        'ok': True, 'cancelled': False,
                        'path': str(target_file), 'size': target_file.stat().st_size,
                    })
                    return

                folder_str = str(body_data.get('folder') or '').strip()
                folder_path = Path(folder_str).resolve() if folder_str else None
                if folder_path is None or not folder_path.is_dir():
                    self._send_json({'ok': False, 'error': '选择的保存文件夹不存在或不可访问'}, status=400)
                    return
                target_file = folder_path / filename
                target_file.write_text(content, encoding='utf-8')
                self._send_json({'ok': True, 'path': str(target_file), 'size': target_file.stat().st_size})
                return

            if path == REVEAL_PATH:
                target_file = Path(str(body_data.get('path') or ''))
                if not target_file.is_absolute() or not target_file.is_file():
                    self._send_json({'ok': False, 'error': '备份文件不存在，无法定位'}, status=400)
                    return
                subprocess.Popen(['explorer.exe', f'/select,{target_file.resolve()}'])
                self._send_json({'ok': True})
                return
        except subprocess.TimeoutExpired:
            self._send_json({'ok': False, 'error': '导出窗口超时已关闭，请重新点击导出'}, status=504)
        except json.JSONDecodeError:
            self._send_json({'ok': False, 'error': '请求内容不是有效 JSON'}, status=400)
        except OSError as exc:
            self._send_json({'ok': False, 'error': f'文件写入失败：{exc}'}, status=500)
        except Exception as exc:  # noqa: BLE001
            self._send_json({'ok': False, 'error': str(exc)}, status=500)

    def do_HEAD(self):  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        relative = urllib.parse.unquote(parsed.path)
        target = self._candidate(relative)
        if target is None and not Path(relative).suffix:
            target = self.output_dir / "index.html"
        if target is None:
            self.send_error(404)
            return
        self._send(target, head_only=True)


def start_server(web_dir: Path, mode: str = "window") -> tuple[ThreadingHTTPServer, int]:
    output_dir = web_dir / "output"
    resource_assets = web_dir / "output_resource" / "assets"
    if not (output_dir / "index.html").is_file() or not resource_assets.is_dir():
        raise FileNotFoundError("找不到内嵌的网页文件，请重新打包或检查 dist 构建。")

    handler = type(
        "SleepFirstHandler",
        (WebHandler,),
        {
            "web_dir": web_dir,
            "output_dir": output_dir,
            "resource_assets": resource_assets,
            "server_mode": mode,
        },
    )

    last_error = None
    for port in range(PORT_START, PORT_START + PORT_TRIES):
        try:
            server = ThreadingHTTPServer((HOST, port), handler)
            server.daemon_threads = True
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            return server, port
        except OSError as exc:
            last_error = exc
            continue
    raise RuntimeError(f"无法启动本地服务：{last_error}")


def browser_fallback(url: str, reason: str) -> None:
    webbrowser.open(url)
    native_message(
        f"内置应用窗口未能启动，已改用系统默认浏览器打开：\n{url}\n\n"
        f"原因：{reason}\n\n点击“确定”后程序将退出，浏览器中的页面可继续使用。",
        APP_NAME,
    )


def run_native_window(url: str, server: ThreadingHTTPServer | None) -> bool:
    try:
        import webview
    except Exception as exc:  # pragma: no cover - 回退路径
        browser_fallback(url, f"缺少 WebView2 组件（{exc}）")
        return False

    icon = app_icon()

    try:
        webview.create_window(
            f"{APP_NAME} v{APP_VERSION}",
            url,
            width=1320,
            height=880,
            min_size=(1000, 680),
            background_color="#F7F7F2",
            text_select=True,
            zoomable=True,
        )
        webview.start(
            gui="edgechromium",
            debug=False,
            private_mode=False,
            storage_path=str(storage_dir()),
            icon=str(icon) if icon else None,
        )
        return True
    except Exception as exc:
        if server is not None:
            try:
                server.shutdown()
            except Exception:
                pass
        browser_fallback(url, str(exc))
        return False


def _stop_owned_server(server: ThreadingHTTPServer | None) -> None:
    if server is None:
        return
    try:
        server.shutdown()
        server.server_close()
    except Exception:
        pass


def main() -> int:
    headless = "--no-gui" in sys.argv
    force_browser = "--browser" in sys.argv

    # 普通双击（不带任何参数）只走原生独立窗口，绝不调用 webbrowser.open。
    if not headless and not force_browser:
        # 屏幕上已有本应用的原生窗口时，直接切到前台。
        if focus_existing_window():
            return 0

        url = ""
        for port in range(PORT_START, PORT_START + PORT_TRIES):
            if get_server_info(port):
                # 若遗留的 --no-gui 后台服务占着端口，借用其本地地址开原生窗口而非打开浏览器。
                url = f"http://{HOST}:{port}/"
                break

        server: ThreadingHTTPServer | None = None
        if not url:
            try:
                server, port = start_server(web_root(), mode="window")
                url = f"http://{HOST}:{port}/"
            except Exception as exc:
                native_message(f"眠时启动失败：\n{exc}", APP_NAME, 0x10)
                return 1

        ok = run_native_window(url, server)
        _stop_owned_server(server)
        return 0 if ok else 1

    url = ""
    server = None
    for port in range(PORT_START, PORT_START + PORT_TRIES):
        info = get_server_info(port)
        if info:
            url = f"http://{HOST}:{port}/"
            break

    if not url:
        try:
            mode = "headless" if headless else "browser"
            server, port = start_server(web_root(), mode=mode)
            url = f"http://{HOST}:{port}/"
        except Exception as exc:
            native_message(f"眠时启动失败：\n{exc}", APP_NAME, 0x10)
            return 1

    if headless:
        print(f"{APP_NAME} 已启动：{url}", flush=True)
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            pass
        finally:
            _stop_owned_server(server)
        return 0

    webbrowser.open(url)
    native_message(
        f"眠时已在系统浏览器中打开：\n{url}\n\n点击“确定”后程序将退出，浏览器中的页面可继续使用。",
        APP_NAME,
    )
    _stop_owned_server(server)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())