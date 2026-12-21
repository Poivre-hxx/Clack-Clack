"""Build from a non-Mac host with Zig, an unpacked macOS SDK and rcodesign."""
import os
from pathlib import Path
import struct
import subprocess
import sys
import zipfile


def run(*args):
    subprocess.run(args, check=True)


app, archive = map(Path, sys.argv[1:])
exe = app / 'Contents/MacOS/DiDi'
if 'SDKROOT' not in os.environ:
    sys.exit('Set SDKROOT to a macOS 13 or newer SDK, or build on macOS using Xcode.')
sdk = Path(os.environ['SDKROOT']).resolve(strict=True)
frameworks = sdk / 'System/Library/Frameworks'
zig = os.environ.get('ZIG', 'zig')
signer = os.environ.get('RCODESIGN', 'rcodesign')
objects = []
for arch in ('x86_64', 'aarch64'):
    target = app.parent / arch
    run(zig, 'cc', '-target', arch + '-macos.13.0', '-fobjc-arc', '-fblocks', '-O2', '-Wall',
        '-Wl,-headerpad,400',
        '-isysroot', sdk, '-isystem', sdk / 'usr/include', '-iframework', frameworks,
        '-L', sdk / 'usr/lib', '-F', frameworks, '-framework', 'AppKit', '-framework', 'Foundation',
        '-framework', 'WebKit', '-framework', 'CoreGraphics', '-framework', 'ServiceManagement',
        '-lobjc', Path(__file__).with_name('DiDi.m'), '-o', target)
    objects.append(target)
run(signer, 'macho-universal-create', '-o', exe, *objects)
run(signer, 'sign', app)

# Verify both CPU types after signing. Windows zip tools normally discard +x.
binary = exe.read_bytes()
if (struct.unpack_from('>II', binary) != (0xcafebabe, 2) or
        {struct.unpack_from('>I', binary, i)[0] for i in (8, 28)} != {0x01000007, 0x0100000c}):
    sys.exit('Expected a universal Intel and Apple silicon binary')
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as out:
    for path in sorted(app.rglob('*')):
        if path.is_file():
            entry = zipfile.ZipInfo.from_file(path, path.relative_to(app.parent).as_posix())
            entry.create_system = 3
            entry.external_attr = (0o100755 if path == exe else 0o100644) << 16
            out.writestr(entry, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
print('Cross-compiled. Run the native smoke test on macOS before release.')
