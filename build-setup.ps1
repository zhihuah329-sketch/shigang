$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
# Always rebuild a clean release first so the installer never ships stale or dirty files.
& ./build.ps1
if($LASTEXITCODE){throw 'Release build failed'}
$rel=Join-Path $PSScriptRoot 'release'
$ver=(Get-Item (Join-Path $rel 'Shigang.exe')).VersionInfo.FileVersion -replace '\.0$',''
$allowed=@(
 'Shigang.exe','studio.html','scan.js','使用说明.txt','LICENSE',
 'PDFjs-LICENSE.txt','JSZip-LICENSE.txt',
 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll'
)
$stage=New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('Shigang-setup-'+[guid]::NewGuid().ToString('N')))
try{
 $payloadDir=New-Item -ItemType Directory -Path (Join-Path $stage.FullName 'payload')
 foreach($f in $allowed){
  $src=Join-Path $rel $f
  if(!(Test-Path -LiteralPath $src)){throw "Missing required release file: $f"}
  Copy-Item -LiteralPath $src -Destination (Join-Path $payloadDir.FullName $f)
 }
 $zipPath=Join-Path $stage.FullName 'payload.zip'
 Compress-Archive -Path "$($payloadDir.FullName)/*" -DestinationPath $zipPath -CompressionLevel Optimal
 $outDir=New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'installer') -Force
 $setupExe=Join-Path $outDir.FullName ("Shigang-Setup-v$ver.exe")
 & "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /platform:x64 /target:winexe /win32icon:Shigang.ico "/out:$setupExe" "/resource:$zipPath,payload.zip" /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /reference:Microsoft.CSharp.dll Setup.cs
 if($LASTEXITCODE){throw 'Setup compilation failed'}
 # End-to-end automated silent extraction + offline self-test of the installed binary!
 $verifyDir=Join-Path $stage.FullName 'installed'
 $sp=Start-Process -FilePath $setupExe -ArgumentList '--silent-test',$verifyDir -WindowStyle Hidden -PassThru
 $null=$sp.Handle
 if(!$sp.WaitForExit(30000)){$sp.Kill();throw 'Setup silent-test timeout'}
 $sp.WaitForExit()
 if($sp.ExitCode -ne 0){throw "Setup silent-test failed (exit=$($sp.ExitCode))"}
 $installedExe=Join-Path $verifyDir 'Shigang.exe'
 if(!(Test-Path -LiteralPath $installedExe)){throw 'Installed Shigang.exe missing'}
 $run=[guid]::NewGuid().ToString('N')
 foreach($step in @('seed','resume')){
  $log=Join-Path $stage.FullName "selftest-$step.txt"
  $p=Start-Process -FilePath $installedExe -ArgumentList '--self-test',$run,$step -WindowStyle Hidden -PassThru -RedirectStandardOutput $log
  $null=$p.Handle
  if(!$p.WaitForExit(45000)){$p.Kill();throw "Installed self-test timeout: $step"}
  $p.WaitForExit()
  Get-Content -LiteralPath $log
  if($p.ExitCode -ne 0){throw "Installed self-test failed: $step (exit=$($p.ExitCode))"}
 }
 Remove-Item (Join-Path $env:TEMP "Shigang-test-$run") -Recurse -Force -ErrorAction SilentlyContinue
 Get-Item -LiteralPath $setupExe | Select-Object FullName,@{Name='SizeMB';Expression={[math]::Round($_.Length/1MB,2)}},@{Name='Version';Expression={$_.VersionInfo.FileVersion}}
}finally{
 Remove-Item -LiteralPath $stage.FullName -Recurse -Force -ErrorAction SilentlyContinue
}
