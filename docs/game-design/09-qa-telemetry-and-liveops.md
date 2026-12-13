# 09 — Đảm Bảo Chất Lượng (QA), Telemetry, Cân Bằng, LiveOps & CI/CD

> **File nguồn tham chiếu chính:** [`server/src/smokeTest.ts`](../../server/src/smokeTest.ts) (`1,305` dòng), [`client/src/components/AdminPanel.tsx`](../../client/src/components/AdminPanel.tsx) (`527` dòng), [`package.json`](../../package.json).

---

## 1. Kim Tự Tháp Kiểm Thử (4-Tier QA Matrix)

| Tầng Test | Phạm Vi & Công Cụ | Kịch Bản & Điều Kiện Pass |
| :--- | :--- | :--- |
| **1. Unit Tests (`shared/*`)** | `tsx` / `vitest` kiểm thử toàn bộ hàm thuần | • Kiểm tra đường cong EXP (`Lv 1..9999`) không NaN/âm.<br>• Tỉ lệ RNG (`F..SSS`) & Tung 80 xu luôn >= 6 điểm sàn.<br>• Công thức sát thương, giảm trừ giáp, `SKILL_MP_SURVIVAL_MULT = 1.85`, `SKILL_CD_SURVIVAL_MULT = 2.15`.<br>• Chu kỳ Stardew: `06:00 → 02:00`, `28` ngày, 4 mùa, roll thời tiết & năm mới.<br>• Kinh tế: Thuế `15%`, phí ký gửi `5%`, markup `1.45x`, quy đổi `1K / 100K`. |
| **2. Integration / API Smoke Test** | [`server/src/smokeTest.ts`](../../server/src/smokeTest.ts) (`npm run test:smoke`) | • Khởi động server thật trên cổng ngẫu nhiên + SQLite tạm.<br>• Test Register/Login/Create Char/Save/WorldBoss/Market/Guild/Cities/Tombstones/Parties/PvP.<br>• Bổ sung test **Race Condition (`2` request mua cùng `1` món Chợ cùng ms)** phải chỉ có `1` người mua thành công (`409` / `400` cho người còn lại). |
| **3. Browser E2E & Visual Regression** | Playwright (Headless Chromium) trên 3 độ phân giải: Desktop `1920×1080`, Laptop `1366×768`, Mobile Touch `390×844` | • Tạo nhân vật 4 bước → Vào Hub 3D → Di chuyển `WASD` → Chuyển map → Tắt/bật `✨ Cao / ⚡ Mượt` & `3D/2D`.<br>• Chụp ảnh so sánh HUD không bị tràn chữ, không che mất La Bàn Minimap ở `390×844`.<br>• **WebGL Leak Test:** Chuyển đổi liên tục **50 lần** giữa `hub` ↔ `open_world` ↔ `dungeon`; kiểm tra `renderer.info.memory.geometries` & `textures` không tăng tuyến tính (`delta < 5%` sau ổn định). |
| **4. Load & Stress Testing (WS/API)** | Script Node giả lập **`100–500` WebSocket clients đồng thời** + Burst API `PUT /state` | • Server giữ ổn định `event loop lag < 40ms`, RAM Node `< 512 MB` (phù hợp gói Railway/VPS cơ bản), không mất kết nối PvP room hàng loạt. |

---

## 2. Hệ Thống Telemetry & KPI Cân Bằng Game

