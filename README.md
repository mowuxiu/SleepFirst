# 眠时 SleepFirst（v3.0.0）运行环境说明

眠时 SleepFirst 是一个帮助用户记录睡眠、理解作息规律并逐步养成睡眠习惯的本地桌面系统。系统提供睡眠概览、睡眠日记、趋势复盘、习惯计划、关联评估和数据与说明六个页面，并使用基于 NHANES 公开数据离线训练的模型在本地给出短睡眠关联参考。

**边界说明：本系统不用于医疗诊断、睡眠分期、疾病筛查或治疗效果预测。**

> 阅读提示：本文件位于提交目录 `项目源码`（或 GitHub 仓库）的根目录。所有前端与 Python 源码均在 `SourceCode` 子目录中（`package.json`、`requirements.txt` 都在 `SourceCode` 里），下文标注“在 `SourceCode` 目录执行”的命令，请先打开终端进入该目录（例如执行 `cd SourceCode`）后再运行。

---

## 一、开发环境

本项目在本机完成开发、打包和可用性测试的真实环境如下（已在 Windows 10 64 位系统实测打包为单文件 exe 运行）：

| 类别 | 名称与实测版本号 | 说明 |
|---|---|---|
| 操作系统 | Microsoft Windows 10 家庭版 64 位（22H2，版本 10.0.19045） | 同样适用于 Windows 10 / 11 64 位系统 |
| 前端语言与构建 | TypeScript 5.9.3、Vite 8.2.2、Node.js v22.23.2、npm 10.9.8 | 前端开发、构建时使用 Node.js 与 npm |
| 前端框架与主要库 | React 19.2.8、React DOM 19.2.8、react-router-dom 7.18.2、Tailwind CSS 4.3.3、ECharts 5.6.0、lucide-react 1.34.0 | 版本以 `package-lock.json` 锁定值为准 |
| Python 语言 | Python 3.13.16（64 位） | 用于本地桌面服务、模型训练与程序打包 |
| Python 主要库 | pandas 3.1.2、numpy 2.5.5、scikit-learn 1.10.0、matplotlib 3.11.2、pywebview 6.2.1、pyinstaller 6.22.3 | 详见 `SourceCode/requirements.txt` |
| 桌面渲染组件 | Microsoft Edge WebView2 Runtime | Windows 10/11 通常已自带；若电脑未安装，程序会自动退回系统默认浏览器打开 |

---

## 二、依赖安装

按使用目的分三种情况，**只想运行软件看效果的话，不需要安装任何依赖**。

### 情况 1：只运行打包好的程序（推荐，零依赖安装）

- 直接双击运行 `Executable` 文件夹里的 `眠时SleepFirst.exe` 即可。
- 不需要安装 Node.js、npm、Python 或任何第三方库，断网也能正常运行。
- 唯一运行前提是 Windows 10/11 系统（推荐有 Edge WebView2 Runtime，绝大多数 Windows 电脑已预装；没有时程序会自动用浏览器打开）。

### 情况 2：需要从源码运行前端网页（需要 Node.js 环境）

1. 安装 64 位 **Node.js LTS 版本（v22.x，例如 v22.23.2）**。安装向导中务必勾选 **“Add to PATH”**（加入系统环境变量）。
2. 安装完成后，**关闭并重新打开**一个 PowerShell 或命令提示符（cmd）窗口，执行下面两条命令检查是否安装成功（能打印出版本号即正常）：
   ```bash
   node -v
   npm -v
   ```
3. 在终端中进入 `SourceCode` 目录后，执行依赖安装命令（首次运行执行一次即可；项目附带 `package-lock.json` 可锁定版本，`.npmrc` 已配置国内镜像源加速下载）：
   ```bash
   cd SourceCode
   npm install
   ```
   如果团队或学校网络访问默认 npm 官方源更稳定，也可指定源安装：`npm install --registry=https://registry.npmjs.org`。

### 情况 3：需要重新训练模型、用 Python 启动桌面窗口或重新打包 exe（需要 Python 环境）

