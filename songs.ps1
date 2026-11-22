#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Atajos del entorno Docker de detector-acordes.

.EXAMPLE
    ./songs.ps1 iniciar       # levanta todo y abre http://localhost:84
    ./songs.ps1 pruebas       # PHPUnit + Vitest
#>
param(
    [Parameter(Position = 0)]
    [string] $Comando = 'ayuda',

    [Parameter(Position = 1, ValueFromRemainingArguments = $true)]
    [string[]] $Argumentos = @()
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$UrlApp = 'http://localhost:84'

function Invoke-Compose {
    docker compose @args
    if ($LASTEXITCODE -ne 0) { throw "docker compose $($args -join ' ') falló ($LASTEXITCODE)" }
}

# Ejecuta un comando dentro del contenedor de PHP
function Invoke-App { Invoke-Compose exec web_songs @args }

# Ejecuta un comando dentro del contenedor de Node/Vite
function Invoke-Node { Invoke-Compose exec node_songs @args }

function Wait-Vite {
    Write-Host '⏳ Esperando a Vite (la primera vez instala dependencias y tarda unos minutos)...'
    for ($i = 0; $i -lt 180; $i++) {
        try {
            Invoke-WebRequest 'http://localhost:5173/@vite/client' -UseBasicParsing -TimeoutSec 3 | Out-Null
            return
        } catch { Start-Sleep -Seconds 2 }
    }
    Write-Warning 'Vite no respondió a tiempo; revisa: ./songs.ps1 logs node_songs'
}

function Start-Entorno {
    if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host '📄 .env creado desde .env.example' }

    Invoke-Compose up -d --build

    # vendor/ vive en un volumen: instalarlo si está vacío
    docker compose exec -T web_songs test -f vendor/autoload.php
    if ($LASTEXITCODE -ne 0) { Invoke-App composer install --no-interaction }

    if (-not (Select-String -Path .env -Pattern '^APP_KEY=.+' -Quiet)) { Invoke-App php artisan key:generate }
    Invoke-App php artisan migrate --force

    Wait-Vite
    Write-Host "✅ Listo: $UrlApp"
    Start-Process $UrlApp
}

switch ($Comando) {
    'iniciar'      { Start-Entorno }
    'detener'      { Invoke-Compose stop }
    'reiniciar'    { Invoke-Compose restart }
    'estado'       { Invoke-Compose ps }
    'logs'         { Invoke-Compose logs -f --tail=100 @Argumentos }
    # Vite ya corre en node_songs (`pnpm run dev`); esto muestra su salida
    'dev'          { Invoke-Compose logs -f --tail=50 node_songs }
    'pruebas'      { Invoke-App php artisan test; Invoke-Node pnpm run test }
    'pruebas:php'  { Invoke-App php artisan test @Argumentos }
    'pruebas:js'   { Invoke-Node pnpm run test @Argumentos }
    'build'        { Invoke-Node pnpm run build }
    'artisan'      { Invoke-App php artisan @Argumentos }
    'composer'     { Invoke-App composer @Argumentos }
    'pnpm'         { Invoke-Node pnpm @Argumentos }
    'shell'        { Invoke-App sh }
    default {
        @'
Uso: ./songs.ps1 <comando> [argumentos]

  iniciar       Levanta los contenedores, instala dependencias, migra y abre la app
  detener       Detiene los contenedores
  reiniciar     Reinicia los contenedores
  estado        Muestra el estado de los contenedores
  logs [serv]   Sigue los logs (todos o de un servicio)
  dev           Muestra la salida de Vite (npm run dev corre en node_songs)
  pruebas       PHPUnit + Vitest
  pruebas:php   Solo PHPUnit
  pruebas:js    Solo Vitest
  build         Build de producción de los assets
  artisan ...   php artisan dentro del contenedor
  composer ...  composer dentro del contenedor
  pnpm ...      pnpm dentro del contenedor de Node
  shell         Terminal dentro del contenedor de PHP
'@ | Write-Host
    }
}
