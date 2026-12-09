@echo off
echo BLUFF Project - Quick Git Push
echo ===============================
echo.

:: Setup Git path for this session
set GIT_PATH=C:\Users\h19\AppData\Local\Programs\Git\bin
set PATH=%GIT_PATH%;%PATH%

echo Current directory: %CD%
echo.

echo Staging changes...
git add .

echo.
echo Committing changes...
git commit -m "Update: %date% %time%"

echo.
echo Pushing to GitHub...
git push origin main

echo.
echo [DONE] Changes pushed to: https://github.com/rkphariharan/bluff
echo.
pause