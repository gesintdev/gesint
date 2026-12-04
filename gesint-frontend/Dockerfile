# Build de producao — contexto: gesint-frontend/
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
# Cap heap: TypeScript/Next com muitos workers estoura RAM no build paralelo.
# O next build dispara outro tsc com o compilador ainda residente. Os dois
# herdam este heap e o container morre no meio do typecheck (exit 255), sem
# imprimir erro de tipo. O tsc roda uma vez, sozinho; o build não repete.
ENV NODE_OPTIONS="--max-old-space-size=1536"
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_DISABLE_TYPECHECK=1

RUN npx tsc --noEmit --pretty false && npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -S gesint && adduser -S gesint -G gesint \
    && apk add --no-cache curl

COPY --from=builder /app/public ./public
COPY --from=builder --chown=gesint:gesint /app/.next/standalone ./
COPY --from=builder --chown=gesint:gesint /app/.next/static ./.next/static

USER gesint
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000 || exit 1

CMD ["node", "server.js"]
