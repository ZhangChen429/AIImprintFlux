Get-Process | Where-Object { $_.ProcessName -like '*pi*' -or $_.Path -like '*PiAgent*' -or $_.Path -like '*pi-coding-agent*' } | Select-Object Id, ProcessName, Path | Format-Table -AutoSize -Wrap
