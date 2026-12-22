# The Node major version, kept in step with /.nvmrc and the CI workflows.
FROM node:26-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build

FROM caddy:2
COPY --from=build /app/dist /srv
