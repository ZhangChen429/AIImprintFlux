$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
function Start-LocalService($exe, $port, $url, $params) {
    $path = Join-Path $root "bin\$exe"
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
    if ($listeners.Count) {
        if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or (Get-Process -Id $listeners[0].OwningProcess).Path -ne $path) {throw "Port $port already in use"}
        $proc = Get-Process -Id $listeners[0].OwningProcess
    } else {
        $options = @{FilePath=$path; WorkingDirectory=$root; WindowStyle='Hidden'; PassThru=$true}
        if ($params) { $options.ArgumentList = $params }
        $proc = Start-Process @options
    }
    for ($i=0;$i -lt 30;$i++) {
        if ($proc.HasExited) { throw "$exe stopped during startup" }
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2
            if ($response.StatusCode -eq 200) { Write-Output "$exe ready on 127.0.0.1:$port"; return }
        } catch { Start-Sleep -Milliseconds 350 }
    }
    throw "$exe did not become ready"
}
Start-LocalService 'server.exe' 8092 'http://127.0.0.1:8092/' $null
