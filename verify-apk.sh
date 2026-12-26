#!/usr/bin/env bash
set -euo pipefail
tools=$1
apk=$2
test "$(stat -c %s "$apk")" -le 33554432
signer=$("$tools/apksigner" verify --print-certs "$apk" | sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p')
test "$signer" = "a97178fa0b5c3397584370e85ea5cc02087700dae80f6edb3e9292fb5e19a88d"
test "$(unzip -p "$apk" assets/release-repo.txt)" = "serterr123/Fretline"
python3 build.py
unzip -p "$apk" assets/Fretline.html | cmp - build/Android.html
python3 - "$apk" <<'PYVERIFY'
import sys,zipfile
from pathlib import Path
with zipfile.ZipFile(sys.argv[1]) as apk:
    for i in range(129):
        clip=f'sounds/{i}.ogg'
        if apk.read('assets/'+clip)!=(Path('build')/clip).read_bytes():
            raise SystemExit('Incorrect sound asset '+clip)
PYVERIFY
"$tools/aapt2" dump badging "$apk" > build/package.txt
pattern="^package: name='app[.]fretline[.]tabs' versionCode='([1-9][0-9]{0,8})' versionName='0[.]4[.](0|[1-9][0-9]{0,7})'"
[[ $(head -1 build/package.txt) =~ $pattern ]]
code=${BASH_REMATCH[1]}
number=${BASH_REMATCH[2]}
test "$code" -eq "$((25+number))"
echo "Verified Fretline 0.4.$number (build $code)"
if [[ -n ${GITHUB_ENV:-} ]]; then
  echo "CODE=$code" >> "$GITHUB_ENV"
  echo "VERSION=0.4.$number" >> "$GITHUB_ENV"
fi
