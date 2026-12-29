FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src ./src

RUN mkdir -p /data

ENV NODE_ENV=production
ENV PORT=3100

EXPOSE 3100

CMD ["node", "--no-warnings=ExperimentalWarning", "src/server.mjs"]
