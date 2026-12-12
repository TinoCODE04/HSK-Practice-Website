param([switch]$Development, [switch]$Production, [switch]$Rebuild)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if ($Development -and ($Production -or $Rebuild)) { throw 'Choose development mode or production mode, not both.' }
$useProduction = $Production -or $Rebuild
if (!(Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24 LTS, then run this script again.' }
if (!(Test-Path -LiteralPath 'node_modules/next/package.json')) { throw 'Run npm ci first to install locked dependencies.' }
& node scripts/local-db.mjs
if ($LASTEXITCODE -ne 0) { throw 'Local PostgreSQL could not start.' }
& node --env-file=.env.local scripts/migrate.mjs
if ($LASTEXITCODE -ne 0) { throw 'Migration failed.' }
& node scripts/setup-auth-local.mjs
if ($LASTEXITCODE -ne 0) { throw 'Local auth configuration failed.' }
& node --env-file=.env.local --import tsx scripts/migrate-accounts.ts
if ($LASTEXITCODE -ne 0) { throw 'Account migration failed.' }
& node --env-file=.env.local scripts/import-content.mjs
if ($LASTEXITCODE -ne 0) { throw 'Content import failed.' }
if (!$useProduction) {
  Write-Host 'Development mode: saving page code or CSS automatically updates the browser.'
  Write-Host 'Open http://127.0.0.1:3000 - keep this terminal open. Stop with Ctrl+C.'
  & node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3000
  exit $LASTEXITCODE
}
if ($Rebuild -or !(Test-Path -LiteralPath '.next/BUILD_ID')) {
  & node node_modules/next/dist/bin/next build --webpack
  if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }
}
Write-Host 'Open http://127.0.0.1:3000 - keep this terminal open.'
Write-Host 'Production mode: code changes require -Rebuild. Use no flags for automatic updates.'
& node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
exit $LASTEXITCODE
