# Hướng Dẫn Đưa **Vạn Giới Hệ Thống** Lên Online & Chơi Trên Điện Thoại

Game hỗ trợ kiến trúc **1 cổng duy nhất (Single-Port Production)**: Express phục vụ cả Frontend (`dist/`), REST API (`/api/*`), WebSocket realtime (`/ws`) và SQLite (`node:sqlite` tại `DB_PATH`).

---

## Cách 1: Chơi ngay trên Điện Thoại qua Wi-Fi (0đ, 10 giây)
Dành cho bạn và bạn bè ngồi cùng mạng Wi-Fi (hoặc mở trong mạng nội bộ):

1. Chạy `npm run dev` (hoặc build rồi chạy production `npm run build` -> `npm start`).
2. Xem terminal sẽ tự in ra địa chỉ LAN, ví dụ:
   - `[LAN] Mở trên điện thoại cùng Wi-Fi: http://192.168.1.15:3001` (nếu dùng `npm start`)
   - Hoặc `http://192.168.1.15:5173` (nếu dùng `npm run dev`)
3. Mở Chrome (Android) hoặc Safari (iOS) trên điện thoại nhập địa chỉ đó, xoay ngang màn hình và bấm **Thêm vào màn hình chính** để chơi toàn màn hình như App.

---

## Cách 2: Lấy Link Online Công Khai Tức Thì Bằng Cloudflare Tunnel (0đ, có HTTPS/WSS)
Khi muốn gửi link cho bạn bè từ xa qua 4G/5G mà không cần cấu hình router:

1. Build bản production chạy trên 1 cổng:
   ```powershell
   npm run build
   npm start
   ```
2. Mở thêm một cửa sổ PowerShell mới và chạy:
   ```powershell
   npx cloudflared tunnel --url http://localhost:3001
   ```
3. Cloudflare sẽ cấp ngay link `https://xxxx.trycloudflare.com` hỗ trợ đầy đủ **HTTPS + WebSocket (WSS)**. Bạn gửi link đó cho bất kỳ ai dùng PC hoặc điện thoại chơi chung ngay lập tức (dữ liệu lưu trực tiếp trên SQLite máy bạn).

---

## Cách 3: Deploy Cloud 24/7 (GitHub + Render / Fly.io Singapore / Railway)
Project đã có sẵn đầy đủ file cấu hình chuẩn `Node 24 + SQLite + WebSocket`:
- `Dockerfile` (dùng `node:24-slim` có sẵn `node:sqlite`, lưu DB tại `/data/vangioi.db`)
- `render.yaml` (cho Render)
- `fly.toml` (cho Fly.io cụm `sin` Singapore gần Việt Nam)
- `railway.json` (cho Railway)

### Deploy nhanh lên **Fly.io (khuyên dùng cho Việt Nam — ping thấp, có Persistent Volume cho SQLite)**:
1. Cài Fly CLI: `iwr https://fly.io/install.ps1 -useb | iex`
2. Đăng nhập & khởi chạy:
   ```powershell
   fly auth login
   fly launch --copy-config --no-deploy
   fly volumes create vangioi_data --region sin --size 1
   fly deploy
   ```
3. Mở URL `https://<app-name>.fly.dev` trên PC hoặc điện thoại để chơi online 24/7!

### Deploy lên **Render / Railway**:
1. Đưa mã nguồn lên GitHub (`.gitignore` đã tự loại `node_modules`, `dist`, `server/data`).
2. Trên Render chọn **New -> Blueprint** (tự đọc `render.yaml`) hoặc trên Railway chọn **Deploy from GitHub Repo** (tự đọc `railway.json` & `Dockerfile`).
3. Để không mất save khi container restart trên Render/Railway, gắn thêm **Persistent Disk / Volume** vào đường dẫn `/data` (biến môi trường `DB_PATH=/data/vangioi.db` đã cấu hình sẵn).
