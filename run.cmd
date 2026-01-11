@echo off
REM Launcher script for View Image MCP server (Windows)
REM Usage: run.cmd

setlocal enabledelayedexpansion

cd /d "%~dp0"

REM Run the server using ts-node for development
node -r ts-node/register ./src/index.ts
