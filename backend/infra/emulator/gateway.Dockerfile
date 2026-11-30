# The public edge of the simulated deploy: the gateway of the local smoke stack (backend/infra/local/smoke-gateway.conf)
# baked into an image, so the stack needs no bind mount and runs the same on a remote engine. Build it with
# backend/infra/local as the context.
FROM nginx:1.31.8-alpine@sha256:fed7e14be83cbd2661a75cdc5b872d936cf155d46c327084d30b8df19ae88d72
COPY smoke-gateway.conf /etc/nginx/nginx.conf
