FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json /app/
RUN npm ci

FROM deps AS development
WORKDIR /app
COPY . /app
EXPOSE 5173
CMD ["npm", "run", "dev"]

FROM deps AS build
WORKDIR /app
COPY . /app
RUN npm run build

FROM nginx:1.27-alpine AS production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://localhost/ || exit 1
