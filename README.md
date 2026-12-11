# CLOUD OUTAGE RADAR — Frontend NOC Dashboard

> **Đề tài:** Cloud & SaaS Outage Intelligence Radar – Hệ thống Giám sát Hạ tầng Đám mây Toàn cầu và Cảnh báo Đứt gãy Chuỗi Dịch vụ số.  
> **Phân hệ:** Thành viên 4 — Frontend Website, Global Radar Dashboard, Dependency Map & Đóng gói Docker Nginx.

---

## 1. Giới thiệu dự án

**CLOUD OUTAGE RADAR** (*Global Cloud Infrastructure & SaaS Service Intelligence*) là phân hệ giao diện giám sát trung tâm theo phong cách **Network Operations Center (NOC)** phục vụ theo dõi tình trạng hoạt động của các nhà cung cấp hạ tầng đám mây (AWS, Microsoft Azure, Google Cloud, Cloudflare...) và các nền tảng SaaS trọng yếu (GitHub, GitLab, Discord...).

Hệ thống hỗ trợ trực quan hóa các vùng giám sát toàn cầu theo tọa độ địa lý, theo dõi thời gian phản hồi (Response Time), đối chiếu thông tin sự cố từ nhiều lớp nguồn dữ liệu và mô hình hóa sơ đồ phụ thuộc chuỗi dịch vụ số.

---

## 2. Vai trò của Frontend trong hệ thống

Trong nhóm 5 thành viên, phân hệ **Frontend** đảm nhiệm hoàn toàn tầng hiển thị và tương tác người dùng:

- Cung cấp **9 trang chức năng NOC** trực quan, hỗ trợ Dark Mode chuyên nghiệp và tương thích Desktop, Tablet, Mobile.
- Kết nối tập trung tới **Backend REST API** thông qua Axios, có xử lý timeout, hủy request trùng lặp, cập nhật định kỳ (mặc định 30s) và sẵn sàng mở rộng sang SSE/WebSocket.
- Phân tách trung thực 3 lớp dữ liệu sự cố: **Nguồn công khai (Public Status)**, **Kiểm tra chủ động (Active Probe)** và **Phân tích phụ thuộc (Dependency Analysis)** — tuyệt đối không tự suy diễn nguyên nhân hay khẳng định sự cố thật khi Backend không cung cấp.
- Hỗ trợ **chế độ DEMO** độc lập (đánh dấu rõ nhãn `DEMO`) để kiểm thử giao diện khi Backend chưa sẵn sàng, và tự động chuyển sang dữ liệu thật khi kết nối Backend API.
- Đóng gói gọn nhẹ bằng **Docker Multi-stage** kết hợp **Nginx Alpine** (không cần cài Node.js trên máy chủ chạy container cuối).

> **Lưu ý phạm vi:** Frontend không chứa logic thu thập dữ liệu (crawler/probe), không lưu trữ cơ sở dữ liệu, không lưu API Secret/Password và không trực tiếp gửi tin nhắn Telegram/ntfy thay cho Backend.

---

## 3. Công nghệ sử dụng

| Nhóm công nghệ | Thư viện / Công cụ | Mục đích sử dụng |
| :--- | :--- | :--- |
| Core UI | **ReactJS 18** + **JavaScript (ES6+)** | Xây dựng giao diện component hóa (thuần JS, không dùng TypeScript) |
| Build Tool | **Vite 5** | Khởi chạy môi trường phát triển nhanh & tối ưu gói bundle production |
| Styling | **Tailwind CSS 3** | Thiết kế giao diện NOC Dark Mode nhất quán, responsive đa thiết bị |
| Routing | **React Router DOM v6** | Điều hướng SPA mượt mà giữa 9 trang chức năng |
| HTTP Client | **Axios** | Giao tiếp tập trung với Backend API, quản lý timeout & lỗi kết nối |
| Icons | **Lucide React** | Bộ biểu tượng kỹ thuật rõ nét cho hệ thống giám sát hạ tầng |
| Charts | **Recharts** | Biểu đồ đường theo dõi biến thiên Response Time (ms) |
| World Map | **React Leaflet** & **Leaflet** | Bản đồ giám sát toàn cầu (tích hợp cả OpenStreetMap & lớp lục địa vector offline) |
| Dependency Graph | **React Flow (`@xyflow/react`)** | Sơ đồ kéo thả phân tích chuỗi phụ thuộc dịch vụ đám mây |
| Containerization | **Docker** & **Nginx Alpine** | Đóng gói Multi-stage và phục vụ ứng dụng SPA hiệu năng cao |

---

## 4. Cấu trúc thư mục

