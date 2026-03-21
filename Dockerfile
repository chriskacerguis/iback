FROM node:22-alpine AS build

RUN apk update && apk upgrade --no-cache

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --include=dev

COPY tailwind.config.js ./
COPY src/public/css/input.css ./src/public/css/input.css
COPY src/views/ ./src/views/
RUN npx tailwindcss -i ./src/public/css/input.css -o ./src/public/css/output.css --minify

FROM node:22-alpine

RUN apk update && apk upgrade --no-cache

RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

RUN apk del python3 make g++

COPY src/ ./src/
COPY --from=build /app/src/public/css/output.css ./src/public/css/output.css

RUN mkdir -p /data

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/data/iback.db

EXPOSE 3000

VOLUME ["/data"]

CMD ["node", "src/index.js"]
