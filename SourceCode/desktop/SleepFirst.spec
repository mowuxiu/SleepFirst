# -*- mode: python ; coding: utf-8 -*-
from pathlib import Path

SPEC_DIR = Path(SPECPATH).resolve()
PROJECT_ROOT = SPEC_DIR.parent

a = Analysis(
    [str(SPEC_DIR / 'sleepfirst_desktop.py')],
    pathex=[],
    binaries=[],
    datas=[
        (str(PROJECT_ROOT / 'dist' / 'output'), 'web/output'),
        (str(PROJECT_ROOT / 'dist' / 'output_resource'), 'web/output_resource'),
        (str(SPEC_DIR / 'app.ico'), '.'),
    ],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='SleepFirst',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=str(SPEC_DIR / 'app.ico'),
)
