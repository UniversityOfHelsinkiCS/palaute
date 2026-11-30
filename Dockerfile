FROM node:24-alpine AS base

ENV TZ="Europe/Helsinki"

WORKDIR /opt/app-root/src

# Build time env variables
ARG EXPOSE_PORT=8000

ARG NODE_CONFIG_ENV
ENV NODE_CONFIG_ENV=$NODE_CONFIG_ENV

ARG GIT_SHA
ENV REACT_APP_GIT_SHA=$GIT_SHA

ARG VERSION
ENV VERSION=$VERSION
ENV VITE_VERSION=$VERSION

ARG BASE_PATH
ENV BASE_PATH=$BASE_PATH

ARG E2E
ENV REACT_APP_E2E=$E2E

ARG STAGING
ENV REACT_APP_STAGING=$STAGING

COPY ./.npmrc .
COPY package* ./

FROM base AS build

RUN npm ci --ignore-scripts
COPY . .
# The build copies the manual videos to build/client
RUN npm run build

FROM base

RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
# Only what the server needs, as public/manual is large and build/client has its own copy
COPY config ./config
COPY src ./src
COPY public/locales ./public/locales
COPY --from=build /opt/app-root/src/build ./build

EXPOSE $EXPOSE_PORT

CMD ["npm", "run", "start:prod"]
