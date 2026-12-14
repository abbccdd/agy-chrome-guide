@echo off
node "%~dp0control.mjs" resume
if errorlevel 1 pause
