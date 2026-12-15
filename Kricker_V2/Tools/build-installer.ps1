param([string]$Version='2.3.0')
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sources=@(
 (Join-Path $root 'build/Sting_artefacts/Release/VST3/RADICAL KRICKER 2.vst3'),
 (Join-Path $root 'build/KrickerFx_artefacts/Release/VST3/RADICAL KRICKER FX.vst3')
)
foreach($source in $sources){if(!(Test-Path -LiteralPath $source -PathType Container)){throw "Falta $source"}}
if($Version -notmatch '^[A-Za-z0-9._-]+$'){throw 'Versión inválida.'}
$output=Join-Path $root ('Release_'+$Version)
New-Item -ItemType Directory -Path $output -Force | Out-Null
$payload=Join-Path $output ('vst3-'+[guid]::NewGuid().ToString('N')+'.zip')
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open($payload,[IO.Compression.ZipArchiveMode]::Create)
try {
 foreach($source in $sources){
  $bundle=Split-Path $source -Leaf
  foreach($file in Get-ChildItem -LiteralPath $source -File -Recurse){
   $relative=$file.FullName.Substring($source.Length+1).Replace('\','/')
   [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,"$bundle/$relative",[IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
 }
} finally {$archive.Dispose()}
$compiler=Join-Path $env:windir 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$options=@('/nologo','/platform:x64','/target:winexe','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll',"/resource:$payload,Kricker2.VST3.zip")
$exe=Join-Path $output 'Radical Kricker 2 Setup.exe'
$test=Join-Path $output 'Verify Kricker 2 Payload.exe'
& $compiler @options "/out:$exe" "/win32manifest:$(Join-Path $PSScriptRoot 'Installer.manifest')" (Join-Path $PSScriptRoot 'Installer.cs')
if($LASTEXITCODE){throw 'No se pudo compilar el instalador.'}
& $compiler @options "/out:$test" '/nowin32manifest' '/define:QA' (Join-Path $PSScriptRoot 'Installer.cs')
if($LASTEXITCODE){throw 'No se pudo compilar la prueba del instalador.'}
# The installer targets the short default VST3 location. Keep QA under the
# Windows temp directory so the legacy .NET path limit does not skew the test.
$target=Join-Path ([IO.Path]::GetTempPath()) ('KrickerQA-'+[guid]::NewGuid().ToString('N').Substring(0,12))
foreach($name in @('RADICAL STING.vst3','RADICAL KRICKER.vst3','RADICAL KRICKER 2.vst3','RADICAL KRICKER FX.vst3')){
 $folder=Join-Path $target $name;New-Item -ItemType Directory -Path $folder -Force | Out-Null
 Set-Content -LiteralPath (Join-Path $folder 'proof.txt') -Value $name
}
$process=Start-Process -FilePath $test -ArgumentList ('--verify-payload "'+$target+'"') -WindowStyle Hidden -Wait -PassThru
if($process.ExitCode){throw 'Falló la extracción del instalador.'}
foreach($name in @('RADICAL STING.vst3','RADICAL KRICKER.vst3')){
 if((Get-Content -LiteralPath (Join-Path $target "$name/proof.txt") -Raw).Trim() -ne $name){throw 'Se alteró una instalación V1.'}
}
foreach($source in $sources){
 $bundle=Split-Path $source -Leaf
 foreach($file in Get-ChildItem -LiteralPath $source -File -Recurse){
  $relative=$file.FullName.Substring($source.Length+1)
  if((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath (Join-Path $target "$bundle/$relative")).Hash){throw "No coincide $bundle/$relative"}
 }
}
$previous=@(Get-ChildItem -LiteralPath (Join-Path $target '_qa_backups') -Recurse -Filter proof.txt)
if($previous.Count -ne 2){throw 'Faltan los respaldos de las dos ediciones.'}
Write-Output 'PASS: both VST3 bundles verified, previous editions backed up and V1 preserved.'
$blockTarget=$target+'-conflict'
New-Item -ItemType Directory -Path $blockTarget -Force | Out-Null
Set-Content -LiteralPath (Join-Path $blockTarget 'RADICAL KRICKER FX.vst3') -Value 'preserve-conflicting-file'
$failure=Start-Process -FilePath $test -ArgumentList ('--verify-payload "'+$blockTarget+'"') -WindowStyle Hidden -Wait -PassThru
if($failure.ExitCode -ne 1 -or (Get-Content -LiteralPath (Join-Path $blockTarget 'RADICAL KRICKER FX.vst3') -Raw).Trim() -ne 'preserve-conflicting-file'){throw 'Falló la prueba de conflicto.'}
Remove-Item -LiteralPath $payload
Get-FileHash -LiteralPath $exe -Algorithm SHA256 | Format-List | Out-File -LiteralPath "$exe.sha256.txt"
Write-Output "Instalador verificado: $exe"
