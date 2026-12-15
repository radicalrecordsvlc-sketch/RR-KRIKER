param([string]$Version='2.3.0')
$ErrorActionPreference='Stop'
if($Version -notmatch '^[A-Za-z0-9._-]+$'){throw 'Versión inválida.'}
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$release=Join-Path $root ('Release_'+$Version)
$setup=Join-Path $release 'Radical Kricker 2 Setup.exe'
$standalone=Join-Path $root 'build/Sting_artefacts/Release/Standalone'
$synth=Join-Path $root 'build/Sting_artefacts/Release/VST3/RADICAL KRICKER 2.vst3'
$fx=Join-Path $root 'build/KrickerFx_artefacts/Release/VST3/RADICAL KRICKER FX.vst3'
$juce=Join-Path $root 'ThirdParty/JUCE'
$webview=Join-Path $root 'ThirdParty/WebView2'
if(!(Test-Path -LiteralPath (Join-Path $juce 'CMakeLists.txt'))){
 $juce=Join-Path $root '../RADICAL_RECORDS_ONE_KNOB_FILTER_v5_42_WORK/Project/JUCE'
}
if(!(Test-Path -LiteralPath (Join-Path $webview 'include/WebView2.h'))){
 $webview=Join-Path $root '../RADICAL_RECORDS_ONE_KNOB_FILTER_v5_42_WORK/Project/Dependencies/WebView2'
}
foreach($path in @($setup,(Join-Path $standalone 'RADICAL KRICKER 2.exe'),$synth,$fx)){
 if(!(Test-Path -LiteralPath $path)){throw "Falta $path. Compila el proyecto y el instalador antes de empaquetar."}
}
$stage=Join-Path $release ('Package-'+[guid]::NewGuid().ToString('N'))
foreach($folder in @('Standalone','VST3','Source Project','Demo')){New-Item -ItemType Directory -Path (Join-Path $stage $folder) -Force | Out-Null}
Copy-Item -LiteralPath $setup -Destination $stage
Copy-Item -LiteralPath (Join-Path $standalone 'RADICAL KRICKER 2.exe') -Destination (Join-Path $stage 'Standalone')
Get-ChildItem -LiteralPath $standalone -File -Filter '*.dll' | Copy-Item -Destination (Join-Path $stage 'Standalone')
foreach($plugin in @($synth,$fx)){Copy-Item -LiteralPath $plugin -Destination (Join-Path $stage 'VST3') -Recurse}
foreach($name in @('CMakeLists.txt','Source','Web','Tests','Presets','Examples','LICENSE.txt','AGPL-3.0.txt')){
 $file=Join-Path $root $name
 if(Test-Path -LiteralPath $file){Copy-Item -LiteralPath $file -Destination (Join-Path $stage 'Source Project') -Recurse}
}
$docsTarget=Join-Path $stage 'Source Project/Docs'
$toolsTarget=Join-Path $stage 'Source Project/Tools'
New-Item -ItemType Directory -Path @($docsTarget,$toolsTarget) -Force | Out-Null
Get-ChildItem -LiteralPath (Join-Path $root 'Docs') -Filter '*.md' -File | Copy-Item -Destination $docsTarget
foreach($tool in @('generate-schema.cjs','build-windows.bat','build-installer.ps1','Installer.cs','Installer.manifest','package.ps1','studio-ui-qa.cjs','random-qa.cjs')){
 Copy-Item -LiteralPath (Join-Path $root ('Tools/'+$tool)) -Destination $toolsTarget
}
foreach($demo in @('KRICKER_V2_NEWSTYLE_PREVIEW.wav','KRICKER_PARALLEL_RACK.png','KRICKER_SYNTH_23.png','KRICKER_MOTION_23.png','KRICKER_FX_WORKBENCH.png','KRICKER_SAMPLE_EDITOR.png','KRICKER_WAVE_DRAW.png','KRICKER_MIXER.png','KRICKER_COMPRESSOR_EDITOR.png','KRICKER_PITO_LAB.png')){
 $file=Join-Path $root "QA/$demo"
 if(Test-Path -LiteralPath $file){Copy-Item -LiteralPath $file -Destination (Join-Path $stage 'Demo')}
}
$juceTarget=Join-Path $stage 'Source Project/ThirdParty/JUCE'
$webviewTarget=Join-Path $stage 'Source Project/ThirdParty/WebView2'
foreach($dir in @($juceTarget,(Join-Path $juceTarget 'extras'),$webviewTarget)){
 New-Item -ItemType Directory -Path $dir -Force | Out-Null
}
foreach($entry in @('CMakeLists.txt','LICENSE.md','CHANGE_LIST.md','JUCE.spdx.json','modules')){
 Copy-Item -LiteralPath (Join-Path $juce $entry) -Destination $juceTarget -Recurse
}
Copy-Item -LiteralPath (Join-Path $juce 'extras/Build') -Destination (Join-Path $juceTarget 'extras') -Recurse
foreach($entry in @('include','x64','LICENSE.txt','NOTICE.txt')){
 Copy-Item -LiteralPath (Join-Path $webview $entry) -Destination $webviewTarget -Recurse
}
Copy-Item -LiteralPath (Join-Path $root 'Docs/LEEME_V2_ES.md') -Destination $stage
$zip=Join-Path $release ('Radical Kricker V2 '+$Version+'.zip')
if(Test-Path -LiteralPath $zip){throw "El ZIP $zip ya existe. Usa una versión distinta."}
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$zip,[IO.Compression.CompressionLevel]::Optimal,$false)
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
try {
 $sha=[Security.Cryptography.SHA256]::Create()
 try {
  foreach($file in Get-ChildItem -LiteralPath $stage -File -Recurse){
   $name=$file.FullName.Substring($stage.Length+1).Replace('\','/')
   $entry=$archive.GetEntry($name)
   if(!$entry){throw "Falta $name en el ZIP"}
   $stream=$entry.Open()
   try{$hash=[BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')}finally{$stream.Dispose()}
   if($hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash){throw "Contenido incorrecto: $name"}
  }
 } finally {$sha.Dispose()}
} finally {$archive.Dispose()}
Get-FileHash -LiteralPath @($zip,$setup) -Algorithm SHA256 | ForEach-Object {"$($_.Hash)  $(Split-Path $_.Path -Leaf)"} | Set-Content -LiteralPath (Join-Path $release 'SHA256.txt') -Encoding UTF8
Write-Output "ZIP verificado: $zip"
