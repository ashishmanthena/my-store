# The Node API, packed with everything it needs to run.
# Node runs the .ts files directly, so there is no build step.
FROM node:24-slim
WORKDIR /app

# Install only the packages the server needs (no type definitions).
COPY package*.json ./
RUN npm ci --omit=dev

# Then the code and the catalogue. .dockerignore keeps .env and node_modules out.
COPY . .

EXPOSE 8001
CMD ["node", "src/server.ts"]

# The key is passed in when the container runs, never copied into the image:
#   docker build -t store-api .
#   docker run -p 8001:8001 --env-file .env store-api
