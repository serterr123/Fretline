"""Supply the public release repository and monotonic version for a single build."""
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

target=Path(sys.argv[1])
repo=os.getenv('RELEASE_REPO','')
if repo and (not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}',repo) or '..' in repo or repo.endswith('/.')):
    raise ValueError('Invalid public release repository')
if os.getenv('GITHUB_ACTIONS')=='true' and not repo:
    raise ValueError('Set RELEASE_REPO before publishing')
(target/'assets/release-repo.txt').write_text(repo+'\n',encoding='ascii')
doc=ET.parse('android/AndroidManifest.xml')
ET.register_namespace('android','http://schemas.android.com/apk/res/android')
if 'RELEASE_NUMBER' in os.environ:
    n=int(os.environ['RELEASE_NUMBER'])
    if not 1<=n<999999990:
        raise ValueError('Invalid release number')
    root=doc.getroot()
    ns='{http://schemas.android.com/apk/res/android}'
    root.set(ns+'versionCode',str(3+n))
    if n==21:
        raise ValueError('Build 24 is reserved for the Play rehearsal')
    root.set(ns+'versionName',f'0.4.{n-22}' if n>=22 else f'0.3.{n}')
doc.write(target/'AndroidManifest.xml',encoding='utf-8')
