"""Build an optional local macOS app with Apple Command Line Tools."""
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'build' / 'Typing Duet.app'

def build():
    subprocess.run([sys.executable, str(ROOT / 'build.py')], check=True)
    contents = APP / 'Contents'
    res = contents / 'Resources'
    binary = contents / 'MacOS' / 'Rain'
    res.mkdir(parents=True, exist_ok=True)
    binary.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / 'docs' / 'index.html', res / 'instrument.html')
    options = dict(
        CFBundleExecutable='Rain', CFBundleIdentifier='io.github.sxc-conan.typing-duet',
        CFBundleDisplayName='大弦小弦', CFBundleName='Typing Duet', CFBundlePackageType='APPL',
        CFBundleShortVersionString='1.8.0', CFBundleVersion='9',
        NSHighResolutionCapable=True, LSMinimumSystemVersion='12.0', NSPrincipalClass='NSApplication',
        NSAccessibilityUsageDescription='在前台 Codex 输入框里，按键位置和手速决定音符，上屏的汉字短暂显示在水面上。')
    (contents / 'Info.plist').write_bytes(plistlib.dumps(options))
    command = ['clang', '-mmacosx-version-min=12', '-Os', '-fobjc-arc', '-fblocks']
    for framework in ['Cocoa', 'WebKit', 'Carbon', 'ApplicationServices', 'QuartzCore', 'CoreAudio']:
        command.extend(['-framework', framework])
    subprocess.run(command + [str(ROOT / 'mac' / 'Rain.m'), '-o', str(binary)], check=True)
    subprocess.run(['codesign', '--force', '--sign', '-', str(APP)], check=True)
    subprocess.run(['codesign', '--verify', '--strict', str(APP)], check=True)

if __name__ == '__main__':
    build()
