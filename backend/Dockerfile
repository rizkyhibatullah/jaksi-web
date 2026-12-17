FROM node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app/backend

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-venv libgomp1 \
  && rm -rf /var/lib/apt/lists/* \
  && python3 -m venv /opt/kebakaran-venv

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY kebakaran-model/requirements.txt /tmp/kebakaran-requirements.txt
RUN /opt/kebakaran-venv/bin/pip install --no-cache-dir -r /tmp/kebakaran-requirements.txt

COPY backend/src ./src
COPY backend/scripts ./scripts
COPY backend/package.json ./
COPY kebakaran-model /app/kebakaran-model

ENV KEBAKARAN_MODEL_DIR=/app/kebakaran-model
ENV KEBAKARAN_PYTHON=/opt/kebakaran-venv/bin/python

EXPOSE 3000

CMD ["node", "src/server.js"]