```text
cloud-outage-dashboard/
├── public/
│   ├── logo.svg                    # Biểu tượng hệ thống Cloud Outage Radar
│   └── images/
│       └── cloud-provider.svg      # Ảnh minh họa mặc định cho nhà cung cấp
├── src/
│   ├── assets/
│   │   └── providerIcons.jsx       # Huy hiệu nhận diện các nhà cung cấp Cloud/SaaS
│   ├── components/
│   │   ├── Sidebar.jsx             # Thanh điều hướng cố định bên trái + Mobile Drawer
│   │   ├── Header.jsx              # Thanh tiêu đề, trạng thái API, chu kỳ refresh & Refresh Now
│   │   ├── StatusCard.jsx          # Thẻ thống kê chỉ số NOC nhất quán
│   │   ├── StatusBadge.jsx         # Nhãn màu trạng thái dịch vụ & mức độ sự cố
│   │   ├── IncidentCard.jsx        # Thẻ tóm tắt thông tin sự cố
│   │   ├── ProviderCard.jsx        # Thẻ trạng thái từng nhà cung cấp Cloud/SaaS
│   │   ├── MonitoringMap.jsx       # Bản đồ thế giới React Leaflet + chú thích màu sắc
│   │   ├── ResponseTimeChart.jsx   # Biểu đồ độ trễ phản hồi Recharts
│   │   ├── Loading.jsx             # Trạng thái đang tải dữ liệu
│   │   ├── ErrorState.jsx          # Trạng thái lỗi kết nối kèm nút thử lại
│   │   └── EmptyState.jsx          # Trạng thái dữ liệu rỗng / không khớp bộ lọc
│   ├── data/
│   │   └── demoData.js             # Dữ liệu mẫu tách riêng cho chế độ DEMO (gắn cờ isDemo)
│   ├── hooks/
│   │   └── useMonitoring.js        # Context & Hook quản lý chu kỳ refresh, chống trùng request
│   ├── layouts/
│   │   └── DashboardLayout.jsx     # Khung bố cục chung của toàn hệ thống
│   ├── pages/
│   │   ├── Dashboard.jsx           # Trang 1: Tổng quan hệ thống (/)
│   │   ├── GlobalRadar.jsx         # Trang 2: Bản đồ giám sát toàn cầu (/radar)
│   │   ├── Services.jsx            # Trang 3: Danh mục dịch vụ Cloud/SaaS (/services)
│   │   ├── ProviderDetails.jsx     # Trang 4: Chi tiết nhà cung cấp (/providers/:id)
│   │   ├── OutageIntelligence.jsx  # Trang 5: Phân tích sự cố 3 lớp nguồn (/incidents)
│   │   ├── DependencyMap.jsx       # Trang 6: Sơ đồ phụ thuộc dịch vụ (/dependencies)
│   │   ├── IncidentHistory.jsx     # Trang 7: Lịch sử sự cố (/history)
│   │   ├── Alerts.jsx              # Trang 8: Quản lý lịch sử cảnh báo (/alerts)
│   │   └── Settings.jsx            # Trang 9: Thiết lập giao diện & kiểm tra API (/settings)
│   ├── services/
│   │   └── api.js                  # Cấu hình Axios tập trung & chuẩn hóa dữ liệu API
│   ├── utils/
│   │   ├── formatDate.js           # Định dạng ngày giờ và tính thời lượng sự cố
│   │   ├── statusHelper.js         # Quy chuẩn màu sắc trạng thái & mức độ nghiêm trọng
│   │   └── worldContinents.js      # Tọa độ đường viền lục địa vector hỗ trợ chế độ offline
│   ├── App.jsx                     # Cấu hình React Router cho 9 đường dẫn
│   ├── main.jsx                    # Điểm khởi tạo ứng dụng React
│   └── index.css                   # Khai báo Tailwind CSS & tùy chỉnh giao diện NOC
├── .env.example                    # File mẫu cấu hình biến môi trường
├── .dockerignore                   # Danh sách loại trừ khi build Docker Image
├── Dockerfile                      # Cấu hình Docker Multi-stage (Node build -> Nginx serve)
├── nginx.conf                      # Cấu hình Nginx hỗ trợ SPA fallback (try_files)
├── package.json                    # Danh sách thư viện và script chạy dự án
├── tailwind.config.js              # Cấu hình bảng màu NOC cho Tailwind CSS
├── vite.config.js                  # Cấu hình Vite và chia nhỏ gói vendor chunks
└── README.md                       # Tài liệu hướng dẫn sử dụng tiếng Việt
```

---

## 5. Cách cài đặt Node.js

