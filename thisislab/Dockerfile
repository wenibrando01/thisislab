FROM node:20-alpine

WORKDIR /app

COPY package.json .
RUN npm install --production

COPY server.js .

EXPOSE 3000

# Run as non-root user for basic container hygiene
RUN addgroup -S labgroup && adduser -S labuser -G labgroup
USER labuser

CMD ["node", "server.js"]
