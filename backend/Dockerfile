FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY migrations ./migrations

ENV PORT=5000
EXPOSE 5000
USER node

CMD ["node", "src/server.js"]
