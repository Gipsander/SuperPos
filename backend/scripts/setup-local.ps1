# Ejecutar desde PowerShell: .\backend\scripts\setup-local.ps1
$ErrorActionPreference = 'Stop'
$backendDir = Split-Path $PSScriptRoot -Parent
$psqlExe = 'C:\Program Files\PostgreSQL\19\bin\psql.exe'
if (-not (Test-Path -LiteralPath $psqlExe)) { throw 'No se encontro psql 19. Ajusta psqlExe a tu instalacion.' }
if (Test-Path -LiteralPath (Join-Path $backendDir '.env')) { throw 'Ya existe backend/.env. Se conserva. Sigue la guia para una instalacion existente.' }
$secret = Read-Host 'Contrasena local del usuario postgres (no se mostrara)' -AsSecureString
$adminPassword = [System.Net.NetworkCredential]::new('', $secret).Password
$oldPassword = $env:PGPASSWORD
$oldUrl = $env:DATABASE_URL
$oldSeed = $env:SEED_PASSWORD
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$appPassword = [Convert]::ToBase64String($bytes)
$rng.GetBytes($bytes)
$demoPassword = [Convert]::ToBase64String($bytes)
try {
 $env:PGPASSWORD = $adminPassword
 $present = & $psqlExe -X -w -h 127.0.0.1 -U postgres -d postgres -tAc "SELECT count(*) FROM pg_database WHERE datname='superpos'"
 if ($LASTEXITCODE -ne 0) { throw 'No se pudo autenticar. No se modifico la configuracion.' }
 if ($present.Trim() -ne '0') { throw 'Ya existe superpos. No se sobrescribe; revisa la guia.' }
 $sql = "CREATE ROLE superpos_owner LOGIN PASSWORD '$appPassword' NOSUPERUSER NOCREATEDB NOCREATEROLE;"
 $sql | & $psqlExe -X -w -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1
 if ($LASTEXITCODE -ne 0) { throw 'No se creo el rol; revisa si ya existe.' }
 & $psqlExe -X -w -h 127.0.0.1 -U postgres -d postgres -v ON_ERROR_STOP=1 -c 'CREATE DATABASE superpos OWNER superpos_owner;'
 if ($LASTEXITCODE -ne 0) { throw 'No se creo la base; el rol quedo creado para diagnostico.' }
 $env:DATABASE_URL = 'postgresql://superpos_owner:' + [Uri]::EscapeDataString($appPassword) + '@127.0.0.1:5432/superpos'
 $env:SEED_PASSWORD = $demoPassword
 $content = "DATABASE_URL=$env:DATABASE_URL`nHOST=127.0.0.1`nPORT=3001`n"
 [IO.File]::WriteAllText((Join-Path $backendDir '.env'),$content)
 & node (Join-Path $PSScriptRoot 'migrate.mjs')
 if ($LASTEXITCODE -ne 0) { throw 'Migracion fallo. La configuracion se conserva para corregir y reintentar.' }
 & node (Join-Path $PSScriptRoot 'seed.mjs')
 if ($LASTEXITCODE -ne 0) { throw 'Seed fallo. No se eliminaron datos.' }
 [IO.File]::WriteAllText((Join-Path $backendDir '.env.demo'),"# Credenciales exclusivamente de demostracion local. No compartir.`nSEED_PASSWORD=$demoPassword`n")
 Write-Host 'Base superpos instalada. Credencial demo guardada en backend/.env.demo (ignorado por Git).'
 Write-Host 'Usuarios: rafael, gipsander, luis. Para iniciar: cd backend; npm start'
} finally { $env:PGPASSWORD=$oldPassword; $env:DATABASE_URL=$oldUrl; $env:SEED_PASSWORD=$oldSeed; $adminPassword=$null; $rng.Dispose() }
