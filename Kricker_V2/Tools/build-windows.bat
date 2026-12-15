@echo off
setlocal
cd /d "%~dp0.."
set "VSDEVCMD=C:\Program Files\Microsoft Visual Studio\18\Community\Common7\Tools\VsDevCmd.bat"
if exist "%VSDEVCMD%" call "%VSDEVCMD%" -arch=x64
set VSLANG=1033
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release %*
if errorlevel 1 exit /b 1
cmake --build build --target Sting_VST3 Sting_Standalone StingDSPQA StingPluginQA StingVST3QA StingCompatibilityQA Kricker2QA Kricker2Preview --parallel 4
if errorlevel 1 exit /b 1
ctest --test-dir build --output-on-failure
exit /b %errorlevel%
