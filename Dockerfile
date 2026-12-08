ARG CI_REGISTRY_BASE
FROM node:22-alpine

# Install nginx, supervisor, curl, wget
RUN sed -i 's/https/http/' /etc/apk/repositories && \
    apk update && apk add --no-cache --allow-untrusted \
    nginx \
    supervisor \
    curl \
    wget \
    && mkdir -p /var/log/supervisor /run/nginx /var/www/html

# Set working directory
WORKDIR /app

# ------------------------
# Server setup (using pre-built artifacts from CI)
# ------------------------
COPY backend ./backend
RUN cd backend && npm install

# ------------------------
# Copy pre-built client to NGINX web root (both root and /vc route)
# ------------------------
RUN mkdir -p /var/www/html/vc
COPY frontend/dist /var/www/html
COPY frontend/dist /var/www/html/vc

# ------------------------
# NGINX config
# ------------------------
COPY default.conf /etc/nginx/http.d/default.conf

# ------------------------
# Supervisor config
# ------------------------
COPY supervisord.conf /etc/supervisor/conf.d/supervisord.conf

EXPOSE 5004 5003

CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/conf.d/supervisord.conf"]
