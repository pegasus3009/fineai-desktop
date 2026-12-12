@echo off
setlocal
cd /d "%~dp0"
where npm >nul 2>nul || (echo Install Node.js LTS first. & pause & exit /b 1)
call npm install --no-audit --no-fund || goto fail
call npm test || goto fail
call npm run dist || goto fail
 echo Installer is in dist. Do not publish.
pause
exit /b 0
:fail
echo Build failed. Review the output above.
pause
exit /b 1