### 2.1. Chỉ Số Cần Thu Thập (Privacy-Safe, Không Thu Thập Dữ Liệu Nhạy Cảm)
| Chỉ Số (KPI) | Cách Đo Đạc | Ngưỡng Cảnh Báo Cần Cân Bằng Lại |
| :--- | :--- | :--- |
| **Tỉ Lệ Rời Bỏ Tân Thủ (FTUE Drop-off)** | % Tài khoản tạo nhân vật xong nhưng không đạt `Lv.3` hoặc không xong Q Tân Thủ 2 | Nếu `> 35%` bỏ cuộc trong 10 phút đầu → giảm nhẹ quái vòng sát khu an toàn hoặc tăng rõ chỉ dẫn `F` / `Tab`. |
| **Permadeath Heatmap** | Ghi nhận `(zone, x, y, level, cause)` mỗi lần tạo Bia Mộ | Nếu 1 khu vực `Lv.1–5` có tỉ lệ chết đột biến do kẹt địa hình/quái range quá xa → điều chỉnh bán kính aggro hoặc đường mòn. |
| **Lạm Phát Tiền Tệ (Faucet vs Sink)** | Tổng `LT sinh ra / ngày` vs Tổng `LT tiêu qua Thuế/Rèn/Sửa/Teleport` | Nếu Faucet / Sink `> 1.35` liên tục 7 ngày → tăng nhẹ sink phí dịch chuyển/rèn cao cấp hoặc siết drop. |
| **Thời Gian Cày Cấp (Pacing Curve)** | Trung vị thời gian đạt `Lv.10`, `Lv.50`, `Lv.200`, `Lv.1000` | Đảm bảo không bị wall quá 3 ngày không lên nổi 1 cấp ở `Lv.10–50`. |
| **WebGL Performance & Crash Rate** | Sample `FPS p50/p95` và sự kiện `webglcontextlost` của client | Nếu `p50 FPS < 30` trên mobile → mặc định bật `⚡ Mượt` + giảm `pixelRatio` cap xuống `1.25`. |

---

## 3. Công Cụ Admin (`AdminPanel.tsx` — `[F9]`) & Quy Trình LiveOps

- **Quyền Hạn Bảo Vệ Nghiêm Ngặt:** Chỉ tài khoản có `authUser.role === 'admin'` ở server mới mở được (`server` xác thực trực tiếp trên từng endpoint admin).
- **Bộ Tính Năng Vận Hành (`AdminPanel.tsx`):**
  1. Bật/Tắt **Admin God Mode** (bất tử, bỏ qua cooldown) & **Bypass Proximity Gates** để kiểm tra nhanh bất kỳ tính năng nào không cần chạy bộ tới NPC.
  2. Chỉnh tức thì Level (`1–9999`), Linh Thạch, Điểm Tự Do, Kỹ Năng, Tộc Hệ, Hệ Thống & full mở khóa Bản Đồ / Giấy Thông Hành.
  3. **Admin Full Restore** & **Admin Revive** (cứu nhân vật test bị permadeath).
  4. Spawn trực tiếp trang bị Mythic, vật phẩm bất kỳ, Dịch chuyển tọa độ `(zone, x, y)`, kích hoạt **World Boss** hoặc **World Relic Event** cho cả server kiểm thử.

---

## 4. Pipeline CI/CD & Quản Lý Release Lên Railway

Mọi lần hoàn thiện tính năng phải vượt qua **4 cổng kiểm tra tuần tự** trước khi `git push origin main`:

```powershell
# Cổng 1: Server TypeScript Strict Check
npx tsc --noEmit -p tsconfig.server.json; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Cổng 2: Client TypeScript Strict Check
npx tsc --noEmit -p tsconfig.client.json; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Cổng 3: Production Vite Bundle
npm run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Cổng 4: Automated Full-Stack Smoke Test
npm run test:smoke; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

### Quy Trình Triển Khai & Backup / Rollback (SOP)
1. **Triển khai tự động:** Push lên `origin/main` → Railway tự chạy `npm run build` & `npm start`, phục vụ `dist/` + API `/api/*` + WebSocket `/ws` trên cùng domain (`van-gioi-game-production.up.railway.app`).
2. **Xác minh sau Push:** Gọi `GET /api/health` xác nhận HTTP `200` `{ ok: true }`.
3. **Database Schema Migration An Toàn:** Mọi cột mới (ví dụ `version` trên `characters` ở M5) dùng `PRAGMA table_info` kiểm tra tồn tại trước khi `ALTER TABLE ... ADD COLUMN` để không bao giờ làm hỏng DB production đang chạy.
4. **Rollback:** Nếu phát hiện lỗi nghiêm trọng sau deploy → `git revert <commit>` đẩy lại ngay hoặc chọn Redeploy bản trước trên Railway Dashboard + khôi phục snapshot SQLite gần nhất.
