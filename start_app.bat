@echo off
echo Starting Smart Study Hub...

echo Starting Backend Server...
start cmd /k "cd backend && npm run dev"

echo Starting Frontend Server...
start cmd /k "cd \"project 1\" && npm run dev"

echo Successfully initiated both servers in separate windows!
