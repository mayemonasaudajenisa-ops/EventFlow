@echo off
echo ==============================================
echo   Starting EventFlow MERN Development Servers
echo ==============================================
echo.
echo [1/2] Launching Backend Server on http://localhost:5000 ...
start "EventFlow Backend (Port 5000)" cmd /k "cd server && npm run dev"

echo [2/2] Launching Vite Frontend on http://localhost:5173 ...
start "EventFlow Frontend (Port 5173)" cmd /k "cd client && npm run dev"

echo.
echo All servers are running!
echo Frontend UI : http://localhost:5173
echo Discovery UI: http://localhost:5173/discover
echo Backend API : http://localhost:5000
echo.
