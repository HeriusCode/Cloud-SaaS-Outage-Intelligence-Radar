# ==============================================================================
# Stage 1: Build ứng dụng React + Vite bằng Node.js
# ==============================================================================
FROM node:20-alpine AS builder

WORKDIR /app

# Cho phép truyền cấu hình môi trường lúc build Docker Image
# Mặc định dùng đường dẫn tương đối "/" để gọi "/api/*" qua cùng domain Nginx / Reverse Proxy / Ngrok
ARG VITE_API_BASE_URL=""
ARG VITE_API_URL=/
ARG VITE_API_TIMEOUT=15000
ARG VITE_DEFAULT_REFRESH_SECONDS=10

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_API_TIMEOUT=${VITE_API_TIMEOUT}
ENV VITE_DEFAULT_REFRESH_SECONDS=${VITE_DEFAULT_REFRESH_SECONDS}

# Sao chép package.json trước để tận dụng Docker Layer Cache và cài đúng binary cho Alpine Linux
COPY package.json ./
RUN npm install --no-audit --no-fund

# Sao chép toàn bộ mã nguồn Frontend và tiến hành build ra thư mục dist/
COPY . .
RUN npm run build

# ==============================================================================
# Stage 2: Đóng gói và phục vụ file tĩnh bằng Nginx (không chứa Node.js)
# ==============================================================================
FROM nginx:1.27-alpine AS production

# Xóa cấu hình mặc định và nạp cấu hình hỗ trợ React Router
RUN rm -rf /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Sao chép kết quả build từ Stage 1 sang thư mục phục vụ web của Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
