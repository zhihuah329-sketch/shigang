$ErrorActionPreference='Stop'
$exe=Join-Path $PSScriptRoot 'release/Shigang.exe'
if(@(Get-ChildItem (Join-Path $PSScriptRoot 'release/*.exe')).Count -ne 1){throw 'Expected exactly one release executable'}
$run=[guid]::NewGuid().ToString('N')
foreach($step in @('seed','resume')){
 $log=Join-Path $env:TEMP "Shigang-$run-$step.txt"
 $proc=Start-Process -FilePath $exe -ArgumentList '--self-test',$run,$step -WindowStyle Hidden -PassThru -RedirectStandardOutput $log
 $null=$proc.Handle
 if(!$proc.WaitForExit(45000)){$proc.Kill();throw "Self-test timeout: $step"}
 $proc.WaitForExit()
 Get-Content -LiteralPath $log
 if($proc.ExitCode -ne 0){throw "Self-test failed: $step (exit=$($proc.ExitCode))"}
 Write-Output "PASS $step PID=$($proc.Id) $exe"
}