1. 从 Python 官网安装 **64 位 Python 3.13**（如 3.13.x），安装第一步界面务必勾选 **“Add python.exe to PATH”**。
2. 重新打开终端，在 `SourceCode` 目录（其中包含 `requirements.txt`）执行：
   ```bash
   cd SourceCode
   python -m pip install -r requirements.txt
   ```
   - 若系统提示找不到 `python` 命令，可改用 Windows Python 启动器：`py -m pip install -r requirements.txt`（后续命令中的 `python` 相应换成 `py`）。
   - `requirements.txt` 已包含 `pandas`、`numpy`、`scikit-learn`、`matplotlib`、`pywebview` 和 `pyinstaller`，安装一次即可覆盖全部 Python 侧需求。

---

## 三、运行步骤

### 方式 A：直接运行可执行文件（最简单，推荐课堂演示使用）

1. 打开 `Executable` 文件夹，找到 `眠时SleepFirst.exe`（v3.0.0 单文件版，约 14 MB）。
2. 双击 `眠时SleepFirst.exe`。首次运行若弹出 Windows SmartScreen 蓝色提示“Windows 已保护你的电脑”（因为个人程序未购买商业代码签名证书），点击 **“更多信息” → “仍要运行”**。
3. 稍等几秒，程序会自动在后台启动本地服务并弹出标题为“眠时 SleepFirst v3.0.0”的原生桌面窗口。如果电脑缺少 WebView2，会自动打开默认浏览器访问本地地址（`127.0.0.1`，端口从 17817 起自动选择未占用的端口）。
4. 直接使用即可，主要操作入口：
   - **记录睡眠**：首页或“睡眠日记”点击新增记录，填写入睡和起床时间（支持跨午夜，统一按起床日归档）。
   - **习惯计划与打卡**：“习惯计划”页设置每周重点（最多 3 项行动，每项需填忙碌日最低行动）；打卡后再次点击即可撤销。
   - **备份与恢复数据**：“数据与说明”页支持：
     - “选择文件夹导出备份”：弹系统文件夹选择窗口，自选保存位置并常驻显示完整保存路径和“打开所在文件夹”按钮。
     - “导出 JSON 备份”：弹系统原生“另存为”窗口（默认在系统下载文件夹，自动补 `.json` 后缀），保存成功才提示成功，取消保存只提示取消。
     - 导入备份：默认推荐“合并导入”，导入前显示新增与冲突日期预览；“完全替换本机数据”收起在底部次级入口，需二次确认，取消不会改动本机数据。
   - **关联评估**：“关联评估”页输入生活方式信息后仅在当前页面内存中计算相对区间，刷新或离开页面即清空，不写入本地存储。
5. **退出与数据位置**：关闭应用窗口即退出本地服务；重复双击 exe 不会重复开多个窗口，而是切换到已打开的窗口。个人记录保存在系统目录 `%LOCALAPPDATA%\SleepFirst\WebView2` 中，清理该目录或卸载程序不会自动删除记录；换电脑前请先导出 JSON 备份，再在新电脑上导入。

### 方式 B：从源码运行网页开发服务器（适合查看或修改前端代码）

前提：已完成“情况 2”的 Node.js 安装与 `npm install`。

1. 打开 PowerShell 或终端，进入源码目录（若当前在 `项目源码` 根目录）：
   ```powershell
   cd SourceCode
   ```
2. 启动开发服务器：
   ```powershell
   npm run dev
   ```
3. 终端会输出本地访问地址（默认为 `http://localhost:5173`），用 Chrome 或 Edge 浏览器打开该地址即可使用系统。
4. 关闭程序：在终端按 `Ctrl + C` 停止开发服务器。
   - 说明：此方式运行在纯浏览器环境中，基础的睡眠记录、趋势、打卡、模型评估和 JSON 导入导出均可正常使用；V3 新增的“选择文件夹导出”和桌面原生“另存为”由本地 Python 服务提供，在纯网页模式下会自动退回浏览器下载 JSON 文件。

### 方式 C：从源码启动桌面窗口（不打包成 exe，但可体验 V3 原生导出接口）

前提：已完成“情况 2”和“情况 3”的依赖安装。

1. 在 `SourceCode` 目录执行前端生产构建：
   ```powershell
   npm run build
   ```
   构建完成后会在 `SourceCode/dist/` 下生成 `output` 和 `output_resource` 两个文件夹（这是项目 `vite.config.ts` 设定的目录结构，桌面程序启动时会读取它们）。
