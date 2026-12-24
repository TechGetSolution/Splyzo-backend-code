@echo off
REM Splyzo Backend - ek command setup (Windows)
REM Chalao: setup.bat par double-click karo, ya Command Prompt mein setup.bat likho
cd /d "%~dp0"

echo ===============================================
echo   Splyzo Backend Setup
echo ===============================================

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js nahi mila. Pehle https://nodejs.org se Node 20+ install karo.
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo Node: %%v

echo.
echo [1/4] Packages install ho rahe hain (npm install)...
call npm install
if errorlevel 1 ( echo npm install fail ho gaya & pause & exit /b 1 )

if not exist .env (
  copy .env.example .env >nul
  echo [2/4] .env ban gaya
) else (
  echo [2/4] .env pehle se hai, wahi rakha
)

REM Docker hai to PostgreSQL, nahi to demo mode
set USE_PG=0
where docker >nul 2>nul
if not errorlevel 1 (
  docker info >nul 2>nul
  if not errorlevel 1 set USE_PG=1
)

if "%USE_PG%"=="1" (
  echo.
  echo [3/4] Docker mila - PostgreSQL database start ho raha hai...
  docker compose up -d db
  echo Database ready hone ka wait ^(20 second^)...
  timeout /t 20 /nobreak >nul
  powershell -Command "(Get-Content .env) -replace '^DB_MODE=.*','DB_MODE=prisma' | Set-Content .env"
  echo Tables ban rahe hain + seed data ja raha hai...
  call npx prisma generate
  call npx prisma db push
  call npm run seed
) else (
  echo.
  echo [3/4] Docker nahi mila - DEMO mode chalega ^(database ki zaroorat nahi^).
  echo       Data RAM mein rahega, server restart par seed data wapas aa jayega.
  echo       Asli PostgreSQL ke liye Docker Desktop install karke setup.bat dobara chalao.
  powershell -Command "(Get-Content .env) -replace '^DB_MODE=.*','DB_MODE=memory' | Set-Content .env"
)

echo.
echo [4/4] Server start ho raha hai...
echo -----------------------------------------------
echo   Health check : http://localhost:4000/health
echo   API base     : http://localhost:4000/api/v1
echo   Demo OTP     : 123456
echo   Customer     : 9876543210
echo   Supplier     : 9811111111 (Sharma Traders)
echo   Admin        : 9999999999
echo   Band karne ke liye Ctrl+C dabao
echo -----------------------------------------------
call npm start
pause
