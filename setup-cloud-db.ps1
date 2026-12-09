param([switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath '.env.cloud')) { throw 'Create .env.cloud from .env.cloud.example and paste your cloud database connection strings first.' }
if ($CheckOnly) { & node --env-file=.env.cloud scripts/cloud-db.mjs }
else { & node --env-file=.env.cloud scripts/cloud-db.mjs --import }
if ($LASTEXITCODE -ne 0) { throw 'Cloud database setup did not complete. Check the error above.' }