Để phát triển trên máy cá nhân (Linux Ubuntu/Debian hoặc Windows), cần cài đặt **Node.js phiên bản LTS (>= 18.x, khuyến nghị 20.x hoặc 22.x)**:

### Trên Ubuntu / Debian Linux:
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v
npm -v
```

### Trên Windows:
- Tải bộ cài LTS chính thức tại https://nodejs.org và kiểm tra trong PowerShell/CMD:
```powershell
node -v
npm -v
```

---

## 6. Cách cài dependencies

Di chuyển vào thư mục gốc của dự án và cài đặt các gói thư viện từ `package.json`:

```bash
npm install
```

---

## 7. Cách chạy development

1. Sao chép file cấu hình môi trường mẫu (nếu chưa có file `.env`):
```bash
cp .env.example .env
```
*(Trên Windows PowerShell: `Copy-Item .env.example .env`)*

2. Khởi chạy máy chủ phát triển Vite:
```bash
npm run dev
```

3. Mở trình duyệt truy cập: `http://localhost:5173`

---

## 8. Cách cấu hình Backend API

Toàn bộ kết nối API được quản lý tập trung tại `src/services/api.js` thông qua biến môi trường trong file `.env`:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_DEMO_MODE=false
VITE_API_TIMEOUT=10000
VITE_DEFAULT_REFRESH_SECONDS=30
```

- `VITE_API_BASE_URL`: URL gốc của Backend API, bao gồm tiền tố phiên bản (ví dụ `http://localhost:8000/api/v1`).
- `VITE_API_URL`: Cấu hình tương thích cũ cho địa chỉ máy chủ Backend không có tiền tố phiên bản.
- `VITE_DEMO_MODE`: Đặt `false` để Frontend lấy dữ liệu thật hoàn toàn từ Backend API.
- `VITE_API_TIMEOUT`: Thời gian chờ tối đa cho mỗi request (mặc định `10000` ms = 10 giây).
- Ngoài ra, tại trang **Settings (`/settings`)**, người vận hành có thể nhấn nút **"Kiểm tra kết nối Backend thật ngay"** để đo độ trễ phản hồi trực tiếp tới `/api/dashboard/summary`.

---

## 9. Cách chạy DEMO

Khi Backend đang trong quá trình phát triển hoặc khi trình diễn độc lập phần giao diện:

1. Đặt trong file `.env`:
```env
VITE_DEMO_MODE=true
```
*(Hoặc bật công tắc **Chế độ dữ liệu DEMO** ngay trong trang `/settings` trên trình duyệt).*

2. Chạy `npm run dev`. Toàn bộ dữ liệu mô phỏng được nạp từ `src/data/demoData.js` và luôn hiển thị rõ nhãn **`DEMO`** để phân biệt với sự cố thực tế.

---

## 10. Cách build production

Biên dịch mã nguồn sang gói tĩnh tối ưu tại thư mục `dist/`:

```bash
npm run build
```

Kiểm tra thử bản build production ngay trên máy cục bộ:

```bash
npm run preview
```

---

## 11. Cách build Docker

Dự án sử dụng **Multi-stage Dockerfile** (Stage 1 dùng `node:20-alpine` để build `dist/`, Stage 2 dùng `nginx:1.27-alpine` gọn nhẹ để phục vụ web tĩnh, không cần Node.js trong container cuối).

### Build mặc định (chế độ DEMO bật sẵn để chạy độc lập ngay):
```bash
docker build -t herius/cloud-outage-dashboard:latest .
```

### Build kết nối trực tiếp tới Backend API thật:
```bash
docker build \
  --build-arg VITE_API_URL=http://localhost:8000 \
  --build-arg VITE_DEMO_MODE=false \
  -t herius/cloud-outage-dashboard:latest .
```

---

## 12. Cách chạy Docker

### Khởi chạy container ở chế độ nền (port `8080` máy host ánh xạ vào port `80` Nginx):
```bash
docker run -d --name cloud-dashboard -p 8080:80 herius/cloud-outage-dashboard:latest
```

Sau khi chạy lệnh trên, mở trình duyệt tại: **`http://localhost:8080`**

### Các lệnh quản trị container thường dùng trên Linux:
```bash
# Kiểm tra trạng thái và log của container
docker ps
docker logs -f cloud-dashboard

# Dừng container
docker stop cloud-dashboard

# Khởi động lại container
docker start cloud-dashboard

# Xóa container khi cần tạo lại
docker rm -f cloud-dashboard
```

---

## 13. Cách push Docker Hub

Để đẩy image lên Docker Hub phục vụ triển khai trên máy chủ Linux của nhóm:

