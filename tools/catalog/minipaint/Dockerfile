# Self-build miniPaint (для air-gapped прода, если community-образ недоступен).
# Сборка статики из исходников + раздача через nginx.
#
#   docker build -t akron/minipaint:local tools/catalog/minipaint
# затем в tool.yml заменить image на akron/minipaint:local.
FROM node:22-alpine AS build
WORKDIR /src
RUN apk add --no-cache git \
    && git clone --depth 1 https://github.com/viliusle/miniPaint.git . \
    && npm ci \
    && npm run build

FROM nginx:alpine
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