2. 在 `SourceCode` 目录直接运行桌面启动脚本：
   ```powershell
   python desktop\sleepfirst_desktop.py
   ```
3. 程序会弹出与打包版一致的 WebView2 原生窗口，V3 的选文件夹导出、原生另存为和资源管理器定位功能全部可用。
4. 关闭弹出的桌面窗口即退出程序。

### 方式 D：从源码重新打包单文件 exe

前提：已完成“情况 2”和“情况 3”的依赖安装。

1. 在 `SourceCode` 目录先构建前端产物：
   ```powershell
   npm run build
   ```
2. 在同一 `SourceCode` 目录执行下面的 PyInstaller 打包命令（PowerShell 和 cmd 可直接复制单行执行，Windows 下 `--add-data` 的分隔符是分号 `;`）：
   ```powershell
   python -m PyInstaller --noconfirm --clean --onefile --windowed --name "SleepFirst" --icon "desktop\app.ico" --add-data "dist\output;web/output" --add-data "dist\output_resource;web/output_resource" --add-data "desktop\app.ico;." --distpath "release" --workpath "build/pyinstaller" "desktop\sleepfirst_desktop.py"
   ```
   （也可以使用项目附带的相对路径配置文件打包：`python -m PyInstaller --noconfirm --clean --distpath release --workpath build/pyinstaller desktop\SleepFirst.spec`。）
3. 打包完成后，生成的单文件程序位于 `SourceCode/release/SleepFirst.exe`（约 14 MB）。
4. 若需替换提交目录里的演示程序，先关闭正在运行的旧窗口，再把 `release/SleepFirst.exe` 复制出来并改名为 `眠时SleepFirst.exe` 即可。

---

## 四、目录结构与数据模型说明

本提交目录严格按课程要求组织，仅包含源代码、可直接运行的程序与运行说明：

```text
项目源码/
├── SourceCode/                     # 项目源代码
│   ├── package.json                # 前端依赖与脚本定义（npm install 读取此文件）
│   ├── package-lock.json           # 前端依赖精确版本锁定文件
│   ├── requirements.txt            # Python 依赖清单（pip install -r 读取此文件）
│   ├── vite.config.ts              # Vite 构建配置（生成 dist/output 与 dist/output_resource）
│   ├── index.html                  # 网页入口 HTML
│   ├── src/                        # React + TypeScript 前端源码（6 个主页面、状态与模型推理）
│   ├── desktop/                    # 桌面宿主源码（本地 HTTP 服务、原生导出接口、WebView2 窗口、PyInstaller 配置）
│   ├── training/train_sleep_model.py # NHANES 数据下载/清洗与加权逻辑回归训练脚本
│   └── data/                       # 模型训练所需的原始 NHANES 数据与已处理样本/模型参数
└── Executable/
    └── 眠时SleepFirst.exe           # 可直接双击运行的 v3.0.0 单文件可执行程序
```

数据与模型简要说明：
- 模型数据来自美国 CDC/NCHS 公开的 NHANES 2017—2020 年 3 月疫情前合并数据（6 个官方模块已保存在 `SourceCode/data/raw`，可离线复现训练），完整案例分析样本为 4,425 人。
- 模型为加权逻辑回归，输入年龄、BMI、久坐分钟、休闲运动 MET 分钟、性别、教育、吸烟、饮酒共 8 项特征；模型参数导出至 `src/data/short-sleep-model.ts`，在浏览器本地计算。
- 测试集未加权 ROC AUC 约为 0.578（区分能力较弱），因此系统仅将其作为群体关联参考，不做个人疾病或患病概率诊断，报告与页面均如实标明该指标。

如需重新训练模型（在 `SourceCode` 目录执行）：

```bash
python training/train_sleep_model.py
```

训练脚本会自动复用 `data/raw` 下已有的 6 个 NHANES 原始文件（若缺失则从 CDC 官方地址下载），重新生成 `data/processed/` 下的指标文件并更新前端参数文件 `src/data/short-sleep-model.ts`。重训后如需让界面和 exe 使用新参数，请重新执行 `npm run build`（并按方式 D 重新打包）。
