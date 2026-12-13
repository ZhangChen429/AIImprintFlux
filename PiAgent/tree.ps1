function Get-ParentProcess {
    param($Id)
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$Id"
    if ($proc) { $proc.ParentProcessId }
}

$id = $PID
while ($id) {
    $p = Get-CimInstance Win32_Process -Filter "ProcessId=$id" | Select-Object ProcessId, Name, CommandLine, ParentProcessId
    $p
    $id = Get-ParentProcess -Id $id
    if ($id -eq 0) { break }
}
