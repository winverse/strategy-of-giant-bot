# The API. Build from the repository root:
#   docker build -f apps/server/Dockerfile -t stratitan-server .
FROM oven/bun:1.4.5-slim AS build
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --filter server
COPY apps/server apps/server
RUN bun run --filter server build

# Brings the tables up to date, then stops: docker build --target migrate
FROM build AS migrate
WORKDIR /app/apps/server
USER bun
CMD ["bunx", "prisma", "db", "update", "--no-advance-ref", "--no-interactive"]

FROM oven/bun:1.4.5-slim AS packages
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN bun install --frozen-lockfile --production --filter server

FROM oven/bun:1.4.5-slim
WORKDIR /app/apps/server
# The daily jobs and the price cache go by the Korean day
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5002 TZ=Asia/Seoul
COPY --from=packages /app /app
COPY --from=build /app/apps/server/dist dist
RUN mkdir logs && chown bun:bun logs
USER bun
EXPOSE 5002
# Up as soon as it takes a connection; the first prices take about 25 s more
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["bun", "-e", "(await Bun.connect({ hostname: '127.0.0.1', port: Number(process.env.PORT), socket: { data() {} } })).end()"]
CMD ["bun", "dist/main.js"]
