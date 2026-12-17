@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo Criando ambiente virtual Python...
  py -m venv .venv
)

".venv\Scripts\python.exe" -m pip install -r backend\requirements.txt
".venv\Scripts\python.exe" -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
