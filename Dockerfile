FROM node:24-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY game-assesment/package.json game-assesment/package-lock.json ./game-assesment/
COPY server/package.json server/package-lock.json ./server/
RUN npm ci --include=dev
COPY . .
RUN npm run build && chown -R node:node /app
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "server/production.mjs"]
