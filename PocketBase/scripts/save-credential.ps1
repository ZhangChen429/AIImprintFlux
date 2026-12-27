param([Security.SecureString]$Password, [ValidateRange(1,65535)][int]$Port=5432)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$name = if ($Port -eq 5432) { 'catalog.dpapi' } else { "catalog-$Port.dpapi" }
$dir = Join-Path $env:LOCALAPPDATA 'PocketBaseCatalog'
$path = Join-Path $dir $name
if (Test-Path $path) { throw "Credential exists at $path. Back it up and move it before replacing." }
if (!$Password) { $Password = Read-Host 'Password for pb_catalog_app' -AsSecureString }
if ($Password.Length -eq 0) { throw 'Empty password' }
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Password)
try {
    $bytes = [Text.Encoding]::UTF8.GetBytes([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr))
    $cipher = [Security.Cryptography.ProtectedData]::Protect($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $stream = [IO.File]::Open($path,[IO.FileMode]::CreateNew)
    try { $stream.Write($cipher,0,$cipher.Length) } finally { $stream.Dispose() }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    if ($bytes) { [Array]::Clear($bytes,0,$bytes.Length) }
}
