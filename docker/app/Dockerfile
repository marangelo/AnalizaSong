# PHP 8.4 + nginx (imagen de kool) con Node 24 y pnpm.
# Vite necesita PHP porque el plugin Wayfinder ejecuta `php artisan wayfinder:generate`.
FROM kooldev/php:8.4-nginx

RUN apk add --no-cache nodejs npm \
    && npm install -g pnpm@10 \
    && npm cache clean --force

# nginx ya registra cada petición; el log de acceso de php-fpm solo la repetía
# como "GET /index.php" en una segunda línea.
RUN printf '[www]\naccess.log = /dev/null\n' > /usr/local/etc/php-fpm.d/zz-sin-log-acceso.conf
