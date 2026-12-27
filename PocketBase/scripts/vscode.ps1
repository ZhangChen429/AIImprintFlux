param([Parameter(Mandatory)][string]$Action)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root
function Start-Project { & "$PSScriptRoot\start.ps1" }
function Build-Web { & "$PSScriptRoot\build.ps1" -FrontendOnly }
function Build-Stage { & "$PSScriptRoot\build.ps1" -ServerOnly -StageOnly }
switch ($Action) {
    'init' { & "$PSScriptRoot\build.ps1" }
    'start' { Start-Project }
    'open' { Start-Project; Start-Process -FilePath 'http://127.0.0.1:8092/' }
    'admin' { Start-Project; Start-Process -FilePath 'http://127.0.0.1:8092/admin/' }
    'stop' { & "$PSScriptRoot\stop.ps1" }
    'status' {
        foreach ($port in 8092,8093,5173,5432) {
            $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($listener) {
                $proc = Get-Process -Id $listener.OwningProcess
                Write-Output "$port   RUNNING   PID=$($proc.Id) $($proc.Path)"
            } else { Write-Output "$port   STOPPED" }
        }
    }
    'prepare' {
        # On Restart, VS Code runs this task while the old debuggee still owns 8093.
        foreach ($listener in (Get-NetTCPConnection -State Listen -LocalPort 8093 -ErrorAction SilentlyContinue)) {
            if ((Get-Process -Id $listener.OwningProcess).Path -ne "$root\bin\vscode-debug.exe") {
                throw 'Port 8093 belongs to another program.'
            }
        }
        Build-Web
    }
    'build' { Build-Stage }
    'deploy' {
        Build-Stage
        $target = Join-Path $root 'bin\server.exe'
        $next = Join-Path $root 'bin\server.next.exe'
        $previous = Join-Path $root 'bin\server.previous.exe'
        if (!(Test-Path $target -PathType Leaf)) {throw 'Missing server.exe. Run scripts/build.ps1 for initial setup.'}
        $listener = Get-NetTCPConnection -State Listen -LocalPort 8092 -ErrorAction SilentlyContinue
        if ($listener) {
            $proc = Get-Process -Id $listener.OwningProcess
            if ($proc.Path -ne $target) {throw 'Port 8092 belongs to another program.'}
            Stop-Process -InputObject $proc
            if (!$proc.WaitForExit(10000)) {throw 'Service did not stop.'}
        }
        [IO.File]::Replace($next,$target,$previous)
        try { Start-Project } catch {
            $failure = $_
            $failedProc = Get-Process -Name server -ErrorAction SilentlyContinue | Where-Object Path -eq $target
            if ($failedProc) { Stop-Process -InputObject $failedProc; $failedProc.WaitForExit() }
            [IO.File]::Replace($previous,$target,$next)
            Start-Project
            throw $failure
        }
    }
    'web' { Build-Web }
    'preview' {
        Set-Location frontend
        if (!(Test-Path 'node_modules\.bin\vite.cmd')) { npm.cmd ci; if ($LASTEXITCODE) { throw 'npm ci failed' } }
        npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort --open
        if ($LASTEXITCODE) {throw 'Vite stopped with an error'}
    }
    'rebuildwasm' { Set-Location frontend; npm.cmd run build:wasm; if ($LASTEXITCODE) {throw 'WASM rebuild failed'} }
    'wasm' { Set-Location frontend; npm.cmd run test:wasm; if ($LASTEXITCODE) {throw 'WASM tests failed'} }
    'check' {
        if (!(Test-Path frontend\dist\index.html)) { Build-Web }
        go vet ./...
        if ($LASTEXITCODE) {throw 'Go vet failed'}
        $env:PB_TEST_LOCAL='no'
        go test ./...
        if ($LASTEXITCODE) {throw 'Go tests failed'}
    }
    'integration' {
        if (!(Test-Path frontend\dist\index.html)) { Build-Web }
        $env:PB_TEST_LOCAL='yes'
        go test -count=1 -v ./backend
        if ($LASTEXITCODE) {throw 'Integration tests failed'}
    }
    default { throw 'Unknown action' }
}
