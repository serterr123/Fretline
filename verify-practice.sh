#!/usr/bin/env bash
# Verify the gold pick app and the embedded player against the current sources.
set -euo pipefail
cd "$(dirname "$0")"
tools=$1
apk=release/Fretline-practice.apk
cert=$("$tools/apksigner" verify --print-certs "$apk" | sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p')
test "$cert" = '5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b'
"$tools/zipalign" -c 4 "$apk"
python3 build.py
out=$(mktemp -d "$PWD/build/check-practice.XXXXXX")
mkdir -p "$out/assets"
python3 tools/standalone.py "$out"
"$tools/aapt2" dump badging "$apk" > "$out/metadata"
python3 tools/check-practice-permissions.py "$out/metadata"
python3 - "$apk" "$out" <<'PY'
import os, re, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
apk,out=map(Path,sys.argv[1:])
manifest=ET.parse(out/'AndroidManifest.xml').getroot()
version=manifest.get('{http://schemas.android.com/apk/res/android}versionName')
code=manifest.get('{http://schemas.android.com/apk/res/android}versionCode')
assert re.fullmatch(r'0[.]4[.][0-9]+',version)
assert int(code)==25+int(version.split('.')[-1])
metadata=(out/'metadata').read_text()
assert metadata.startswith(f"package: name='app.fretline.practice' versionCode='{code}' versionName='{version}'")

with zipfile.ZipFile(apk) as z:
 assert z.read('assets/Fretline.html')==(out/'assets/Fretline.html').read_bytes()
 for n in range(129):
  assert z.read(f'assets/sounds/{n}.ogg')==Path(f'build/sounds/{n}.ogg').read_bytes()
print(f'Verified Fretline {version} (build {code})')
if os.getenv('GITHUB_ENV'):
 with open(os.environ['GITHUB_ENV'],'a') as f:print(f'VERSION={version}',file=f)
PY
