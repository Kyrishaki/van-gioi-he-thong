# 10 — Lộ Trình Sản Xuất Chi Tiết (Production Roadmap: Milestones M0 → M6)

> **Nguyên tắc thực thi:** Hoàn thành **dứt điểm từng Milestone theo thứ tự phụ thuộc** (`M0 → M1 → M2 → M3 → M4 → M5 → M6`). Mỗi Milestone kết thúc bằng cổng **`tsc + vite build + npm run test:smoke`** xanh 100% và deploy live lên Railway.

---

## Tổng Quan Chuỗi Phụ Thuộc Milestones

```mermaid
flowchart LR
    M0["M0: Refactor Monolith & Code-Splitting"] --> M1["M1: Combat Game Feel & AI State Machine"]
    M0 --> M2["M2: 3D Instancing, X-Ray Shader & LOD"]
    M1 --> M3["M3: Multi-Bus WebAudio Engine & Adaptive BGM"]
    M2 --> M3
    M0 --> M4["M4: Cân Bằng Kinh Tế, 4 Mùa & Pity RNG"]
    M3 --> M5["M5: Authoritative Backend, Chống Dupe & AOI WS"]
    M4 --> M5
    M5 --> M6["M6: Mobile Polish, Playwright E2E, Telemetry & Launch"]
```

---

## Milestone M0 — Nền Tảng Kỹ Thuật & Chia Nhỏ Monolith
- **Mục tiêu:** Giải phẫu `GameEngine.ts` (`4,918` dòng), `useGameStore.ts` (`4,174` dòng), `AlbionModels.ts` (`2,532` dòng), `social.ts` (`1,050` dòng) và chia nhỏ bundle `1.79 MB` để tốc độ phát triển & bảo trì tăng gấp 3 lần ở mọi milestone sau.
- **File tác động chính:** `client/src/engine/*`, `client/src/store/*`, `client/src/engine/three/*`, `server/src/routes/*`, `vite.config.ts`.
- **Definition of Done (DoD):**
  1. Không còn file logic nào vượt quá `800` dòng (ngoại trừ file data tĩnh `shared/*`).
  2. `vite build` chia chunk `vendor-three`, `vendor-react`, `game-data-expanded`; không còn chunk đơn > `650 kB` trừ khi lazy-loaded.
  3. 100% `smokeTest.ts` & `tsc` pass mà không thay đổi hành vi gameplay hiện có.

---

## Milestone M1 — Hoàn Thiện Combat ARPG, Game Feel & Boss AI
- **Mục tiêu:** Đạt cảm giác đánh tay (Game Feel) mượt mà ngang game ARPG desktop: phản xạ né đòn chính xác, hiệu ứng va đập có lực, AI quái/Boss rõ pha và chống spam stun vô hạn.
- **Phạm vi:**
  - `InputBuffer` (`120ms`) + Animation Cancel sang `Space` Dash + `180ms` i-frames.
  - `Hitstop` (`35ms` crit / `75–110ms` Boss kill & chiêu `Z`), Directional Shake exponential decay, Damage Number Clustering.
  - CC Diminishing Returns lên Boss & Live PvP.
  - Chuẩn hóa State Machine 4 hành vi quái + Multi-Phase cho Dungeon Boss / World Boss.
- **Definition of Done (DoD):**
  1. Bấm skill cuối animation đánh thường luôn nổ mượt không nuốt phím (`120ms` buffer test).
  2. Stun liên tiếp 3 lần lên Boss giảm dần còn `50% → 25% → miễn dịch 6s`.
  3. Playtest Boss không có tình trạng đòn Boss tàng hình không có Telegraph.

---

## Milestone M2 — Tối Ưu Đồ Họa 3D, X-Ray Silhouette, LOD & Thời Tiết 3D
- **Mục tiêu:** Đảm bảo đồ họa bán tả thực Albion/Diablo vừa đẹp vừa chạy mượt `60 FPS` PC / `>= 45 FPS` Mobile, không rò rỉ bộ nhớ WebGL khi đổi map nhiều lần.
- **Phạm vi:**
  - Chuyển cây cối, đá, đèn, nhà dân lặp lại sang **`THREE.InstancedMesh`**.
  - Thêm **3-Tier LOD (`THREE.LOD`)** và Distance/Frustum Culling chặt.
  - Thêm **Occlusion X-Ray Silhouette Shader** khi nhân vật đứng khuất sau thành lũy/cây lớn.
  - Thêm **Hiệu ứng 3D Mưa `Linh Vũ` & Tuyết Mùa Đông** và Ground Projected Skill Decals.
- **Definition of Done (DoD):**
  1. Draw Calls trong `hub` giảm xuống **`<= 250`** (hiện chưa gom instancing), `⚡ Mượt` dưới **`140`** Draw Calls.
  2. Chuyển zone **50 lần liên tiếp** trong test trình duyệt không rò rỉ GPU geometry/texture (`delta < 5%`).
  3. Đứng sau tường thành cao vẫn thấy rõ viền nhân vật và quái xung quanh.

---

