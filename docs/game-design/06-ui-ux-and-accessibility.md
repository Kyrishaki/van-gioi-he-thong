# 06 — Hệ Thống UI/UX (Warm Obsidian), System Tooltips, Mobile & Trợ Năng (A11y)

> **File nguồn tham chiếu chính:** [`client/src/index.css`](../../client/src/index.css), [`client/src/components/GameHUD.tsx`](../../client/src/components/GameHUD.tsx), [`client/src/components/SystemTooltip.tsx`](../../client/src/components/SystemTooltip.tsx), [`client/src/utils/tooltipBuilders.ts`](../../client/src/utils/tooltipBuilders.ts), [`client/src/components/MobileControls.tsx`](../../client/src/components/MobileControls.tsx), [`client/src/engine/Renderer.ts`](../../client/src/engine/Renderer.ts) (`drawMinimap`).

---

## 1. Hệ Thống Design Tokens — Warm Obsidian (Chống AI Slob)

Thay thế hoàn toàn các gradient tím neon sáo rỗng bằng hệ thống màu đá đen ấm (**Warm Obsidian**) kết hợp vàng đồng (**Gilded Gold**), tối ưu đọc chữ Tiếng Việt dài ngày không mỏi mắt (`client/src/index.css`):

| Token CSS / Vai Trò | Giá Trị | Công Dụng Chính |
| :--- | :--- | :--- |
| `--bg-deep` | `#12110f` | Nền sâu nhất / khung bao ngoài / thanh thanh tiêu hao nền |
| `--bg-page` | `#161513` | Nền modal & cửa sổ chính |
| `--bg-card` | `#1c1a18` | Thẻ thông tin, nút bấm phụ, card thành phần |
| `--bg-raised` | `#262421` | Hover state, keycap phím tắt, vùng nổi bật |
| `--border-hairline` / `--border-strong` | `rgba(239,233,222,0.11)` / `0.20` | Viền mảnh thanh lịch tách lớp UI khỏi nền 3D |
| `--text-primary` / `--text-secondary` / `--text-muted` | `#efe9de` / `#c4bdb2` / `#9c958a` | Phân cấp chữ dễ đọc trên mọi loại nền tối |
| `--accent` (Vàng Đồng Chí Tôn) | `#d4a853` | Tiêu đề hệ thống, Linh Thạch, viền La Bàn, điểm nhấn chính |
| `--sem-pos` / `--sem-neg` / `--sem-mana` | `#4cc38a` / `#e5484d` / `#5b9bd5` | HP/An toàn/Mở khóa · Sát thương/Nguy hiểm · Mana/Khát |
| **Typography Tiếng Việt** | `'Be Vietnam Pro'` + `'JetBrains Mono'` | Chuẩn hóa dấu tiếng Việt đầy đủ (`font-feature-settings`), `tabular-nums` cho mọi chỉ số/cooldown/tiền tệ không bị giật số khi đếm lùi. |
| **Spacing Grid & Bo Góc** | Bội số `4px` (`gap-1.5`..`gap-4`), Radius `6/8/10/12/16px` | Đảm bảo nhất quán trên toàn bộ 20+ panel/modal. |

---

## 2. Kiến Trúc HUD 0 Chồng Chéo & Phân Tầng Z-Index

### 2.1. Sơ Đồ Bố Cục HUD 3 Vùng Chuẩn
```text
+----------------------------------------------------------------------------------+
| [TOP-LEFT 264px]           [TOP-CENTER Pill]           [TOP-RIGHT Dock + La Bàn] |
| • Card Nhân Vật:          • Vùng · Nguy hiểm · [B]     • [Sư Phụ/NPC gần]       |
|   HP/MP/Stam, No/Khát     • Sự Kiện Server (Thu gọn)   • Nút chính + [Menu]     |
|   [Nằm Ngủ] [Kích Cheat]  • Banner Hệ Thống            • [3D/2D] [✨Cao/⚡Mượt]  |
| • Đồng Hồ Stardew:                                     • La Bàn Tròn Warm       |
|   Thứ · Ngày · Mùa · ĐH                                  Obsidian (B/N/Đ/T)     |
| • Tân Thủ (Thu gọn)                                                              |
| • Bảng Thẩm Định [Tab]                                                           |
+----------------------------------------------------------------------------------+
|                                                                                  |
|                          WORLD 3D CANVAS + OVERLAY 2D                            |
|                                                                                  |
+----------------------------------------------------------------------------------+
| [BOTTOM-LEFT]             [BOTTOM-CENTER Hotbar]                   [BOTTOM-RIGHT]|
| • World Chat [Y]          • 4 Bình Sinh Tồn [1][2][3][4]            • Touch Aim  |
|   (Thu gọn trên mobile)   • 4 Chiêu [Q][E][R][T] + [Z] + [Space]    (Mobile only)|
+----------------------------------------------------------------------------------+
```

