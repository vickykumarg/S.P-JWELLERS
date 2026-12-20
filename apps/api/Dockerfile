FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV DATABASE_URL=mongodb://127.0.0.1:27017/jewellery
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/billing-engine/package.json packages/billing-engine/package.json
RUN npm ci
COPY . .
RUN npm run db:generate && npm run build --workspace @jewellery/billing-engine && npm run build --workspace @jewellery/api

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/packages/billing-engine/package.json ./packages/billing-engine/package.json
COPY --from=build /app/packages/billing-engine/dist ./packages/billing-engine/dist
EXPOSE 4000
CMD ["node", "apps/api/dist/main.js"]
