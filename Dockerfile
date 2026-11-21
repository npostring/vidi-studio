# Stage 1: Build
# Use Node 24.22.1+ to address CVE-2026-111497 (Node2Shell / Brotli OOB write)
FROM node:24.22.1-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Serve with Nginx
# Use Nginx 1.30.7-alpine+ to address CVE-2026-123007 (nginx2root / HTTP/2 RCE)
FROM nginx:1.30.7-alpine
RUN apk update && apk upgrade --no-cache
COPY --from=builder /app/dist/ /usr/share/nginx/html/vidi-studio/
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Add script to replace port in nginx.conf from environment variable
EXPOSE 8080
CMD ["sh", "-c", "sed -i 's/8080/'\"${PORT:-8080}\"'/g' /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]
