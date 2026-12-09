@echo off
echo Running Git Push for BLUFF Project...
echo.
echo If this doesn't work, open PowerShell and run:
echo    cd "C:\Users\h19\OneDrive - Capgemini\Desktop\vscode\bluff_prod"
echo    .\push.ps1
echo.
echo Or run these commands manually:
echo    git add .
echo    git commit -m "Fix homepage blank issue: Rename ReviewerModal to BluffScoreModal, restore analytics, fix imports, install missing packages"
echo    git push origin main
echo.
pause

:: Try to run PowerShell script
powershell -ExecutionPolicy Bypass -File "%~dp0push.ps1"