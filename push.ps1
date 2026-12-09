# PowerShell script to push changes to GitHub
Write-Host "BLUFF Project - Push to GitHub" -ForegroundColor Green
Write-Host "=================================" -ForegroundColor Green
Write-Host ""

# Check if git is available
try {
    $gitVersion = git --version 2>$null
    if ($gitVersion) {
        Write-Host "[SUCCESS] Git is available: $gitVersion" -ForegroundColor Green
    } else {
        Write-Host "[ERROR] Git not found. Please ensure Git is installed and in PATH." -ForegroundColor Red
        Write-Host "Download from: https://git-scm.com/download/win" -ForegroundColor Yellow
        pause
        exit 1
    }
} catch {
    Write-Host "[ERROR] Git not found. Please ensure Git is installed and in PATH." -ForegroundColor Red
    Write-Host "Download from: https://git-scm.com/download/win" -ForegroundColor Yellow
    pause
    exit 1
}

Write-Host ""
Write-Host "Current directory: $(Get-Location)" -ForegroundColor Cyan
Write-Host ""

# Stage all changes
Write-Host "Staging all changes..." -ForegroundColor Yellow
git add .

# Commit changes
Write-Host ""
Write-Host "Committing changes..." -ForegroundColor Yellow
git commit -m "Fix homepage blank issue: Rename ReviewerModal to BluffScoreModal, restore analytics, fix imports, install missing packages"

# Push to GitHub
Write-Host ""
Write-Host "Pushing to GitHub..." -ForegroundColor Yellow
git push origin main

Write-Host ""
Write-Host "=================================" -ForegroundColor Green
Write-Host "[SUCCESS] Changes pushed to GitHub!" -ForegroundColor Green
Write-Host "Repository: https://github.com/rkphariharan/bluff" -ForegroundColor Cyan
Write-Host "Vercel will automatically deploy from main branch" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Green
Write-Host ""
pause