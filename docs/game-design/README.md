# Vạn Giới Hệ Thống — Master Game Design & Technical Architecture (GDD/TDD)

> **Phiên bản tài liệu:** `v1.0` · **Ngày lập:** `2026-12-13`  
> **Thể loại:** 3D Semi-Realistic ARPG Sinh Tồn Khắc Nghiệt · Tu Tiên Đa Vũ Trụ · Hệ Thống Cheat Độc Nhất · Life-Sim 4 Mùa (Stardew Time)  
> **Nền tảng mục tiêu:** Web 3D Full-Stack (PC Browser + Mobile Touch Browser) — React `18.3`, TypeScript `5.7`, Three.js `0.187.0`, Zustand `5.0.2`, Express `4.21`, WebSocket `ws 8.18`, Node `>=22.13` (`node:sqlite` + lộ trình PostgreSQL).

---

## 1. Tầm Nhìn & 4 Trụ Cột Thiết Kế (Design Pillars)

1. **Khắc Nghiệt Nhưng Gây Nghiện (Hardcore Survival ARPG):**
   - Nhân vật chỉ có **1 Sinh Mệnh (Permadeath)** trừ khi sở hữu Bảo Vật Hộ Mệnh; Đói/Khát/Nhiệt độ/Bệnh trạng (`poison`, `bleed`, `burn`, `chill`, `miasma`), Mana đắt gấp `1.85x`, Hồi chiêu dài gấp `2.15x` ép người chơi tính toán từng pha ra đòn và chuẩn bị đan dược trước khi rời Thành Trì.
2. **Hệ Thống Cheat Nghịch Thiên Độc Bản (80 Systems × 9 Archetypes):**
   - Mỗi nhân vật thức tỉnh một **Hệ Thống** riêng không đụng hàng — từ *"Nằm Không Cũng Lên Cấp (kể cả khi tắt game đi ngủ)"*, *"Bách Bội Bạo Kích"*, *"Rèn Đồ 100% Thành Công"* tới *"Ngân Hàng Khí Vận / Live Stream Độ Kiếp"*. Kẻ rank `F` mang nặng 3 Debuff nhưng nâng phiên bản `v1.0 → v5.0` sẽ lật kèo nghịch tập.
3. **Thế Giới Sống & Thời Gian Chuẩn Stardew Valley:**
   - Thế giới `Vạn Giới` vận hành theo đồng hồ **10 phút game = 7 giây thực** (`06:00 SA → 02:00 ĐÊM`, tự tạm dừng khi mở menu), **4 Mùa × 28 Ngày × Nhiều Năm** với thời tiết động, ban đêm quái cuồng hóa (`+45% ATK`), và cư dân NPC/người chơi hành nghề tương tác trực tiếp tại Thành Trì.
4. **Kinh Tế Khắc Khe & Tương Tác Thế Giới Thật:**
   - Không có nút "làm mọi thứ trên UI vô hồn": Rèn, Luyện Đan, Học Chiêu, Chợ, Công Hội, Linh Điền, Câu Cá đều phải **đến gần NPC tại Thành Trì hoặc đứng cạnh Người Chơi có Nghề tương ứng** (`shared/worldInteraction.ts`), vận hành bằng 3 tầng **Linh Thạch (Hạ/Trung/Thượng Phẩm)** có thuế, phí ký gửi và tuần tra Chợ Đen.

---

## 2. Hiện Trạng Codebase Đã Kiểm Toán (97 Files)

