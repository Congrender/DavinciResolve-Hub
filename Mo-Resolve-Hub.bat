@echo off
chcp 65001 >nul
title Resolve Hub
python "%~dp0hub\serve.py"
if errorlevel 1 pause