## Milestone M3 — Hệ Thống Âm Thanh Đa Kênh (Multi-Bus WebAudio Engine)
- **Mục tiêu:** Thay thế 94 dòng `sfx.ts` bằng hệ thống âm thanh 5 Bus sống động giúp thế giới Tu Tiên & Stardew có hồn thực sự mà không tốn băng thông tải MP3 nặng.
- **Phạm vi:**
  - Bộ `AudioEngine` gồm 5 Bus (`Master`, `BGM`, `Ambience`, `Combat`, `UI`) + `DynamicsCompressor` + Auto-Ducking (`-6dB`) + thanh trượt âm lượng lưu `localStorage`.
  - Adaptive BGM crossfade `1.5s` (`HUB_DAY`, `HUB_NIGHT`, `EXPLORE_CALM`, `COMBAT_SKIRMISH`, `BOSS_DUEL`, `SLEEP_AMBIENT`).
  - Biome & Weather Ambience + 50+ SFX sự kiện (có bước chân theo nền đất, pitch jitter `±6%`, throttle `55ms`, polyphony cap `16`).
- **Definition of Done (DoD):**
  1. Mở màn hình game lần đầu tự unlock WebAudio ngay cú chạm đầu tiên không lỗi console trên Chrome/Safari iOS/Android.
  2. Chuông đồng hồ vang lên đúng `00:00`, `01:00` và bình minh `06:00`; âm mưa & gió tuyết thay đổi tức thì khi đổi thời tiết/mùa.

---

## Milestone M4 — Tinh Chỉnh Kinh Tế, 4 Mùa Sâu Sắc, Pity RNG & Nghề Đời Sống
- **Mục tiêu:** Làm sâu sắc mối liên kết giữa **4 Mùa Stardew**, **6 Nghề Đời Sống** và **Kinh Tế Khắc Khe**.
- **Phạm vi:**
  - Thêm **cây trồng & cá theo Mùa** (một số hạt giống / loài cá đặc sản chỉ mọc hoặc cắn câu mạnh vào Xuân/Hạ/Thu/Đông).
  - Thêm **Bad-Luck Protection (Pity ẩn)** nhẹ cho RNG tạo nhân vật khi chết sớm nhiều đời liên tiếp (`legacyBonusPct` + Pity).
  - Bổ sung unit test cho toàn bộ 13 công thức Đan Dược, 16 loài cá, 6 Nghề và bảng cân bằng Lv `1..9999`.
- **Definition of Done (DoD):**
  1. Tỉ lệ Faucet/Sink mô phỏng 100 giờ chơi giữ được giá trị Linh Thạch ở đầu game, không tồn tại loophole mua đi bán lại sinh lời vô hạn với NPC.
  2. Nông trại & Câu cá phản ánh rõ khác biệt 4 mùa và thời tiết `Linh Vũ` / `Linh Khí Bạo Phát`.

---

## Milestone M5 — Authoritative Backend, Chống Dupe & Chuẩn Bị Scale Miễn Phí
- **Mục tiêu:** Bịt toàn bộ lỗ hổng chỉnh sửa client (`gold/level/items`) và nâng khả năng chịu tải nhiều người chơi trực tuyến ổn định trên hạ tầng miễn phí/giá rẻ.
- **Phạm vi:**
  - Thêm cột `version` (Optimistic Lock) + SQLite WAL + Transaction `BEGIN IMMEDIATE` cho mọi route giao dịch/tạo thành/hộp thư.
  - Server Sanity Check trên `PUT /api/characters/:id/state` & server-side verification cho craft S/SSS, gacha, nâng cấp thành.
  - WebSocket **Zone + AOI Filtering (`2,000 units`)** + Snapshot Interpolation `150ms` ở client + Reconnect Backoff.
  - Lớp Repository trừu tượng sẵn sàng cắm Postgres Free Tier (Supabase/Neon/Turso) + script backup snapshot sang Cloudflare R2 khi tăng trưởng.
- **Definition of Done (DoD):**
  1. Smoke test bắn 2 request mua cùng 1 listing đồng thời luôn chỉ cho phép 1 thành công (`409` cho request thứ 2).
  2. Gửi payload `gold = 999999999` bất hợp lệ lên `/state` bị server chặn & ghi log cảnh báo.
  3. Load test **200 WS clients** ổn định `event loop lag < 40ms`.

---

## Milestone M6 — Hoàn Thiện Mobile UX, Trợ Năng (A11y), Playwright E2E & Phát Hành
- **Mục tiêu:** Trải nghiệm mượt mà 10/10 trên cả điện thoại màn hình nhỏ lẫn PC widescreen, đầy đủ kiểm thử tự động và công cụ quan sát vận hành.
- **Phạm vi:**
  - Tinh chỉnh `MobileControls.tsx`: Safe-area iOS/Android, tap target `>= 44×44px`, tự động khóa mục tiêu khi tap nhanh skill, tùy chọn `Giảm Chuyển Động (Reduced Motion)`.
  - Bộ test **Playwright E2E + Visual Regression** + WebGL Memory Leak check chạy trước release.
  - Tích hợp **Telemetry nhẹ** (FTUE funnel, Permadeath heatmap, Faucet/Sink daily digest, p50/p95 FPS) xem trực tiếp trong **Admin Console `[F9]`**.
- **Definition of Done (DoD):**
  1. Toàn bộ 100% flow cốt lõi (Tạo nhân vật → Hub → Đánh quái/Thẩm định → Chợ/Rèn → Ngủ/Qua đêm → Permadeath) chạy trơn tru trên viewport `390×844` không tràn viền hay kẹt scroll.
  2. Vượt qua trọn bộ 4 tầng QA (`Unit`, `Smoke`, `Playwright E2E`, `200-WS Load`) và hoạt động ổn định trên URL production.
