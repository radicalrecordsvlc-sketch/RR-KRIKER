$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$source=Join-Path $root 'build/Sting_artefacts/Release/VST3/RADICAL KRICKER.vst3'
$output=Join-Path $root 'build/Installer_v017'
New-Item -ItemType Directory -Path $output -Force | Out-Null
$payload=Join-Path $output ('vst3-'+[guid]::NewGuid().ToString('N')+'.zip')
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($source,$payload,[IO.Compression.CompressionLevel]::Optimal,$true)
$compiler=Join-Path $env:windir 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$options=@('/nologo','/platform:x64','/target:winexe','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll',"/resource:$payload,Sting.VST3.zip")
$installerSource=Join-Path $PSScriptRoot 'Installer.cs'
$exe=Join-Path $output 'Radical Kricker Setup.exe'
$test=Join-Path $output 'Verify Sting Payload.exe'
& $compiler @options "/out:$exe" "/win32manifest:$(Join-Path $PSScriptRoot 'Installer.manifest')" $installerSource
if($LASTEXITCODE){throw 'No se pudo compilar el instalador.'}
& $compiler @options "/out:$test" '/nowin32manifest' '/define:QA' $installerSource
if($LASTEXITCODE){throw 'No se pudo compilar la prueba del instalador.'}
$target=Join-Path ([IO.Path]::GetTempPath()) ('StingQA-'+[guid]::NewGuid().ToString('N'))
# Exercise an actual update from both the old Sting name and an existing Kricker.
$legacy=Join-Path $target 'RADICAL STING.vst3'
$existing=Join-Path $target 'RADICAL KRICKER.vst3'
New-Item -ItemType Directory -Force -Path $legacy,$existing | Out-Null
Set-Content -LiteralPath (Join-Path $legacy 'legacy-proof.txt') -Value 'previous-sting-binary'
Set-Content -LiteralPath (Join-Path $existing 'current-proof.txt') -Value 'previous-kricker-binary'
$process=Start-Process -FilePath $test -ArgumentList ('--verify-payload "'+$target+'"') -WindowStyle Hidden -Wait -PassThru
if($process.ExitCode){
    $diagnostic=Join-Path $target 'setup-error.txt'
    if(Test-Path -LiteralPath $diagnostic){Get-Content -LiteralPath $diagnostic}
    throw "Falló la extracción de prueba del instalador (código $($process.ExitCode))."
}
$relative='Contents/x86_64-win/RADICAL KRICKER.vst3'
$reference=(Get-FileHash -LiteralPath (Join-Path $source $relative)).Hash
$installed=(Get-FileHash -LiteralPath (Join-Path (Join-Path $target 'RADICAL KRICKER.vst3') $relative)).Hash
if($reference -ne $installed){throw 'El binario instalado no corresponde a la compilación.'}
foreach($dll in (Get-ChildItem -LiteralPath (Join-Path $source 'Contents/x86_64-win') -Filter '*.dll')){
 $extracted=Join-Path (Join-Path $target 'RADICAL KRICKER.vst3/Contents/x86_64-win') $dll.Name
 if(!(Test-Path -LiteralPath $extracted) -or (Get-FileHash -LiteralPath $dll.FullName).Hash -ne (Get-FileHash -LiteralPath $extracted).Hash){throw 'Falta una librería de ejecución o su copia no coincide.'}
}
if(Test-Path -LiteralPath $legacy){throw 'La copia antigua sigue en la carpeta de escaneo.'}
$backups=Join-Path $target '_qa_backups'
$oldSting=Get-ChildItem -LiteralPath $backups -Recurse -Filter 'legacy-proof.txt' -File
$oldKricker=Get-ChildItem -LiteralPath $backups -Recurse -Filter 'current-proof.txt' -File
if(@($oldSting).Count -ne 1 -or @($oldKricker).Count -ne 1){throw 'No se conservaron las dos versiones anteriores.'}
if((Get-Content -LiteralPath $oldSting.FullName -Raw).Trim() -ne 'previous-sting-binary' -or (Get-Content -LiteralPath $oldKricker.FullName -Raw).Trim() -ne 'previous-kricker-binary'){throw 'Se alteró una copia de respaldo.'}
Write-Output 'PASS Migration: old Sting removed from scan folder and both previous bundles preserved in backups.'
# A conflicting file forces installation to fail after moving the legacy bundle.
# Its restoration must complete without altering either original file.
$rollback=Join-Path ([IO.Path]::GetTempPath()) ('KrickerRollbackQA-'+[guid]::NewGuid().ToString('N'))
$rollbackLegacy=Join-Path $rollback 'RADICAL STING.vst3'
New-Item -ItemType Directory -Force -Path $rollbackLegacy | Out-Null
Set-Content -LiteralPath (Join-Path $rollbackLegacy 'legacy-proof.txt') -Value 'restore-this-sting'
$blocker=Join-Path $rollback 'RADICAL KRICKER.vst3'
Set-Content -LiteralPath $blocker -Value 'keep-this-blocking-file'
$failure=Start-Process -FilePath $test -ArgumentList ('--verify-payload "'+$rollback+'"') -WindowStyle Hidden -Wait -PassThru
if($failure.ExitCode -ne 1 -or !(Test-Path -LiteralPath (Join-Path $rollbackLegacy 'legacy-proof.txt'))){throw 'Falló la recuperación de Sting tras una instalación fallida.'}
if((Get-Content -LiteralPath (Join-Path $rollbackLegacy 'legacy-proof.txt') -Raw).Trim() -ne 'restore-this-sting' -or (Get-Content -LiteralPath $blocker -Raw).Trim() -ne 'keep-this-blocking-file'){throw 'La recuperación alteró los originales.'}
Write-Output 'PASS Rollback: failed installation restores the previous Sting bundle unchanged.'
Remove-Item -LiteralPath $payload
Write-Output "Instalador verificado: $exe"
