$ErrorActionPreference = 'Continue'
$dir = Join-Path $PSScriptRoot 'node_modules\@earendil-works\pi-tui\native\win32'
Get-ChildItem -LiteralPath $dir -Recurse -Filter '*.node' | ForEach-Object {
    $file = $_.FullName
    try {
        $h = [System.IO.File]::Open($file, 'Open', 'ReadWrite', 'None')
        $h.Dispose()
        Write-Output "UNLOCKED: $file"
    } catch {
        Write-Output "LOCKED: $file"
    }
}