```bash
# 1. Đăng nhập tài khoản Docker Hub
docker login

# 2. Gắn thêm tag phiên bản nếu cần (tùy chọn)
docker tag herius/cloud-outage-dashboard:latest herius/cloud-outage-dashboard:v1.0.0

# 3. Đẩy image lên Docker Hub
docker push herius/cloud-outage-dashboard:latest
docker push herius/cloud-outage-dashboard:v1.0.0
```

Trên máy chủ triển khai, các thành viên khác chỉ cần chạy:
```bash
docker pull herius/cloud-outage-dashboard:latest
docker run -d --name cloud-dashboard -p 8080:80 herius/cloud-outage-dashboard:latest
```

---

## 14. Danh sách API cần Backend cung cấp

Frontend đã chuẩn hóa tầng nhận dữ liệu tại `src/services/api.js` (hỗ trợ linh hoạt cả `camelCase` và `snake_case`, cũng như mảng trực tiếp `[...]` hoặc bọc trong `{ "data": [...] }`). Dưới đây là API Contract dự kiến để các thành viên phụ trách Backend tích hợp:

| STT | Phương thức & Endpoint | Trang sử dụng | Dữ liệu JSON dự kiến trả về |
| :-: | :--- | :--- | :--- |
| 1 | `GET /api/dashboard/summary` | Header, Sidebar, Dashboard, Settings | `{ totalProviders, totalServices, operationalServices, degradedServices, outageServices, activeIncidents, updatedAt }` |
| 2 | `GET /api/providers` | Dashboard, Global Radar, Provider Details | Danh sách nhà cung cấp: `[{ id, name, shortName, category, logoUrl, status, statusPageUrl, totalServices, operationalServices, issueServices, avgResponseTimeMs, lastChecked }]` |
| 3 | `GET /api/services` | Services, Provider Details | Danh sách dịch vụ: `[{ id, providerId, providerName, serviceName, region, status, responseTime, lastChecked, endpointType, description }]` |
| 4 | `GET /api/services/{id}` | Services (Modal chi tiết) | Chi tiết một dịch vụ theo `id` |
| 5 | `GET /api/monitoring/regions` | Dashboard, Global Radar | Danh sách điểm tọa độ giám sát: `[{ id, providerId, providerName, regionCode, regionName, lat, lng, status, responseTime, servicesCount, lastChecked }]` |
| 6 | `GET /api/incidents` | Dashboard, Outage Intelligence, Incident History, Provider Details | Danh sách sự cố: `[{ id, title, providerId, providerName, affectedServices, severity, status, startedAt, updatedAt, resolvedAt, duration, description, impactAnalysis, intelligenceSources: { publicStatus, activeProbe, dependencyAnalysis } }]` |
| 7 | `GET /api/incidents/{id}` | Outage Intelligence | Chi tiết phân tích một sự cố theo `id` |
| 8 | `GET /api/dependencies` | Dependency Map | Đồ thị phụ thuộc React Flow: `{ updatedAt, nodes: [{ id, position, data: { label, category, provider, status, incidentRelated, incidentId, metrics, notes } }], edges: [{ id, source, target, label, impacted }] }` |
| 9 | `GET /alerts` | Alert Management | Lịch sử cảnh báo: `[{ id, title, providerId, providerName, severity, message, channel, createdAt, deliveryStatus, acknowledgementStatus }]` |
| 10 | `GET /metrics/response-time` | Dashboard, Provider Details (`?provider_id=...`) | Chuỗi thời gian độ trễ: `[{ timestamp, timeLabel, aws, azure, gcp, cloudflare, github }]` hoặc `[{ timestamp, timeLabel, responseTime }]` |
| 11 | `GET /workers` | Worker & Probe Nodes (`/workers`) | Danh sách Worker & thông số phần cứng Linux: `[{ id, name, role, status, location, ip, lastHeartbeat, uptime, jobsCompleted, jobsFailed, hardware: { hostname, os, kernel, arch, cpuModel, cpuCores, cpuPercent, loadAvg, ramUsedGb, ramTotalGb, ramPercent, diskUsedGb, diskTotalGb, diskPercent, netRxKbps, netTxKbps } }]` |
| 12 | `GET /workers/{id}` | Worker & Probe Nodes (Modal phần cứng) | Chi tiết một Worker kèm `metricsHistory`, `assignedServices`, `recentLogs` |
| 13 | `POST /workers/{id}/trigger` | Worker & Probe Nodes | Yêu cầu Worker thực hiện quét tức thời |
| 14 | `POST /workers/{id}/pause` & `resume` | Worker & Probe Nodes | Tạm dừng hoặc tiếp tục chu kỳ quét của Worker |