### 2.2. Ma Trận Phân Tầng Z-Index
1. `z-0`: WebGL 3D Canvas (`ThreeWorldRenderer`)
2. `z-1` (`pointer-events-none`): Overlay 2D Canvas (`Overlay2DRenderer` — nameplate sạch, vignette ngày/đêm, La Bàn tròn `drawMinimap`)
3. `z-20`: `GameHUD` chính
4. `z-25`–`z-30`: `MobileControls` & `WorldChat`
5. `z-40`: Các Modal chức năng (`InventoryPanel`, `CraftPanel`, `MarketPanel`, `RiftModal`, v.v.) & `HotkeysOverlay`
6. `z-50`: `OfflineSleepModal`, `DaySummaryModal`, `PermadeathOverlay`
7. `z-[60]+`: `SystemTooltipOverlay` (bảng giải thích Hệ Thống luôn nổi trên cùng)

---

## 3. Nguyên Tắc Bảng Hệ Thống (`SystemTooltip`) & Thanh Kỹ Năng Sạch

1. **System Tooltip Phủ Toàn Bộ (`SystemTooltipOverlay` + `[SHIFT]`):**
   - Áp dụng đồng bộ từ **Màn Hình Tạo Nhân Vật** cho tới **HUD trong game** (`sysTipHandlers`, `tooltipBuilders.ts`).
   - Rê chuột (hoặc chạm/giữ trên mobile) vào bất kỳ Thiên Phú, Tộc Hệ, Hệ Thống, Kỹ Năng, Trang Bị, Tiền Tệ hay Đồng Hồ Stardew nào → tự động bật bảng giải thích rõ ràng (Category, Title, Accent Color, Description, Bullets thông số, Hint).
   - **Cơ chế `[SHIFT]` thông minh (`SHIFT_TAP_THRESHOLD_MS = 260`):** Giữ `Shift` (`>= 260ms`) để mở rộng toàn bộ chi tiết ẩn, hoặc **nhấp nhanh `Shift` (`< 260ms`)** để ghim/tắt ghim chế độ chi tiết (`detailsPinned`).
2. **Thanh Kỹ Năng Hotbar Sạch Sẽ:**
   - Tuyệt đối **KHÔNG hiển thị huy hiệu Tier (`F..SSS`) lên các ô chiêu `Q/E/R/T/Z` trên HUD chiến đấu** gây nhiễu mắt; cấp Tier chỉ được hiển thị bên trong **giao diện chỉnh sửa / Cây Kỹ Năng** (`InventoryPanel` / Mentor).
3. **Overlay 3D Không Rối Mắt (`Overlay2DRenderer.ts`):**
   - Chỉ hiển thị tên Trạm NPC Hub trong cự ly **`<= 440 units`**.
   - Quái thường **ẩn thanh máu khi đầy HP (`hp >= maxHp`)**; chỉ hiện thanh máu khi đang chiến đấu (mất máu), hoặc là Boss, Tinh Anh, Mộc Nhân, hoặc đã **Thẩm Định `[Tab]`**.

---

## 4. Trải Nghiệm Người Mới (FTUE 5 Phút Đầu) & Mobile UX

### 4.1. Onboarding 5 Phút Đầu Tiên (First-Time User Experience)
- **0:00–1:30:** Tạo nhân vật với nút giải thích trực quan, thông số thống kê tier `RngStatsModal`, nhận cốt truyện riêng & nhập **Vạn Giới Thành**.
- **1:30–2:30:** Đèn chỉ dẫn & quest Tân Thủ 1 hướng dẫn **đi ra Cổng Khai Hoang** đánh 2 quái khởi đầu, làm quen đánh thường, `Space` Dash & giữ ngắm `Q/E/R/T`.
- **2:30–3:30:** Thử **`Tab` Thẩm Định** quái, nhận biết cảnh báo Đói/Khát/Đêm và quay lại NPC **Lò Rèn / Dược Sư `[F]`** học tương tác thế giới.
- **3:30–5:00:** Mở khóa **Hệ Thống (`[H]`)** để nâng cấp phiên bản hoặc kích hoạt **Cheat (`[Z]` / `⚡ Kích Cheat`)**, hoàn thành vòng lặp đầu tiên.

### 4.2. Quy Chuẩn Mobile Browser & Accessibility (WCAG AA)
- **Responsive Breakpoints:** `< 768px` (Phone compact: la bàn `r=50px`, tự động bật `MobileControls`, thu gọn text phụ trên Top-Right Dock), `768–1024px` (Tablet), `> 1024px` (Desktop full HUD).
- **Tap Target & Safe Area:** Mọi nút bấm trên mobile tối thiểu **`44×44px`**, tôn trọng `env(safe-area-inset-*)` tránh tai thỏ/thanh điều hướng iOS/Android, đặt `touch-action: none` và `overscroll-behavior: none` chống kéo reload nhầm trang.
- **Trợ Năng (A11y — M6 Target):** Độ tương phản văn bản chính `#efe9de` trên `#1c1a18` đạt **`> 12:1`** (vượt chuẩn WCAG AA `4.5:1`); mọi trạng thái màu sắc (Nguy hiểm, Tier, Bệnh trạng) luôn đi kèm **ký tự/icon/hình dạng riêng** hỗ trợ người mù màu; bổ sung tùy chọn **`Giảm Chuyển Động (Reduced Motion)`** tắt camera shake & nhấp nháy cảnh báo cho người nhạy cảm.
- **Empty / Loading / Error States:** Mỗi modal đều phải có trạng thái rỗng có nút hướng dẫn (ví dụ: *"Túi đồ trống — Hãy ra hoang dã săn quái hoặc tới Thương Hội [M]"*), thông báo lỗi mạng thân thiện kèm nút thử lại.
