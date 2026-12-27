param([switch]$ServerOnly, [switch]$StageOnly, [switch]$FrontendOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$bin = Join-Path $root 'bin'
New-Item -ItemType Directory -Force -Path $bin | Out-Null
function Build-Executable($dir, $target, $exe) {
    Push-Location $dir
    try {
        go build -o (Join-Path $bin $exe) $target
        if ($LASTEXITCODE) { throw "Build failed: $exe" }
    } finally { Pop-Location }
}
Push-Location "$root\frontend"
try {
    if (!(Test-Path 'node_modules\.bin\vite.cmd')) {
        npm.cmd ci
        if ($LASTEXITCODE) {throw "Dependencies failed"}
    }
    npm.cmd run test:wasm
    if ($LASTEXITCODE) { throw "WASM test failed" }
    npm.cmd run build -- --base=/api/user/world/
    if ($LASTEXITCODE) { throw "Frontend build failed" }
} finally { Pop-Location }
if ($FrontendOnly) { return }
Build-Executable $root './backend' 'server.next.exe'
if ($StageOnly) { return }
Move-Item -LiteralPath (Join-Path $bin 'server.next.exe') -Destination (Join-Path $bin 'server.exe') -Force
