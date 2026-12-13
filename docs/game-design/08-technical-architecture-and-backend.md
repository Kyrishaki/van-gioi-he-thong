# 08 — Kiến Trúc Kỹ Thuật, Kế Hoạch Tách Monolith, Backend Bảo Mật & Lưu Trữ Dữ Liệu Lớn

> **File nguồn tham chiếu chính:** [`server/src/index.ts`](../../server/src/index.ts), [`server/src/db.ts`](../../server/src/db.ts), [`server/src/ws/hub.ts`](../../server/src/ws/hub.ts), [`server/src/ws/pvpRoom.ts`](../../server/src/ws/pvpRoom.ts), [`client/src/engine/GameEngine.ts`](../../client/src/engine/GameEngine.ts), [`client/src/store/useGameStore.ts`](../../client/src/store/useGameStore.ts), [`vite.config.ts`](../../vite.config.ts).

---

## 1. Kiến Trúc Tổng Thể & Bản Đồ Tách Monolith (Milestone M0)

### 1.1. Tách Nhỏ Frontend Engine & Store (Giảm File > 4,000 Dòng Xuống < 500 Dòng/Module)

| File Monolith Hiện Tại | Kích Thước | Đề Xuất Tách Thành Các Module Chuyên Biệt |
| :--- | :---: | :--- |
| `client/src/engine/GameEngine.ts` | **`4,918` dòng** | 1. `InputController.ts` (Keyboard `Q/E/R/T/Z/Tab/WASD`, Mouse, Touch Aim, Input Buffer)<br>2. `CombatSystem.ts` (Hitbox, Damage pipeline, Hitstop, CC, Skill execution)<br>3. `MonsterAISystem.ts` (Spawn, Patrol/Chase/Telegraph/Attack/Leash, Caravan ambush)<br>4. `SurvivalAndTimeLoop.ts` (Đồng hồ Stardew `7s=10p`, Đói/Khát/Ailments, AFK Sleep tick)<br>5. `ZoneController.ts` (Chuyển zone, Dungeon waves, Endless Rift, Portal)<br>6. `InteractionController.ts` (`F` interact, Appraisal `Tab`, Resource nodes, Fishing proximity)<br>7. `WorldSyncBridge.ts` (Gửi/nhận WS presence, World Boss, Relic Event, Tombstones)<br>8. `GameEngine.ts` (~350 dòng điều phối `requestAnimationFrame` loop) |
| `client/src/store/useGameStore.ts` | **`4,174` dòng** | Tách bằng Zustand Slices Pattern:<br>`authSlice.ts` · `characterSlice.ts` · `combatProgressionSlice.ts` · `inventoryCraftSlice.ts` · `farmFishingSlice.ts` · `worldTimeSlice.ts` · `socialMarketSlice.ts` · `adminUiSlice.ts` |
| `client/src/engine/three/AlbionModels.ts` | **`2,532` dòng** | `CharacterRigBuilder.ts` · `MonsterRigBuilder.ts` · `ArchitectureBuilder.ts` · `NaturePropBuilder.ts` · `ZoneSceneAssembler.ts` |
| `server/src/routes/social.ts` | **`1,050` dòng** | `guilds.ts` · `cities.ts` · `tombstones.ts` · `parties.ts` |

### 1.2. Tối Ưu Vite Code-Splitting (`vite.config.ts`)
Hiện tại build output sinh chunk `index-*.js` nặng **`~1.79 MB`** (cảnh báo `> 500 kB`). Ở **M0**, cấu hình `build.rollupOptions.output.manualChunks`:
- `vendor-react`: `react`, `react-dom`, `zustand`
- `vendor-three`: `three` và các module `three/examples/jsm/postprocessing/*`
- `vendor-ui`: `lucide-react`
- `game-data-expanded`: `racesExpanded`, `originsExpanded`, `backgroundsExpanded`, `talentsExpanded`, `systemsExpanded`, `monsters` (lazy load phần mở rộng sau màn Auth nếu không cần ngay lập tức).

---

## 2. Giao Thức REST API & WebSocket Thời Gian Thực

