$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$out=Join-Path $PSScriptRoot 'release'
$stage=New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('Shigang-build-'+[guid]::NewGuid().ToString('N')))
node build.cjs $stage.FullName
if($LASTEXITCODE){throw 'UI tests failed'}
$dllDir=if(Test-Path -LiteralPath 'vendor/webview2/Microsoft.Web.WebView2.Core.dll'){'vendor/webview2'}else{'agent-dist'}
foreach($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll')){
 Copy-Item -LiteralPath (Join-Path $dllDir $name) -Destination $stage.FullName
}
$target=Join-Path $stage.FullName 'Shigang.exe'
& "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /reference:System.Net.Http.dll /codepage:65001 /platform:x64 /target:winexe /win32icon:Shigang.ico "/out:$target" /resource:self-test.js,self-test.js /resource:zl-action.js,zl-action.js /resource:action.js,action.js /resource:chat-send.js,chat-send.js "/reference:$dllDir/Microsoft.Web.WebView2.Core.dll" "/reference:$dllDir/Microsoft.Web.WebView2.WinForms.dll" /reference:System.Web.Extensions.dll Studio.cs Batch.cs Zhaopin.cs
if($LASTEXITCODE){throw 'Build failed'}
if(Test-Path -LiteralPath $out){
 if((Get-Item -LiteralPath $out).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Unexpected release link'}
 if(Get-ChildItem -Path "$out/*.exe" | Where-Object Name -ne 'Shigang.exe'){throw 'Unexpected executable in release'}
 if(Get-Process Shigang -ErrorAction SilentlyContinue | Where-Object Path -eq "$out\Shigang.exe"){throw 'Close the active release before updating'}
 if(Test-Path -LiteralPath "$out/Shigang.exe"){
  $archive=New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot 'archives') -Force
  Compress-Archive -Path "$out/*" -DestinationPath (Join-Path $archive.FullName ("Shigang-"+(Get-Date -Format 'yyyyMMdd-HHmmss-fff')+".zip"))
 }
}else{New-Item -ItemType Directory -Path $out | Out-Null}
Copy-Item -Path "$($stage.FullName)/*" -Destination $out -Force
Get-Item "$out/Shigang.exe" | Select-Object FullName,@{Name='Version';Expression={$_.VersionInfo.FileVersion}}
