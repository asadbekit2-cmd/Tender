FROM node:22-alpine

WORKDIR /app

COPY package.json server.mjs db.mjs ./
COPY public ./public

RUN mkdir -p /data

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV DB_PATH=/data/tender.db

VOLUME ["/data"]
EXPOSE 3000

CMD ["node", "server.mjs"]
