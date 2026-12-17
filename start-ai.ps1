$root = $PSScriptRoot
Set-Location $root

$python = if (Test-Path "$root\.venv\Scripts\python.exe") {
  "$root\.venv\Scripts\python.exe"
} else {
  $null
}

if (-not $python) {
  Write-Host "Criando ambiente virtual Python..."
  py -m venv .venv
  $python = "$root\.venv\Scripts\python.exe"
}

& $python -m pip install -r "$root\backend\requirements.txt"
& $python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
