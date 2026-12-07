FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3400
ENV NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_youtube_online_builtin
RUN npm run build

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=production
ENV GATEWAY_PORT=3400
ENV NEXT_PORT=3401
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/public ./public
COPY --from=builder /app/scripts/online-server.mjs ./scripts/online-server.mjs
COPY --from=builder /app/.next/standalone ./.next/standalone
COPY --from=builder /app/.next/static ./.next/static
EXPOSE 3400
CMD ["node", "scripts/online-server.mjs", "--no-tunnel"]