### 2.1. Danh Mục REST API (`server/src/routes/*`)
| Nhóm Route | Endpoints Hiện Có | Vai Trò & Bảo Mật Yêu Cầu |
| :--- | :--- | :--- |
| **Auth** (`/api/auth`) | `POST /register`, `POST /login`, `POST /logout`, `GET /me` | Hash mật khẩu bằng `scryptSync` + 16-byte random salt + `timingSafeEqual`; token session lưu bảng `sessions`. |
| **Characters** (`/api/characters`) | `GET /`, `GET /check-name`, `POST /`, `GET /:id`, `DELETE /:id`, `PUT /:id/state`, `POST /:id/admin-revive` | Sở hữu nhân vật kiểm tra theo `user_id`; `admin-revive` chặn chặt `role === 'admin'`. |
| **Market & Mail** (`/api/market`) | `GET /npc`, `/black-market`, `/listings`, `POST /listings`, `/listings/:id/buy`, `/cancel`, `GET /mailbox/:charId`, `POST /mailbox/:charId/claim` | Giao dịch Chợ Đấu Giá trừ/cộng tiền và chuyển vật phẩm nguyên tử (atomic). |
| **Social** (`/api/social`) | `/guilds*`, `/cities*`, `/tombstones*`, `/parties*` | Tạo/nâng cấp Thành Trì, Chợ thành riêng, công thành, cướp/thắp hương Bia Mộ, lập Tổ Đội. |
| **World & PvP** | `/api/world-events/*`, `/api/world-boss/*`, `/api/leaderboard`, `/api/pvp/*`, `/api/health` | Sự kiện Dị Bảo theo ngày, HP World Boss dùng chung toàn server, Shadow PvP & BXH. |

### 2.2. Giao Thức WebSocket (`/ws` — `server/src/ws/hub.ts` & `pvpRoom.ts`)
- **Presence Broadcast (`150ms` interval):** Gửi danh sách `OnlinePlayerPresence` (`charId, name, level, systemId, powerScore, zone, x, y, cloakColor, inPvp, unlockedProfessions`).
- **Real-time Events:** Chat toàn server (`hub:chat`), thông báo Chợ/Hộp thư (`market:update`, `mail:notify`), World Relic & World Boss sync, và phòng 1v1 **`PvpRoomManager`** đồng bộ vị trí/skill/HP tức thì.
- **Lộ trình tối ưu M5:**
  1. Chỉ broadcast `hub:players` cho người chơi **trong cùng `zone` & bán kính AOI (`2,000 units`)** (trừ bạn cùng Tổ đội/Nghề) thay vì broadcast toàn bộ bảng tới mọi kết nối.
  2. Client dùng **Snapshot Interpolation (`150ms` buffer)** giúp người chơi khác trượt mượt 60 FPS trên màn hình dù server gửi `~6.6 Hz`.
  3. **Reconnect Exponential Backoff:** `1s → 2s → 4s → 8s → 15s (jitter)` khi rớt mạng di động 4G/Wi-Fi.

---

## 3. Lộ Trình Bảo Mật & Chống Gian Lận (Authoritative Validation — M5)

> **Rủi ro hiện tại:** Client gửi toàn bộ `CharacterState` lên `PUT /api/characters/:id/state`. Người chơi biết DevTools có thể sửa `gold`, `level` hoặc dupe item khi bấm nhanh 2 tab cùng lúc.

### 5 Lớp Phòng Thủ Bắt Buộc Triển Khai ở M5
1. **Optimistic Concurrency Control (`version` column trên `characters`):** Mỗi lần save tăng `version = version + 1`; request gửi `expectedVersion` cũ sẽ bị `409 Conflict` để ngăn mở 2 tab nhân bản đồ/tiền.
2. **SQLite Transaction (`BEGIN IMMEDIATE ... COMMIT`):** Mọi thao tác Market Buy, Guild Donate, City Takeover, Mail Claim bắt buộc gói trong Transaction kiểm tra đủ số dư trong chính SQL.
3. **Server Sanity Guard cho `PUT /state`:** Kiểm tra bước nhảy hợp lệ theo thời gian trôi (`elapsedSec`) — tốc độ di chuyển (`<= maxSpeed * 1.35`), delta EXP/Gold tối đa theo phút, kiểm tra trần `level <= 9999`, `stats >= 0`, và chữ ký checksum nhẹ trên túi đồ giá trị cao.
4. **Chuyển Hành Động Kinh Tế Nhạy Cảm Lên Server:** Rèn đồ cấp S/SSS, Nâng cấp Thành Trì, Quay Gacha Hệ Thống nên thực thi trực tiếp trên API server để kết quả RNG sinh từ `crypto.randomInt`.
5. **Rate Limiting & Payload Bounds:** Giới hạn rate cho `/auth/*` (chống brute-force), `/ws` chat (`1 tin / 1.5s`), giới hạn body JSON và lọc sanitize tên/chat chống XSS.

