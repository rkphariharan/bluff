@echo off
echo Testing Git installation...
echo.

:: Try to run git
git --version >nul 2>nul
if %errorlevel% equ 0 (
    echo [SUCCESS] Git is working!
    echo Version: 
    git --version
    echo.
    echo You can now run PUSH_TO_GITHUB.bat
) else (
    echo [ERROR] Git not found in PATH!
    echo.
    echo Please make sure:
    echo 1. Git is installed on your laptop
    echo 2. Git is added to system PATH
    echo.
    echo To add Git to PATH:
    echo 1. Search "Environment Variables" in Windows
    echo 2. Edit "Path" variable
    echo 3. Add Git bin folder (usually: C:\Program Files\Git\bin)
)

echo.
pause