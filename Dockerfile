FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
ENV GATEWAY_PORT=3400
ENV NEXT_PORT=3401
COPY --from=builder /app /app
EXPOSE 3400
CMD ["node", "scripts/online-server.mjs", "--no-tunnel"]