---

## 4. Kiến Trúc Cơ Sở Dữ Liệu & Chiến Lược Lưu Trữ Dữ Liệu Lớn Hoàn Toàn Miễn Phí

### 4.1. Lược Đồ 12 Bảng SQLite Hiện Tại (`server/src/db.ts`)

```mermaid
erDiagram
    users ||--o{ sessions : "1:N"
    users ||--o{ characters : "1:N (tối đa 20 ở Admin)"
    characters ||--o{ market_listings : "bán"
    characters ||--o{ mailbox : "nhận thư/đồ"
    characters ||--o{ tombstones : "tử nạn"
    guilds ||--o{ guild_members : "thành viên"
    characters ||--o{ guild_members : "gia nhập"
    player_cities ||--o{ city_market_items : "bày bán"
    characters ||--o{ player_cities : "sở hữu"
    parties ||--o{ characters : "tổ đội"
```
- **Bảng hiện hữu đầy đủ:** `users`, `sessions`, `characters`, `world_events`, `guilds`, `guild_members`, `player_cities`, `city_market_items`, `tombstones`, `parties`, `market_listings`, `mailbox`.

### 4.2. Chiến Lược Lưu Lượng Lớn Dữ Liệu Hoàn Toàn Miễn Phí
1. **Giai đoạn 1 (Hiện tại — Railway Volume + SQLite WAL Mode):**
   - Bật `PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;` giúp SQLite chịu tải hàng trăm giao dịch đọc/ghi đồng thời mà tốn **`0 VNĐ`** chi phí DB riêng.
   - **Tách dữ liệu tĩnh (`shared/*`) khỏi bản lưu:** Nhân vật chỉ lưu **ID & thông số biến động** (`originId`, `talentIds`, `skillProgress`, `templateId`), tuyệt đối không nhúng text mô tả dài vào `state_json` (giảm `state_json` từ ~25 KB xuống `< 4 KB` → lưu được **hàng trăm nghìn nhân vật** trong vài trăm MB).
   - **Nén & Dọn Rác Định Kỳ:** Xóa `sessions` hết hạn, nén `chatHistory` lưu tối đa 50 dòng gần nhất trong RAM, lưu trữ `tombstones` cũ hơn 30 ngày sang bảng tổng hợp Hall of Heroes gọn nhẹ.
2. **Giai đoạn 2 (Scale > 10,000+ Người Chơi — Nền Tảng Miễn Phí):**
   - **Tầng DB Chính (Relational):** Tách dần bảng nóng sang **Supabase / Neon PostgreSQL Free Tier (500 MB)** hoặc **Turso (libSQL 9 GB miễn phí)** qua lớp Repository Abstraction dưới `server/src/db/`.
   - **Tầng Lưu Dữ Liệu Lớn & Log (`Object Storage` / `NoSQL` miễn phí):** **Cloudflare R2 (10 GB miễn phí, 0đ egress)** để lưu snapshot backup DB hàng ngày (`.sqlite.gz`), nhật ký giao dịch Chợ & replay PvP mà không làm phình dung lượng DB chính!
   - **Tầng Cache Người Chơi Online:** Lưu state ngắn hạn trong RAM Node.js + **Upstash Redis Free Tier** (khi chạy nhiều instance), chỉ flush xuống DB mỗi `30s` hoặc khi đổi vùng / giao dịch / logout (`flush-on-critical-event`).
