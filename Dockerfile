FROM node:24-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

RUN mkdir -p /data
VOLUME ["/data"]

ENV NODE_ENV=production
ENV PORT=3001
ENV DB_PATH=/data/vangioi.db

EXPOSE 3001

CMD ["./node_modules/.bin/tsx", "server/src/index.ts"]
