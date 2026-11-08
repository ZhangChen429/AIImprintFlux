[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[^\s\-][^\s]*$')]
    [string]$Destination,
    [ValidateRange(1, 65535)][int]$SshPort = 22,
    [ValidateRange(1, 65535)][int]$LocalPort = 11435,
    [ValidateRange(1, 65535)][int]$RemotePort = 11434
)
$ErrorActionPreference = 'Stop'
Get-Command ssh -ErrorAction Stop | Out-Null
Write-Host "Ollama endpoint: http://127.0.0.1:$LocalPort/v1"
Write-Host 'Keep this terminal open. Press Ctrl+C to disconnect.'
& ssh -N -T -p $SshPort -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -L "127.0.0.1:${LocalPort}:127.0.0.1:${RemotePort}" $Destination
if ($LASTEXITCODE -ne 0) { throw "SSH tunnel failed (exit $LASTEXITCODE)." }