| Phân Hệ | Số Lượng & Quy Mô Hiện Tại | Nút Thắt / Điểm Cần Tái Thiết Kế (Target Gap) |
| :--- | :--- | :--- |
| **Dữ liệu `shared/`** | **33 files** (`70` Tộc Hệ, `70` Xuất Thân, `70` Bối Cảnh, `105` Thiên Phú, `80` Hệ Thống, `71` Kỹ Năng, `25` Node Cây Kỹ Năng, `305` Quái/Boss, `19` Vùng, `7` Giới Vực, `6` Nghề, `18` Danh Hiệu, `13` Đan Dược, `16` Loài Cá, `18` Q Công Hội, `8` Q Tân Thủ, `10` Q Ẩn, `7` Dungeon) | Bổ sung unit test cho 100% công thức, cân bằng lại DPS/MP curve giai đoạn Lv 100–9999. |
| **Game Engine Client** | `GameEngine.ts` (**4,918 dòng**), `useGameStore.ts` (**4,174 dòng**), `Renderer.ts` (**1,732 dòng**) | Đang là **monolith khổng lồ** — cần tách thành 8 Engine sub-modules & 7 Zustand slices để dễ bảo trì, test độc lập và tránh regression. |
| **Đồ Họa 3D WebGL** | `AlbionModels.ts` (**2,532 dòng**), `ThreeWorldRenderer.ts` (**1,842 dòng**), `AlbionShaders.ts` (**344 dòng**), `CitySkyline.ts` | Cần gom `InstancedMesh` cho cây/đá/nhà (giảm Draw Calls < 250), thêm X-Ray Silhouette khi bị khuất sau tường/nhà, LOD 3 tầng và Texture Atlas. |
| **Giao Diện & Mobile** | `GameHUD.tsx` (**1,454 dòng**), `CreationScreen.tsx` (**1,243 dòng**), `MobileControls.tsx` (**303 dòng**) | Cần code-split bundle (hiện `index-*.js` ~`1.79 MB`), hoàn thiện Virtual Thumbstick/Aim Cancel mượt trên màn hình dọc & ngang. |
| **Âm Thanh WebAudio** | `client/src/audio/sfx.ts` (**94 dòng** synth cơ bản) | Thiếu hoàn toàn Multi-Bus (`BGM/Ambience/Combat/UI`), nhạc nền động theo vùng/ngày đêm và tiếng bước chân/chiêu thức theo nguyên tố. |
| **Backend & Bảo Mật** | `server/src/db.ts` (**807 dòng** SQLite 12 bảng), `social.ts` (**1,050 dòng**), `hub.ts` (**247 dòng** WS) | State nhân vật đang lưu blob `state_json` và client vẫn tính phần lớn chiến đấu/craft — cần lộ trình Authoritative Validation, transaction chống dupe & Postgres migration. |

---

## 3. Mục Lục Bộ Tài Liệu Thiết Kế Chi Tiết

| # | Tài Liệu | Nội Dung Trọng Tâm | Link |
| :---: | :--- | :--- | :--- |
| **01** | **Core Loop, Nhân Vật, RNG & Tiến Trình** | Micro/Session/Macro Loop, Tạo Nhân Vật 4 bước, Bảng Tỉ Lệ Tier `F..SSS`, Công thức 8 chỉ số, EXP Lv `1–9999`, Giới Vực, Permadeath & Anh Linh | [01-core-loop-and-progression.md](01-core-loop-and-progression.md) |
| **02** | **Chiến Đấu ARPG, Game Feel & AI** | Điều khiển PC/Mobile, Input Buffer, Hitstop, Shake, Pipeline sát thương, 12 loại Hitbox, Thẩm Định `[Tab]`, Ngự Thú `[C]`, State Machine 305 Quái & PvP | [02-combat-and-ai.md](02-combat-and-ai.md) |
| **03** | **Thế Giới, Chu Kỳ Stardew & Sinh Tồn** | 7 Giới Vực / 19 Vùng, Thành Trì & Procedural Map, Chu kỳ Stardew `06:00–02:00` (7s = 10p), 4 Mùa × 28 Ngày, Thời tiết, Ngất xỉu `02:00`, Đói/Khát/5 Bệnh trạng | [03-world-time-and-survival.md](03-world-time-and-survival.md) |
| **04** | **Kinh Tế Khắc Khe, 6 Nghề & MMO** | Mô hình Faucet/Sink, 3 tầng Linh Thạch, Thuế & Chợ Đen, Tương tác NPC/Người chơi gần cạnh (`worldInteraction`), 6 Nghề Đời Sống, Bang/Thành/Áp Tiêu | [04-economy-professions-and-social.md](04-economy-professions-and-social.md) |
| **05** | **Định Hướng Mỹ Thuật, 3D, Shaders & VFX** | Art Bible Albion/Diablo + Tu Tiên, ACES/Bloom Pipeline, GLSL Shaders, Occlusion X-Ray, VFX Pooling, Ngân sách Draw Call/Triangles/VRAM & LOD | [05-art-3d-graphics-and-vfx.md](05-art-3d-graphics-and-vfx.md) |
| **06** | **UI/UX, Warm Obsidian, Tooltips & Mobile** | Design Tokens, Z-Index Matrix, Wireframe HUD 0 chồng chéo, System Tooltip `[Shift]`, Nguyên tắc Skillbar sạch, Mobile Safe-Area & A11y WCAG AA | [06-ui-ux-and-accessibility.md](06-ui-ux-and-accessibility.md) |
| **07** | **Hệ Thống Thiết Kế Âm Thanh Đa Kênh** | Kiến trúc 5 Audio Bus, Auto-Ducking, Nhạc nền thích ứng BGM, Âm thanh môi trường theo Sinh Cảnh/Thời tiết & Bảng 50+ SFX chi tiết | [07-audio-design-system.md](07-audio-design-system.md) |
| **08** | **Kiến Trúc Kỹ Thuật, Refactor & Backend** | Bản đồ tách nhỏ Monolith (`GameEngine`, `useGameStore`, `AlbionModels`), REST/WS Contract, Chống Hack/Dupe, Schema DB & Chiến lược Lưu Trữ Miễn Phí quy mô lớn | [08-technical-architecture-and-backend.md](08-technical-architecture-and-backend.md) |
| **09** | **QA, Telemetry, LiveOps & CI/CD** | Kim tự tháp Testing, Kiểm tra Memory Leak WebGL, Load Test 500 WS, KPI Dashboard, Công cụ Admin `[F9]` & Quy trình Deploy Railway | [09-qa-telemetry-and-liveops.md](09-qa-telemetry-and-liveops.md) |
| **10** | **Lộ Trình Sản Xuất (Milestones M0 → M6)** | Kế hoạch 7 giai đoạn từ Refactor nền tảng tới Phát hành, danh sách file tác động, Definition of Done đo lường được & Quản trị rủi ro | [10-production-roadmap.md](10-production-roadmap.md) |

