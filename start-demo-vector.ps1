<#
.SYNOPSIS
  Authenticates against SentriX and launches Vector to stream live OWASP Juice Shop logs into SentriX.
.DESCRIPTION
  Reads SENTRIX_USERNAME / SENTRIX_PASSWORD / SENTRIX_API_URL from environment variables if set,
  or prompts interactively without storing any credentials on disk.
#>
param(
    [string]$ApiUrl = $(if ($env:SENTRIX_API_URL) { $env:SENTRIX_API_URL } else { "https://sentrix-backend-4t40.onrender.com" }),
    [string]$VectorExe = "C:\Users\aksha\Downloads\vector-0.63.0-x86_64-pc-windows-msvc\bin\vector.exe",
    [string]$VectorConfig = "$PSScriptRoot\vector-juice-shop.yaml"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $VectorExe)) {
    throw "Vector binary not found at $VectorExe"
}

try {
    $null = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 3
    Write-Host "[OK] OWASP Juice Shop reachable at http://localhost:3000" -ForegroundColor Green
} catch {
    Write-Warning "[WARN] OWASP Juice Shop is not responding at http://localhost:3000. Run 'docker start juiceshop-live' first."
}

$logDir = Join-Path $PSScriptRoot "juice-shop-logs"
$latestLog = Get-ChildItem -Path $logDir -Filter "access.log.*" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($latestLog) {
    Write-Host "[OK] Monitored log file: $($latestLog.FullName) ($($latestLog.Length) bytes)" -ForegroundColor Green
} else {
    Write-Warning "[WARN] No access.log.* found in $logDir yet. Browse http://localhost:3000 to generate logs."
}

Write-Host "Checking SentriX backend health at $ApiUrl/health ..." -ForegroundColor Cyan
try {
    $health = Invoke-RestMethod -Uri "$ApiUrl/health" -TimeoutSec 15
    Write-Host "[OK] SentriX backend status: $($health.status)" -ForegroundColor Green
} catch {
    Write-Warning "[WARN] Backend health check timed out or failed (Render cold start may take 30-60s)."
}

$username = if ($env:SENTRIX_USERNAME) { $env:SENTRIX_USERNAME } else { Read-Host "SentriX username (analyst or admin, e.g. adam)" }
if ($env:SENTRIX_PASSWORD) {
    $password = $env:SENTRIX_PASSWORD
} else {
    $secPass = Read-Host "SentriX password" -AsSecureString
    $password = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
    )
}

Write-Host "Authenticating with SentriX at $ApiUrl/api/auth/login ..." -ForegroundColor Cyan
$loginBody = @{ username = $username; password = $password } | ConvertTo-Json
$loginResp = Invoke-RestMethod -Uri "$ApiUrl/api/auth/login" -Method Post -ContentType "application/json" -Body $loginBody

if (-not $loginResp.access_token) {
    throw "Login succeeded without returning an access_token."
}

$env:SENTRIX_TOKEN = $loginResp.access_token
try {
    Write-Host "[OK] Authenticated as $($loginResp.username) | role=$($loginResp.role) | org_id=$($loginResp.org_id)" -ForegroundColor Green
    Write-Host "[OK] Forwarding parsed events to $ApiUrl/api/events" -ForegroundColor Cyan
    Write-Host "Starting Vector log collector (Ctrl+C to stop)..." -ForegroundColor Cyan
    & $VectorExe --dangerously-allow-env-var-interpolation --config $VectorConfig
} finally {
    $env:SENTRIX_TOKEN = $null
}
