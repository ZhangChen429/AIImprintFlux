$ErrorActionPreference = 'Continue'
Get-Process node | ForEach-Object {
    try {
        $p = $_
        $pp = Get-Process -Id ($p.SessionId) -ErrorAction SilentlyContinue
        Write-Output "PID=$($p.Id) PM=$($p.PM) Path=$($p.Path)"
    } catch {
        Write-Output "PID=$($_.Id) (err)"
    }
}
