@echo off
echo BLUFF Project - Push to GitHub
echo ===============================
echo.
echo Make sure Git is installed and in your PATH.
echo.
echo Press any key to continue or Ctrl+C to cancel...
pause >nul

echo.
echo Changing to project directory...
cd /d "%~dp0"

echo.
echo Staging all changes...
git add .

echo.
echo Committing changes...
git commit -m "Fix homepage blank issue: Rename ReviewerModal to BluffScoreModal, restore analytics, fix imports, install missing packages"

echo.
echo Pushing to GitHub...
git push origin main

echo.
echo Done! Check https://github.com/rkphariharan/bluff
echo Vercel will automatically deploy.
pause