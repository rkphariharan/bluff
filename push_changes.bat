@echo off
echo Pushing corrections to GitHub...
cd /d "C:\Users\h19\OneDrive - Capgemini\Desktop\vscode\bluff_prod"

echo.
echo Staging changes...
git add .

echo.
echo Committing changes...
git commit -m "Fix homepage blank issue and restore analytics: Rename ReviewerModal to BluffScoreModal, fix imports, install @vercel/analytics, fix setSearchNotice reference, clean up unused code"

echo.
echo Pushing to GitHub...
git push origin main

echo.
echo Done! Check https://github.com/rkphariharan/bluff for deployment status.
pause