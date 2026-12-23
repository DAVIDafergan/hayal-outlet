FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx vite build && npm prune --omit=dev
ENV NODE_ENV=production DATA_DIR=/data
CMD ["node","--disable-warning=ExperimentalWarning","server/index.js"]
