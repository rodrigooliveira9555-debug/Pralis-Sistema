# API do CICLUZ (Fastify + better-auth + Drizzle) + as telas novas em React (Vite gerado estático,
# servido pela própria API em /novo/). Mesma imagem para o passo de migration e para a API; o
# docker-compose.coolify.yml escolhe o comando.

# 1) Gera as telas novas (precisa das dependências de desenvolvimento do Vite).
FROM node:24-alpine AS app
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json shared/
COPY db/package.json db/
COPY api/package.json api/
COPY telas/package.json telas/
COPY tests/package.json tests/
RUN npm ci --no-audit --no-fund
COPY shared shared
COPY telas telas
# Telas novas em React (/novo/): o build confere os tipos antes de gerar.
RUN npm run build --workspace @cicluz/telas

# 2) Imagem final: só dependências de produção da API.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json shared/
COPY db/package.json db/
COPY api/package.json api/
COPY telas/package.json telas/
COPY tests/package.json tests/
RUN npm ci --omit=dev --no-audit --no-fund --ignore-scripts && npm cache clean --force

COPY shared shared
COPY db db
COPY api api
COPY --from=app /app/telas/dist telas/dist

USER node
EXPOSE 4200
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4200/health || exit 1

CMD ["npm", "run", "start", "--workspace", "@cicluz/api"]
