FROM node:24-slim
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build && mkdir -p /app/data

ENV HOST=0.0.0.0
ENV PORT=3001
ENV DATABASE_PATH=/app/data/eduai.sqlite
ENV COOKIE_SECURE=true

EXPOSE 3001
CMD ["node", "server/index.mjs"]
