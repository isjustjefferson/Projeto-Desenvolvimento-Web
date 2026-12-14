$ErrorActionPreference = 'Stop'
$raiz = $PSScriptRoot
$envLocal = Join-Path $raiz '.env.local'
if (-not (Test-Path -LiteralPath $envLocal)) {
  throw "Arquivo .env.local nao encontrado em $raiz"
}
Get-Content -LiteralPath $envLocal | ForEach-Object {
  if ($_ -match '^\s*([^#=]+)=(.*)$') {
    Set-Item -Path ("Env:" + $matches[1].Trim()) -Value $matches[2].Trim()
  }
}
Set-Location -LiteralPath $raiz
& (Join-Path $raiz '.venv\Scripts\python.exe') -m uvicorn main:app --host 127.0.0.1 --port 8000
