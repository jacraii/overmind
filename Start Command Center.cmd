@echo off
title AI Command Center
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is needed first: https://nodejs.org & pause & exit /b 1)
if not exist node_modules (echo Setting up for the first time... & call npm install || (pause & exit /b 1))
node server.mjs --open
if errorlevel 1 pause
