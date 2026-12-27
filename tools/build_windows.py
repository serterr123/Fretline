"""Native Windows counterpart to standalone-apk.sh. Invoke via PracticeSigning.ps1."""
import base64, os, re, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

root = Path(__file__).resolve().parents[1]
os.chdir(root)
sdk = Path(os.environ.get("SDK_DIR", root.parent / "FretlineSDK")).resolve()
tools = Path(os.environ.get("BUILD_TOOLS", sdk / "android-15")).resolve()
android = Path(os.environ.get("ANDROID_JAR", sdk / "android-36/android.jar")).resolve()
jdk = Path(os.environ["JAVA_HOME"]) if "JAVA_HOME" in os.environ else next(sdk.glob("jdk-21*"))
java = jdk / "bin/java.exe"
aapt = tools / "aapt2.exe"
signer = [java, "-jar", tools / "lib/apksigner.jar"]
ns = "{http://schemas.android.com/apk/res/android}"
expected = "5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b"

def run(*cmd, data=None, capture=False):
    result = subprocess.run(cmd, check=True, input=data, stdin=subprocess.DEVNULL if data is None else None,
                            stdout=subprocess.PIPE if capture else None)
    if capture:
        return result.stdout.decode("utf-8")

def check_cert(apk):
    report = run(*signer, "verify", "--verbose", "--print-certs", apk, capture=True)
    if re.findall(r"Signer #\d+ certificate SHA-256 digest: (\w+)", report) != [expected]:
        raise ValueError("Unexpected signing certificate")
    print(report.split("Signer #1 certificate DN:")[0].strip())

def main():
    key = base64.b64decode(sys.stdin.buffer.readline().strip(), validate=True)
    password = base64.b64decode(sys.stdin.buffer.readline().strip(), validate=True).rstrip(b"\r\n")
    if not key or not password:
        raise ValueError("Missing practice credentials")
    run(sys.executable, "-X", "utf8", "build.py")
    with tempfile.TemporaryDirectory(dir=root / "build", prefix="native-") as work:
        out = Path(work)
        for folder in ["assets/sounds", "classes", "dex"]:
            (out / folder).mkdir(parents=True)
        for n in range(129):
            shutil.copyfile(f"build/sounds/{n}.ogg", out / f"assets/sounds/{n}.ogg")
        run(sys.executable, "-X", "utf8", "tools/standalone.py", out)
        manifest = out / "AndroidManifest.xml"
        app = ET.parse(manifest).getroot()
        version = app.get(ns + "versionName")
        code = int(app.get(ns + "versionCode"))
        if not re.fullmatch(r"0\.4\.\d+", version) or code != 25 + int(version.split(".")[-1]):
            raise ValueError("Invalid practice build number")
        run(aapt, "compile", "--dir", out / "res", "-o", out / "res.zip")
        base = out / "base.apk"
        run(aapt, "link", "-I", android, "-A", out / "assets", "--manifest", manifest, "-o", base, out / "res.zip")
        sources = [Path("android/src") / (name+".java") for name in ("TabFiles","Updates","UpdateFile","Release")]
        run(jdk / "bin/javac.exe", "-encoding", "UTF-8", "-proc:none", "--release", "8",
            "-classpath", android, "-d", out / "classes", out / "MainActivity.java", *sources)
        with zipfile.ZipFile(out / "code.jar","w") as jar:
            for file in sorted((out / "classes").rglob("*.class")):
                jar.write(file, file.relative_to(out / "classes"))
        run(java, "-cp", tools / "lib/d8.jar", "com.android.tools.r8.D8", "--min-api", "26",
            "--lib", android, "--output", out / "dex", out / "code.jar")
        # Repack the resource archive to normalize local and central ZIP headers.
        packed = out / "packed.apk"
        with zipfile.ZipFile(base) as assets, zipfile.ZipFile(packed, "w", compression=zipfile.ZIP_DEFLATED) as z:
            for entry in assets.infolist():
                z.writestr(entry.filename, assets.read(entry), compress_type=entry.compress_type)
            for dex in (out / "dex").glob("*.dex"):
                z.write(dex, dex.name)
        aligned, apk = out / "aligned.apk", out / "signed.apk"
        run(tools / "zipalign.exe", "-f", "-p", "4", packed, aligned)
        # Only the encrypted PKCS12 exists on disk. Send its password through stdin.
        with tempfile.TemporaryDirectory(dir=sdk) as private:
            store = Path(private) / "signing.p12"
            store.write_bytes(key)
            run(*signer, "sign", "--ks", store, "--ks-type", "PKCS12", "--ks-pass", "stdin",
                "--ks-key-alias", "fretline", "--out", apk, aligned, data=password+b"\n")
        check_cert(apk)
        run(tools / "zipalign.exe", "-c", "4", apk)
        metadata = run(aapt, "dump", "badging", apk, capture=True)
        print(metadata.splitlines()[0])
        if not metadata.startswith(f"package: name='app.fretline.practice' versionCode='{code}' versionName='{version}'"):
            raise ValueError("Wrong APK metadata")
        (out / "metadata").write_bytes(metadata.encode())
        run(sys.executable, "-X", "utf8", "tools/check-practice-permissions.py", out / "metadata")
        with zipfile.ZipFile(apk) as z:
            if z.testzip() or "classes.dex" not in z.namelist():
                raise ValueError("Invalid package")
            for file in (out / "assets").rglob("*"):
                if file.is_file() and z.read(file.relative_to(out).as_posix()) != file.read_bytes():
                    raise ValueError("Asset mismatch")
        final = root / "build" / f"Fretline-{version}.apk"
        os.replace(apk, final)
        print("Verified", final)

if __name__ == "__main__":
    main()
