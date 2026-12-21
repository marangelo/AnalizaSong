#!/usr/bin/env bash
# Preparación automática al arrancar web_songs (la imagen de kool ejecuta
# el script indicado en la variable ENTRYPOINT antes de iniciar nginx/php-fpm).
# Hace que `docker compose up -d` baste también en un clon nuevo.
set -euo pipefail
cd /app/Songs

if [ ! -f .env ]; then
    echo "[preparar] Creando .env desde .env.example"
    cp .env.example .env
fi

# vendor/ vive en un volumen de Docker: la primera vez está vacío
if [ ! -f vendor/autoload.php ]; then
    echo "[preparar] Instalando dependencias de PHP (composer install)"
    composer install --no-interaction --no-progress --prefer-dist
fi

if ! grep -qE '^APP_KEY=.+' .env; then
    echo "[preparar] Generando APP_KEY"
    php artisan key:generate --force
fi

if [ ! -f database/database.sqlite ]; then
    echo "[preparar] Creando database/database.sqlite"
    touch database/database.sqlite
fi

echo "[preparar] Migraciones"
php artisan migrate --force --no-interaction

echo "[preparar] Listo"
