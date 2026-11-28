# Fills MYSQL_URL (and TEST_MYSQL_URL) in server/.env for the demo backend.
# Asks for your MySQL password in a masked prompt; it is written only into server/.env
# (ignored by git) and never printed.
#
#   powershell -ExecutionPolicy Bypass -File server\scripts\set-mysql-url.ps1
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '..\.env'
if (-not (Test-Path $envFile)) { Copy-Item (Join-Path $PSScriptRoot '..\.env.example') $envFile }

$user = Read-Host 'MySQL user (press Enter for root)'
if (-not $user) { $user = 'root' }
$secure = Read-Host "Password for MySQL user $user" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
$password = [Uri]::EscapeDataString($plain)

$lines = Get-Content $envFile
if (-not ($lines -match '^MYSQL_URL=')) { $lines += 'MYSQL_URL=' }
if (-not ($lines -match '^TEST_MYSQL_URL=')) { $lines += 'TEST_MYSQL_URL=' }
$lines = $lines -replace '^MYSQL_URL=.*$', "MYSQL_URL=mysql://${user}:$password@localhost:3306/amanat_demo"
$lines = $lines -replace '^TEST_MYSQL_URL=.*$', "TEST_MYSQL_URL=mysql://${user}:$password@localhost:3306/amanat_demo_test"
[IO.File]::WriteAllLines((Resolve-Path $envFile), $lines)
Write-Host 'server/.env updated with MYSQL_URL and TEST_MYSQL_URL. The password was not displayed.'