---

## 4. Quy Ước Đơn Vị & Thuật Ngữ Thống Nhất Toàn Dự Án

- **Không gian thế giới (World Units):** `1 unit` ≈ `1px` mặt bằng bản đồ 2D gốc; nhân vật cao ~`36–40 units` trong 3D (`AlbionModels.ts`), `1 mét` hiển thị khoảng cách lấy `Math.round(distPx / 20)` (`1m = 20 world units`).
- **Tốc độ thời gian thực:** Frame mô phỏng chạy theo `delta time (dt)` chuẩn hóa (`clamp(dt, 0.001, 0.05)` giây để chống nhảy frame khi đổi tab).
- **Thời gian game (Stardew Standard):** `STARDEW_REAL_SEC_PER_10_MIN = 7` giây thực = `10 phút` trong game; 1 ngày hợp lệ từ `360` (`06:00 SA`) đến `1560` (`02:00 ĐÊM`).
- **Tiền tệ (Linh Thạch - LT):** Lưu dưới dạng số nguyên đơn vị **Hạ Phẩm** (`gold`). Quy đổi hiển thị: `1 Trung Phẩm = 1,000 Hạ Phẩm`, `1 Thượng Phẩm = 100,000 Hạ Phẩm`.
- **Hệ Bậc Phẩm (Rank Tiers):** Đúng 7 bậc tăng dần từ phế vật tới chí tôn: `F → D → C → B → A → S → SSS`.

---

## 5. Checklist Duyệt Trước Khi Chuyển Sang Giai Đoạn Thực Thi (`M0–M6`)

- [x] Khóa toàn bộ hằng số cốt lõi với codebase hiện tại (không mâu thuẫn tính năng đã chạy live).
- [x] Bao phủ cả 2 nền tảng PC Web và Mobile Browser (touch + viewport nhỏ).
- [x] Xác định rõ hiện trạng vs mục tiêu nâng cấp tại từng phân hệ (không bỏ sót âm thanh, chống dupe, memory leak WebGL, A11y).
- [ ] **Quyết định của Chủ Dự Án:** Chọn Milestone ưu tiên bắt đầu thực thi (`M0` Refactor nền tảng, hay triển khai song song `M1` Combat Game Feel / `M3` Audio Engine).
