param([string]$test)
$env:RADICAL_KRICKER_UI_DATA_DIR = Join-Path $env:RUNNER_TEMP 'ui'
New-Item -ItemType Directory -Force shots, $env:RADICAL_KRICKER_UI_DATA_DIR | Out-Null
if ($test -eq 'window') { $exe = 'bin/StingWindowQA.exe'; $arguments = '"' + (Resolve-Path 'bin/RADICAL KRICKER.vst3').Path + '" "' + (Resolve-Path shots).Path + '"' }
else { $exe = 'bin/StingPluginQA.exe'; $arguments = '--editor-reuse' }
$rounds = if ($test -eq 'window') { 2 } else { 1 }
foreach ($round in 1..$rounds) {
$hogs = @(); if ($test -eq 'slow') { $hogs = 1..([Environment]::ProcessorCount * 5) | ForEach-Object { Start-Process pwsh -ArgumentList '-NoProfile','-Command','$e=(Get-Date).AddSeconds(70);while((Get-Date) -lt $e){}' -PassThru -WindowStyle Hidden }; Start-Sleep 6 }
"==== $exe round $round (round 2 = new process, existing browser profile)"
$p = Start-Process -FilePath (Resolve-Path $exe).Path -ArgumentList $arguments -PassThru -NoNewWindow -RedirectStandardOutput out.txt -RedirectStandardError err.txt
$null = $p.Handle
if (-not $p.WaitForExit(420000)) { 'TIMEOUT'; Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Format-Table Id,CPU,StartTime; $p.Kill() }
Get-Content out.txt; Get-Content err.txt
Get-Content (Join-Path $env:RADICAL_KRICKER_UI_DATA_DIR 'environment-init.log') -ErrorAction SilentlyContinue
Get-ChildItem $env:RADICAL_KRICKER_UI_DATA_DIR | Format-Table Name,Length
"exit $($p.ExitCode)"
Start-Sleep 3
}
exit 0
