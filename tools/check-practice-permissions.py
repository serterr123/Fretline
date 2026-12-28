"""Check the exact permissions granted to a gold pick build by its manifest."""
from pathlib import Path
import re,sys

lines=Path(sys.argv[1]).read_text().splitlines()
permissions=[line for line in lines if line.startswith("uses-permission")]
expected={"android.permission.INTERNET","android.permission.VIBRATE","android.permission.REQUEST_INSTALL_PACKAGES"}
names=set()
for line in permissions:
    match=re.fullmatch(r"uses-permission: name='([^']+)'",line.strip())
    if not match:
        raise SystemExit("Unexpected permission declaration: "+line)
    names.add(match[1])
if names!=expected or len(permissions)!=len(expected):
    raise SystemExit("Unexpected practice app permissions: "+str(permissions))
