[CmdletBinding()]
param(
    [ValidateRange(1, 65535)][int]$LocalPort = 11435,
    [string]$Model,
    [string]$Prompt = 'Reply with a short greeting.'
)
$ErrorActionPreference = 'Stop'
$baseUrl = "http://127.0.0.1:$LocalPort"
$version = Invoke-RestMethod "$baseUrl/api/version" -TimeoutSec 15
Write-Host "Ollama version: $($version.version)"
$models = Invoke-RestMethod "$baseUrl/api/tags" -TimeoutSec 15
$models.models | Select-Object name, size, modified_at
if ($Model) {
    $body = @{
        model = $Model
        messages = @(@{ role = 'user'; content = $Prompt })
        stream = $false
        options = @{ num_predict = 128 }
    } | ConvertTo-Json -Depth 8
    $answer = Invoke-RestMethod "$baseUrl/api/chat" -Method Post -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 300
    Write-Output $answer.message.content
    Invoke-RestMethod "$baseUrl/api/ps" -TimeoutSec 15 | ConvertTo-Json -Depth 8
}
