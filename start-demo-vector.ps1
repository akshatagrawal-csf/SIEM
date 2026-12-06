<#
.SYNOPSIS
  Authenticates against SentriX and launches Vector to stream live OWASP Juice Shop logs into SentriX.
.DESCRIPTION
  Reads SENTRIX_USERNAME / SENTRIX_PASSWORD / SENTRIX_API_URL from environment variables if set,
  or prompts interactively without storing any credentials on disk.
#>
param(
    [string]$ApiUrl = $(if ($env:SENTRIX_API_URL) { $env:SENTRIX_API_URL } else { "http://localhost:8000" }),
    [string]$VectorExe = "C:\Users\aksha\Downloads\vector-0.63.0-x86_64-pc-windows-msvc\bin\vector.exe",
    [string]$VectorConfig = "$PSScriptRoot\vector-juice-shop.yaml"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $VectorExe)) {
    throw "Vector binary not found at $VectorExe"
}

$username = if ($env:SENTRIX_USERNAME) { $env:SENTRIX_USERNAME } else { Read-Host "SentriX username (analyst or admin)" }
if ($env:SENTRIX_PASSWORD) {
    $password = $env:SENTRIX_PASSWORD
} else {
    $secPass = Read-Host "SentriX password" -AsSecureString
    $password = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secPass)
    )
}

Write-Host "Authenticating with SentriX at $ApiUrl ..." -ForegroundColor Cyan
$loginBody = @{ username = $username; password = $password } | ConvertTo-Json
$loginResp = Invoke-RestMethod -Uri "$ApiUrl/api/auth/login" -Method Post -ContentType "application/json" -Body $loginBody

if (-not $loginResp.access_token) {
    throw "Login succeeded without returning an access_token."
}

$env:SENTRIX_TOKEN = $loginResp.access_token
Write-Host "Authenticated as $($loginResp.username) (role: $($loginResp.role), org_id: $($loginResp.org_id))." -ForegroundColor Green
Write-Host "Starting Vector log collector (Ctrl+C to stop)..." -ForegroundColor Cyan

& $VectorExe --dangerously-allow-env-var-interpolation --config $VectorConfig
