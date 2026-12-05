FROM nginx:alpine

ENV BACKEND_URL=http://backend:8080
COPY nginx/default.conf /etc/nginx/templates/default.conf.template
COPY ./public /usr/share/nginx/html

EXPOSE 80
