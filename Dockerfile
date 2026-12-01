FROM node:22-alpine

WORKDIR /app

COPY scripts/serve-mission-control.mjs ./scripts/serve-mission-control.mjs
COPY mission-control ./mission-control

ENV HOST=0.0.0.0
ENV PORT=8080

EXPOSE 8080

CMD ["node", "scripts/serve-mission-control.mjs"]
