#requires -Version 7.3
# Windows gold pick signing. With no arguments, only test the local key.
param(
    [switch]$Build,
    [switch]$Native,
    [string]$Vault = (Join-Path $PSScriptRoot '..\Fretline Backups\practice-signing.dpapi')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$sealed = [IO.File]::ReadAllBytes($Vault)
$plain = [Security.Cryptography.ProtectedData]::Unprotect($sealed, $null, 'CurrentUser')
try {
    $parts = [Text.Encoding]::ASCII.GetString($plain).TrimEnd().Split("`n")
    if ($parts.Count -ne 2) { throw 'Invalid signing credential format.' }
    $p12 = [Convert]::FromBase64String($parts[0])
    $password = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parts[1])).TrimEnd("`r","`n")
    $cert = [Security.Cryptography.X509Certificates.X509Certificate2]::new(
        $p12, $password, [Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
    $hash = [Security.Cryptography.HashAlgorithmName]::SHA256
    $padding = [Security.Cryptography.RSASignaturePadding]::Pkcs1
    if ($cert.GetCertHashString($hash) -ne '5f9100b840a34415c06bff52c36feb9769c11c770b6d3e3cf56aa5df4918cb8b') {
        throw 'Unexpected signing certificate. Build stopped.'
    }
    $key = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
    $public = [Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPublicKey($cert)
    $challenge = [Guid]::NewGuid().ToByteArray()
    $signature = $key.SignData($challenge, $hash, $padding)
    if (!$public.VerifyData($challenge, $signature, $hash, $padding)) { throw 'Signing check failed.' }
    Write-Output 'Verified the original app.fretline.practice certificate and private key.'
    if ($Native) {
        $parts | python -X utf8 (Join-Path $PSScriptRoot 'tools/build_windows.py')
        if ($LASTEXITCODE -ne 0) { throw 'Windows practice build failed.' }
    } elseif ($Build) {
        # Send credentials via stdin only. Use a private, short-lived Linux directory.
        $script = @'
set -euo pipefail
umask 077
KEY_DIR=$(mktemp -d /dev/shm/fretline.XXXXXXXX)
export KEY_DIR
trap 'rm -f "$KEY_DIR/signing.p12" "$KEY_DIR/password"; rmdir "$KEY_DIR"' EXIT
IFS= read -r ks
IFS= read -r pw
printf '%s' "$ks" | tr -d '\r' | base64 -d > "$KEY_DIR/signing.p12"
printf '%s' "$pw" | tr -d '\r' | base64 -d > "$KEY_DIR/password"
unset ks pw
sed 's/\r$//' standalone-apk.sh | bash
'@
        Push-Location $PSScriptRoot
        try {
            $parts | wsl.exe --exec bash -c ($script.Replace("`r",''))
            if ($LASTEXITCODE -ne 0) { throw 'Practice build failed. Check WSL and the Android SDK.' }
        } finally { Pop-Location }
    }
} finally {
    if ($key) { $key.Dispose() }
    if ($public) { $public.Dispose() }
    if ($cert) { $cert.Dispose() }
    [Array]::Clear($plain,0,$plain.Length)
    $password = $parts = $p12 = $null
}
