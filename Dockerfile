# Enramada Community — imagen de un solo servicio (Apache + PHP + app ya compilada)
FROM node:22-alpine AS build
WORKDIR /app
ENV NODE_OPTIONS=--max-old-space-size=4096

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
COPY public ./public
COPY server ./server
COPY scripts ./scripts

RUN npm run build

FROM php:8.2-apache
ENV ENRAMADA_DATA_DIR=/var/lib/enramada
RUN a2enmod rewrite \
    && sed -ri '/<Directory \/var\/www\/>/,/<\/Directory>/ s/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf
RUN mkdir -p /var/lib/enramada \
    && chown -R www-data:www-data /var/lib/enramada
COPY server/php-community.ini /usr/local/etc/php/conf.d/community.ini
COPY --from=build /app/dist /var/www/html
RUN chown -R www-data:www-data /var/lib/enramada /var/www/html
VOLUME ["/var/lib/enramada"]
EXPOSE 80
