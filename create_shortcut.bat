@echo off
REM ===========================================================================
REM  create_shortcut.bat - ElectroPro
REM  Cree le raccourci "ElectroPro" sur le Bureau avec la nouvelle icone.
REM ===========================================================================
SET "SCRIPT_DIR=%~dp0"
SET "TARGET=%SCRIPT_DIR%run-electropro.bat"

cscript //nologo "%SCRIPT_DIR%create_shortcut.vbs" "%TARGET%"

echo.
pause
