# Stage 1: Build
FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:stable-alpine
COPY --from=builder /app/dist/ /usr/share/nginx/html/vidi-studio/
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Add script to replace port in nginx.conf from environment variable
EXPOSE 8080
CMD ["sh", "-c", "sed -i 's/8080/'\"${PORT:-8080}\"'/g' /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
