@echo off
title Sign in to Claude
cd /d "%~dp0"
if not exist node_modules (call npm install || (pause & exit /b 1))
node lib/signin.mjs
pause
