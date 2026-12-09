@echo off
echo ============================================
echo ADDING GIT TO SYSTEM PATH
echo ============================================
echo.

:: Git installation path found earlier
set GIT_PATH=C:\Users\h19\AppData\Local\Programs\Git\bin

echo Found Git at: %GIT_PATH%
echo.

:: Check if already in PATH
echo %PATH% | findstr /i "%GIT_PATH%" >nul
if %errorlevel% equ 0 (
    echo Git is already in PATH.
    goto :test_git
)

echo Adding Git to PATH for current session...
set PATH=%GIT_PATH%;%PATH%

:test_git
echo.
echo Testing Git...
git --version
if %errorlevel% equ 0 (
    echo.
    echo [SUCCESS] Git is now working in this session!
) else (
    echo.
    echo [ERROR] Git still not working.
    goto :instructions
)

echo.
echo ============================================
echo TO ADD GIT PERMANENTLY TO SYSTEM PATH:
echo ============================================
echo.
echo Method 1: Using System Properties
echo 1. Press Win + R, type "sysdm.cpl" and press Enter
echo 2. Go to "Advanced" tab
echo 3. Click "Environment Variables"
echo 4. Under "System variables", find "Path" and click "Edit"
echo 5. Click "New" and add: %GIT_PATH%
echo 6. Click OK on all windows
echo.
echo Method 2: Using PowerShell (Run as Administrator)
echo [System.Environment]::SetEnvironmentVariable("Path", $env:Path + ";%GIT_PATH%", "Machine")
echo.
echo Method 3: Using Command Prompt (Run as Administrator)
echo setx /M PATH "%%PATH%%;%GIT_PATH%"
echo.
echo After adding, restart Command Prompt/PowerShell.
echo.
echo ============================================
echo CURRENT GIT STATUS:
echo ============================================
git --version
echo.
echo Git location: %GIT_PATH%
echo.
pause