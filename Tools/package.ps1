param([string]$Version='0.1.8')
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$workspace=(Resolve-Path (Join-Path $root '..')).Path
$release=Join-Path $root ('Release_'+$Version)
if(Test-Path -LiteralPath $release){throw 'La entrega ya existe. Usa una versión nueva.'}
$standalone=Join-Path $root 'build/v017/Standalone/RADICAL KRICKER.exe'
$vst=Join-Path $root 'build/Sting_artefacts/Release/VST3/RADICAL KRICKER.vst3'
$setup=Join-Path $root 'build/Installer_v017/Radical Kricker Setup.exe'
foreach($file in @($standalone,$setup,(Join-Path $vst 'Contents/x86_64-win/RADICAL KRICKER.vst3'))){if(!(Test-Path -LiteralPath $file)){throw "Falta $file"}}
foreach($dir in @('Standalone','VST3','Project','QA')){New-Item -ItemType Directory -Force -Path (Join-Path $release $dir) | Out-Null}
Copy-Item -LiteralPath $standalone -Destination (Join-Path $release 'Standalone')
Get-ChildItem -LiteralPath (Split-Path $standalone) -Filter '*.dll' | Copy-Item -Destination (Join-Path $release 'Standalone')
Copy-Item -LiteralPath $setup -Destination $release
Copy-Item -LiteralPath $vst -Destination (Join-Path $release 'VST3') -Recurse
foreach($dir in @('Source','Web','Tools','Tests','Docs','Presets','Examples')){Copy-Item -LiteralPath (Join-Path $root $dir) -Destination (Join-Path $release 'Project') -Recurse}
Copy-Item -LiteralPath (Join-Path $root 'Presets') -Destination $release -Recurse
# Presets/Radical holds the source files of Newstyle 4-6, already exported next to the others: ship each preset once.
Remove-Item -LiteralPath (Join-Path $release 'Presets/Radical') -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item -LiteralPath (Join-Path $root 'Examples') -Destination $release -Recurse
Copy-Item -LiteralPath (Join-Path $root 'Docs/PORTAMENTO_0_1_2_ES.md') -Destination (Join-Path $release 'PORTAMENTO_ES.md')
Copy-Item -LiteralPath (Join-Path $root 'Docs/NOMBRE_EN_FL_STUDIO.md') -Destination (Join-Path $release 'NOMBRE_EN_FL_STUDIO.md')
foreach($file in @('CMakeLists.txt','README_ES.md','LICENSE.txt','AGPL-3.0.txt')){Copy-Item -LiteralPath (Join-Path $root $file) -Destination (Join-Path $release 'Project');Copy-Item -LiteralPath (Join-Path $root $file) -Destination $release}
foreach($file in @('ESTADO.md','Interface_INIT.png','Interface_COMPACT.png','Interface_SMALL.png','ui-tests.log','ui-reopen-tests.log','editor-reuse-tests.log','final-ctest.log','installer-tests.log','final-tests.log','identity-tests.log','branding-checks.log','INIT_SAW_A4.wav','FM_DEMO_A4.wav','PORTAMENTO_DEMO_120ms.wav')){if(Test-Path -LiteralPath (Join-Path $root ('QA/'+$file))){Copy-Item -LiteralPath (Join-Path $root ('QA/'+$file)) -Destination (Join-Path $release 'QA')}}
$third=Join-Path $release 'Project/ThirdParty'
$juceDest=Join-Path $third 'JUCE'
New-Item -ItemType Directory -Force -Path (Join-Path $juceDest 'extras') | Out-Null
$juce=Join-Path $workspace 'RADICAL_RECORDS_ONE_KNOB_FILTER_v5_42_WORK/Project/JUCE'
$webview=Join-Path $workspace 'RADICAL_RECORDS_ONE_KNOB_FILTER_v5_42_WORK/Project/Dependencies/WebView2'
if(Test-Path -LiteralPath (Join-Path $root 'ThirdParty/JUCE/CMakeLists.txt')){$juce=Join-Path $root 'ThirdParty/JUCE'}
if(Test-Path -LiteralPath (Join-Path $root 'ThirdParty/WebView2')){$webview=Join-Path $root 'ThirdParty/WebView2'}
foreach($dir in @('modules','docs')){Copy-Item -LiteralPath (Join-Path $juce $dir) -Destination $juceDest -Recurse}
Copy-Item -LiteralPath (Join-Path $juce 'extras/Build') -Destination (Join-Path $juceDest 'extras') -Recurse
foreach($file in @('CMakeLists.txt','LICENSE.md','JUCE.spdx.json','CHANGE_LIST.md')){Copy-Item -LiteralPath (Join-Path $juce $file) -Destination $juceDest}
Copy-Item -LiteralPath $webview -Destination $third -Recurse
$manifest=Get-ChildItem -LiteralPath $release -File -Recurse | ForEach-Object {[pscustomobject]@{File=$_.FullName.Substring($release.Length+1);Bytes=$_.Length;SHA256=(Get-FileHash -LiteralPath $_.FullName).Hash}}
$manifest | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $release 'MANIFEST_SHA256.json')
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=Join-Path $root ('RADICAL_KRICKER_WINDOWS_v'+$Version+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory($release,$zip,[IO.Compression.CompressionLevel]::Optimal,$true)
$vstZip=Join-Path $root ('RADICAL_KRICKER_VST3_v'+$Version+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $release 'VST3'),$vstZip,[IO.Compression.CompressionLevel]::Optimal,$false)
$presetZip=Join-Path $root ('RADICAL_KRICKER_NEWSTYLE_1-3_v'+$Version+'.zip')
[IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $release 'Presets'),$presetZip,[IO.Compression.CompressionLevel]::Optimal,$false)
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
try{
 foreach($relative in @('Standalone/RADICAL KRICKER.exe','Radical Kricker Setup.exe','VST3/RADICAL KRICKER.vst3/Contents/x86_64-win/RADICAL KRICKER.vst3','Project/Source/Engine.h','Project/Web/modern.css','Project/ThirdParty/JUCE/CMakeLists.txt')){
  $entry=$archive.Entries | Where-Object {$_.FullName.Replace('\','/').EndsWith('/'+$relative)}
  if(!$entry){throw "Falta $relative en el ZIP"}
  $stream=$entry.Open();$sha=[Security.Cryptography.SHA256]::Create()
  try{$hash=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')}finally{$stream.Dispose();$sha.Dispose()}
  if($hash -ne (Get-FileHash -LiteralPath (Join-Path $release $relative)).Hash){throw "Hash distinto para $relative"}
 }
 if($archive.Entries.Count -lt $manifest.Count){throw 'Faltan archivos en el ZIP.'}
}finally{$archive.Dispose()}
foreach($artifact in @($zip,$vstZip,$presetZip,(Join-Path $release 'Radical Kricker Setup.exe'))){$hash=(Get-FileHash -LiteralPath $artifact).Hash;Set-Content -LiteralPath ($artifact+'.sha256.txt') -Value ($hash+'  '+[IO.Path]::GetFileName($artifact))}
@{ZIP=$zip;Bytes=(Get-Item -LiteralPath $zip).Length;Files=$manifest.Count;Installer=(Join-Path $release 'Radical Kricker Setup.exe');VST3=$vstZip;Presets=$presetZip} | ConvertTo-Json
