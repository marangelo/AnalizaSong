# PHP 8.4 + nginx (imagen de kool) con Node 24 y pnpm.
# Vite necesita PHP porque el plugin Wayfinder ejecuta `php artisan wayfinder:generate`.
FROM kooldev/php:8.4-nginx

RUN apk add --no-cache nodejs npm \
    && npm install -g pnpm@10 \
    && npm cache clean --force
