FROM nginx:alpine

# our own nginx config instead of the default one
COPY nginx.conf /etc/nginx/conf.d/default.conf

# only the website files (no Dockerfile / scripts in the web root)
COPY index.html /usr/share/nginx/html/
COPY css/ /usr/share/nginx/html/css/
COPY js/ /usr/share/nginx/html/js/
COPY assets/ /usr/share/nginx/html/assets/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
