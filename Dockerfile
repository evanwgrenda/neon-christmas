FROM node:22-alpine

WORKDIR /app

COPY scripts/serve-mission-control.mjs ./scripts/serve-mission-control.mjs
COPY scripts/admin-api.mjs ./scripts/admin-api.mjs
COPY registry/cost-controls.json ./registry/cost-controls.json
COPY mission-control ./mission-control

ENV HOST=0.0.0.0
ENV PORT=8080
ENV GCP_PROJECT=neon-christmas-2026

EXPOSE 8080

CMD ["node", "scripts/serve-mission-control.mjs"]
