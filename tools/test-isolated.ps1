param([string]$PgBin='C:\Program Files\PostgreSQL\19\bin',[int]$Port=55434,[switch]$Browser)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$run=Join-Path $root ('.local\week3-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $run | Out-Null
$data=Join-Path $run 'pgdata'
$oldDatabase=$env:DATABASE_URL
$oldSeed=$env:SEED_PASSWORD
Push-Location $root
try {
  & (Join-Path $PgBin 'initdb.exe') -D $data -U postgres -A trust --encoding=UTF8 --no-locale | Out-Null
  if($LASTEXITCODE -ne 0){throw 'initdb falló'}
  $log=Join-Path $run 'postgres.log'
  $pgStart=Start-Process -FilePath (Join-Path $PgBin 'pg_ctl.exe') -ArgumentList @('-D',"`"$data`"",'-l',"`"$log`"",'-o',"`"-h 127.0.0.1 -p $Port`"",'-w','start') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $run 'start.out') -RedirectStandardError (Join-Path $run 'start.err')
  # WaitForExit espera pg_ctl, no todo el árbol que contiene el servidor persistente.
  $pgStart.WaitForExit()
  if($pgStart.ExitCode -ne 0){throw 'PostgreSQL aislado no arrancó; revisa start.err'}
  & (Join-Path $PgBin 'createdb.exe') -h 127.0.0.1 -p $Port -U postgres superpos_test
  if($LASTEXITCODE -ne 0){throw 'No se creó superpos_test'}
  $env:DATABASE_URL="postgresql://postgres@127.0.0.1:$Port/superpos_test"
  node --test --test-concurrency=1 backend/tests/integration.test.mjs
  if($LASTEXITCODE -ne 0){throw 'Fallaron pruebas API'}
  if($Browser){
    & (Join-Path $PgBin 'createdb.exe') -h 127.0.0.1 -p $Port -U postgres superpos_e2e
    if($LASTEXITCODE -ne 0){throw 'No se creó superpos_e2e'}
    $env:DATABASE_URL="postgresql://postgres@127.0.0.1:$Port/superpos_e2e"
    $env:SEED_PASSWORD='Browser-test-2026'
    node backend/scripts/migrate.mjs
    if($LASTEXITCODE -ne 0){throw 'Migración E2E falló'}
    node backend/scripts/seed.mjs
    if($LASTEXITCODE -ne 0){throw 'Seed E2E falló'}
    node tools/browser-week3.cjs
    if($LASTEXITCODE -ne 0){throw 'Fallaron pruebas de navegador'}
  }
} finally {
  if(Test-Path (Join-Path $data 'postmaster.pid')){ Start-Process -FilePath (Join-Path $PgBin 'pg_ctl.exe') -ArgumentList @('-D',"`"$data`"",'-m','fast','-w','stop') -WindowStyle Hidden -Wait -RedirectStandardOutput (Join-Path $run 'stop.out') -RedirectStandardError (Join-Path $run 'stop.err') }
  $env:DATABASE_URL=$oldDatabase
  $env:SEED_PASSWORD=$oldSeed
  Pop-Location
  Write-Output "Evidencia PostgreSQL: $run"
}
