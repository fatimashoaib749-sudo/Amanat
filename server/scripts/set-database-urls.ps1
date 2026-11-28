# Fills DATABASE_URL and TEST_DATABASE_URL in server/.env.
# Asks for the amanat database user's password in a masked prompt; the password is
# written only into server/.env (ignored by git) and never printed.
#
#   powershell -ExecutionPolicy Bypass -File server\scripts\set-database-urls.ps1
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $PSScriptRoot '..\.env'
if (-not (Test-Path $envFile)) { Copy-Item (Join-Path $PSScriptRoot '..\.env.example') $envFile }

$secure = Read-Host 'Password for the amanat database user' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }

if ($password -notmatch '^[A-Za-z0-9]+$') {
  throw 'Use the letters-and-digits password you gave the amanat user (see docs/PHASE2_DESIGN.md section 9).'
}

$lines = Get-Content $envFile
$lines = $lines -replace '^DATABASE_URL=.*$', "DATABASE_URL=postgresql://amanat:$password@localhost:5432/amanat_dev"
$lines = $lines -replace '^TEST_DATABASE_URL=.*$', "TEST_DATABASE_URL=postgresql://amanat:$password@localhost:5432/amanat_test"
[IO.File]::WriteAllLines((Resolve-Path $envFile), $lines) # UTF-8 without a byte-order mark
Write-Host 'server/.env updated. The password was not displayed.'
