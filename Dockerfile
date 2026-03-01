FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY server.js /app/server.js
COPY public /app/public
COPY python /app/python
COPY tests /app/tests
COPY README.md /app/README.md
COPY package.json /app/package.json

RUN mkdir -p /app/data/uploads \
  && chown -R node:node /app

ENV NODE_ENV=production
ENV PORT=3000
ENV PYTHON_BIN=python3
ENV DATA_ROOT=/app/data

USER node

EXPOSE 3000

CMD ["node", "server.js"]
