$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
foreach ($name in 'server') {
    $path = Join-Path $root "bin\$name.exe"
    foreach ($proc in (Get-Process -Name $name -ErrorAction SilentlyContinue)) {
        if ($proc.Path -eq $path) {
            Stop-Process -InputObject $proc
            if (!$proc.WaitForExit(10000)) {throw "$name did not stop"}
            Write-Output "Stopped $path"
        }
    }
}
