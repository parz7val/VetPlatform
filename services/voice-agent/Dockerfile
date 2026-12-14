FROM node:24-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci

COPY tsconfig*.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production
WORKDIR /app

RUN groupadd --system voiceagent && useradd --system --gid voiceagent --home-dir /app voiceagent

COPY --from=build --chown=voiceagent:voiceagent /app/package.json /app/package-lock.json ./
COPY --from=build --chown=voiceagent:voiceagent /app/node_modules ./node_modules
COPY --from=build --chown=voiceagent:voiceagent /app/dist ./dist

USER voiceagent
EXPOSE 8081

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.VOICE_HEALTH_PORT||8081)+'/').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"

STOPSIGNAL SIGTERM
CMD ["npm", "start"]
