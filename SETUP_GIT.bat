@echo off
echo Setting up Git for current session...
echo.

:: Set Git path
set GIT_PATH=C:\Users\h19\AppData\Local\Programs\Git\bin
set PATH=%GIT_PATH%;%PATH%

echo Git path added: %GIT_PATH%
echo.

:: Test git
git --version
if %errorlevel% equ 0 (
    echo.
    echo [SUCCESS] Git is now available!
    echo You can use: git add . && git commit -m "message" && git push
) else (
    echo.
    echo [ERROR] Git not found at: %GIT_PATH%
    echo Please check if Git is installed at that location.
)

echo.
pause