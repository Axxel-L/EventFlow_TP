# Image de DEV de l'API.
# FrankenPHP = serveur web (Caddy) + moteur PHP officiel dans un seul binaire :
# un seul conteneur, sans nginx ni php-fpm à configurer.
FROM dunglas/frankenphp:1-php8.4

# Extensions PHP : Postgres, SQLite, RabbitMQ (amqp), intl, opcache...
RUN install-php-extensions pdo_pgsql pdo_sqlite intl zip opcache apcu amqp

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# ":8000" = écoute en HTTP simple sur le port 8000 (pas de HTTPS automatique en dev)
ENV COMPOSER_ALLOW_SUPERUSER=1 \
    SERVER_NAME=":8000"

WORKDIR /app

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint
RUN chmod +x /usr/local/bin/docker-entrypoint

EXPOSE 8000
ENTRYPOINT ["docker-entrypoint"]
CMD ["frankenphp", "run", "--config", "/etc/caddy/Caddyfile"]
