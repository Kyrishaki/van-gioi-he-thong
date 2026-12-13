# 03 — Thế Giới Đa Giới Vực, Chu Kỳ Thời Gian Stardew & Hệ Thống Sinh Tồn

> **File nguồn tham chiếu chính:** [`shared/zones.ts`](../../shared/zones.ts), [`shared/realms.ts`](../../shared/realms.ts), [`shared/timeSystem.ts`](../../shared/timeSystem.ts), [`shared/dungeons.ts`](../../shared/dungeons.ts), [`client/src/engine/ProceduralMap.ts`](../../client/src/engine/ProceduralMap.ts), [`client/src/engine/CityPlan.ts`](../../client/src/engine/CityPlan.ts), [`client/src/components/DaySummaryModal.tsx`](../../client/src/components/DaySummaryModal.tsx).

---

## 1. Cấu Trúc Vũ Trụ: 7 Giới Vực & 19 Vùng (`shared/realms.ts`, `shared/zones.ts`)

| Loại Vùng | Số Lượng | Quy Mô & Đặc Điểm Cốt Lõi |
| :--- | :---: | :--- |
| **Vạn Giới Thành (`hub`)** | `1` | Đại Đô An Toàn trung tâm (không bị quái tấn công), quy hoạch theo **CityPlan** với quảng trường đài phun nước bát giác, cổng thành 4 hướng, nhà dân, cây cối và **toàn bộ NPC / Trạm Nghề Nghiệp (`HUB_STATIONS`)**. |
| **Bản Đồ Thế Giới Mở (`isOpenWorld`)** | `15` | Kích thước khổng lồ (`>= 17,200 × 13,000` units/map) trải trên **7 Giới Vực** (`Nhân Giới`, `Tu Tiên Giới`, `Ma Giới`, `Yêu Giới`, `Hải Vực`, `Băng Nguyên/Hỏa Vực`, `Thần/Hỗn Độn Giới`). Cần Giấy Thông Hành tương ứng hoặc thuộc Tộc Hệ bản địa (`freeZones`). |
| **Vạn Giới Bí Cảnh (`rift`)** | `1` | Vô tận theo tầng (`riftFloor`), áp dụng **Rift Modifiers** ngẫu nhiên theo tầng, quái tăng tiến cực gắt. |
| **Phó Bản Tổ Đội/Đơn (`dungeon`)** | `1` (`7` cấp `F..SSS`) | `Hang Động Slime (F)` → `Hầm Mộ Yêu Lang (D)` → `Phế Tích Cổ Thụ (C)` → `Lò Luyện Dung Nham (B)` → `Băng Cung Vĩnh Hằng (A)` → `Khe Nứt Hư Không (S)` → `Thánh Địa Hồng Mông (SSS)`, mỗi dungeon gồm **3 waves + Boss + 2 Rương thưởng**. |
| **Đài Luận Võ (`pvp_arena`)** | `1` | Đấu trường tách biệt cho Shadow PvP & Live WebSocket 1v1 PvP. |

---

## 2. Tạo Bản Đồ Thủ Tục (`ProceduralMap.ts`) & Thành Trì

### 2.1. Sinh Địa Hình & Khu An Toàn (Deterministic Seeding)
- Mỗi lần vào 1 vùng Open-World, `generateZoneLayout` sinh bố cục bằng PRNG có seed (`lastWorldSeed`), đảm bảo đồng nhất cây cối, đá, hồ nước, mỏ quặng, thảo dược và đền thờ (`MapShrine`).
- **Khu An Toàn Khởi Điểm (`STARTER_SAFE_RADIUS = 1,520`):** Sinh ngẫu nhiên vị trí mỗi phiên trong vùng đệm `20%–80%` kích thước bản đồ (`pickRandomStarterPosition`), hồi HP/MP gấp `3.5x` và chặn quái xâm nhập chu vi `radius + 14`.
- **3 Cấp Thành Trì Thế Giới Mở:**
  - **Đại Thành (`capital`):** Điểm tựa lớn nhất của Giới Vực, mở sẵn trên bản đồ, có trạm dịch vụ chính.
  - **Thị Trấn (`town` — 2/vùng) & Tiền Đồn (`outpost` — 2/vùng):** Ban đầu ẩn khỏi Fog of War; khi đặt chân tới lần đầu tự mở khóa vào `discoveredSettlements`, tính tiến độ cốt truyện/Công Hội và hồi phục an toàn.

### 2.2. Mạng Lưới Đường Mòn & Biomes (`TerrainKind`)
- **Đường Mòn (`roads`):** Nối khu an toàn với các Thành Trì. Chạy trên đường mòn nhận **+12% Tốc Độ Di Chuyển**, giảm máu quái (`×0.94` so với `×1.18` ngoài hoang dã) và **miễn nhiễm tỉ lệ proc Hazard địa hình**.
- **Biomes & Thủy Vực (`biomePatches`):** Hồ nước ngọt (`water`), Đầm lầy độc (`swamp`), Hồ dung nham (`lava`), Rừng linh thảo (`herb_grove`), Phế tích cổ (`ruins`). Hồ nước & bờ biển là điều kiện bắt buộc để kích hoạt minigame Câu Cá (`evaluateFishingLocation`).

### 2.3. Tỉ Lệ Nguy Hiểm Theo Khoảng Cách (`computeDistanceThreat`)
- Càng rời xa Khu An Toàn Khởi Điểm (`dist > 1,520` → `maxCornerDist`), bậc nguy hiểm (`dangerRank`), cấp quái (`monsterLevel`), `hpMult`, `atkMult`, `defMult`, tỉ lệ ra **Tinh Anh (`eliteChance`)** và **Thủ Lĩnh (`bossChance`)** tăng chặt chẽ theo hàm khoảng cách.
- Sương mù chiến tranh (**Fog of War**): Chưa mua **Bản Đồ Vùng** (`unlockedMaps`) tại Thương Hội thì la bàn minimap chỉ nhìn thấy trong bán kính `1,100` units quanh nhân vật.

---

## 3. Hệ Thống Thời Gian & Ngày/Đêm Chuẩn Stardew Valley (`shared/timeSystem.ts`)

### 3.1. Nhịp Đồng Hồ & Quy Tắc Thời Gian

```mermaid
stateDiagram-v2
    [*] --> BinhMinh: 06:00 SA (360) · Ngày Mới Bắt Đầu
    BinhMinh --> BanNgay: 08:00 SA (480) · Mặt Trời Lên Cao
    BanNgay --> BuoiChieu: 12:00 CH (720) · Nắng Gắt Theo Mùa
    BuoiChieu --> HoangHon: 18:00 TỐI (1080) · Mở Trại Ngủ Ngoài Hoang Dã
    HoangHon --> BanDem: 20:00 TỐI (1200) · Đèn Sáng · Quái +45% ATK / +30% HP
    BanDem --> NuaDem: 00:00 ĐÊM (1440) · Cảnh Báo Khuya
    NuaDem --> QuaKhuya: 01:00 ĐÊM (1500) · Cảnh Báo Khẩn Nhấp Nháy
    QuaKhuya --> NgatXiu: 02:00 ĐÊM (1560) · Bắt Buộc Qua Ngày
    BanNgay --> NguQuaDem: Bấm [Qua Đêm] tại Thành Trì (hoặc Hoang Dã >= 18:00)
    NgatXiu --> DaySummary: Tỉnh dậy 06:00 SA · Phí cứu hộ 10% (trừ Nằm Ngủ Cheat)
    NguQuaDem --> DaySummary: Tổng kết Nông Trại · Thời Tiết Hôm Mới
    DaySummary --> BinhMinh
```

- **Tốc độ chuẩn Stardew:** `STARDEW_REAL_SEC_PER_10_MIN = 7` giây thực = **`+10 phút`** trong game (`06:00 → 02:00` gồm 20 giờ game = **14 phút thời gian thực / ngày**). Đồng hồ hiển thị nhảy từng nấc `10` phút (`06:00 SA`, `06:10 SA`...), trong khi ánh sáng 3D/2D nội suy trơn tru từng khung hình qua `smoothWorldTimeMinutes`.
- **Tạm dừng trong Menu:** Đồng hồ **tạm dừng (`⏸`)** bất cứ khi nào mở modal (`activeModal`, `offlineSleepReport`, `daySummaryReport`), đảm bảo người chơi có thời gian đọc thông tin, sắp xếp túi đồ hoặc tính công thức rèn không bị thúc ép.

### 3.2. Chu Kỳ 4 Mùa × 28 Ngày & Thời Tiết (`SEASON_META`, `rollWeatherForSeason`)

| Mùa (`28 Ngày`) | Thứ / Năm | Ảnh Hưởng Linh Điền | Ảnh Hưởng Sinh Tồn | Thiên Hướng Thời Tiết |
| :--- | :---: | :---: | :---: | :--- |
| **🌸 Xuân (`spring`)** | `T2..CN` · Năm `N` | Sinh trưởng **`×1.15`** (+15%) | Khát `×1.0`, Nhiệt `0°C` | Nhiều `Linh Vũ` (36%) & `Nắng Đẹp` (42%) |
| **☀️ Hạ (`summer`)** | `T2..CN` · Năm `N` | Sinh trưởng **`×1.05`** (+5%) | Khát **`×1.15`**, Nhiệt `+1.5°C` | Nhiều `Nắng Đẹp` (54%), ít mưa (18%) |
| **🍂 Thu (`autumn`)** | `T2..CN` · Năm `N` | Sinh trưởng **`×1.00`** | Khát **`×0.95`**, Nhiệt `-0.5°C` | Cân bằng `Nắng Đẹp` (40%), `Linh Vũ` (25%), `Sương Mù` (25%) |
| **❄️ Đông (`winter`)** | `T2..CN` · Năm `N` | Sinh trưởng **`×0.80`** (-20%) | Khát `×0.90`, Nhiệt **`-2.0°C`** | Nhiều `Sương Mù` (40%), hạt tuyết rơi 3D toàn thành |

- **4 Loại Thời Tiết (`char.farm.weather`):**
  1. **`Linh Vũ` (Mưa Linh Khí):** Tự động tưới nước 100% ô ruộng đang trồng (`cropsAutoWatered`) khi sang ngày mới & tăng tốc độ mọc cây ban ngày.
  2. **`Nắng Đẹp`:** Khí hậu bình thường, tầm nhìn 3D trong trẻo nhất.
  3. **`Sương Mù`:** Tăng nhẹ bầu không khí u huyền, độ ẩm cao.
  4. **`Linh Khí Bạo Phát`:** Tăng mạnh tốc độ sinh trưởng nông trại (`0.65x` thời gian chín) và tỉ lệ đột biến quý hiếm.

### 3.3. Ngủ Qua Đêm, Ngất Xỉu `02:00` & Tương Thích Cheat Ngủ AFK
1. **Ngủ thủ công (`🌙 Qua Đêm`):** Tự do sử dụng bất kỳ lúc nào tại Thành Trì / Khu An Toàn; ở ngoài hoang dã chỉ mở từ **`18:00 TỐI`** trở đi (cắm trại qua đêm). Đưa thời gian sang `06:00 SA` ngày hôm sau, đẩy nhanh `1` chu kỳ mọc cây (`120s × farmGrowthMult`) cho các ô đã tưới, hồi `100% HP/MP/Thể lực/No/Khát`, và hiện **Modal Tổng Kết Ngày (`DaySummaryModal`)**.
2. **Ngất xỉu lúc `02:00 ĐÊM`:** Nếu người chơi vẫn thức khi chạm `02:00`, nhân vật bị kiệt sức: nếu đang ở ngoài hoang dã sẽ được **đưa về Hub**, hồi `60% HP/MP` & `50% Thể lực`, trừ **`10%` Linh Thạch (tối đa `1,000 LT`)**; **không bao giờ gây mất mạng vĩnh viễn**.
3. **Tương thích Chế Độ Nằm Ngủ AFK (`🛌 Nằm Ngủ`):** Người chơi đang bật `isSleeping = true` (hoặc sở hữu Hệ Thống `sleep_level`) khi qua `02:00 ĐÊM` sẽ tự bước sang sáng hôm sau (`afk_sleep`) với **0đ phí phạt, không bật modal chắn màn hình** để chuỗi treo máy / cày EXP ban đêm diễn ra liên tục.

---

## 4. Cơ Chế Sinh Tồn Khắc Nghiệt (`Hunger / Thirst / BodyTemp / 5 Ailments`)

### 4.1. Tiêu Hao & Ngưỡng Phạt (`shared/stats.ts`, `GameEngine.ts`)
- Trong Hub & Khu An Toàn: No & Khát tự hồi nhẹ mỗi giây (`+1.2 / +1.5`).
- Ngoài thế giới mở & Bí cảnh (khi không bật Ngủ và không có buff miễn đói):
  - **Độ No (`hunger`):** Giảm `0.36/s` (đứng) hoặc `0.68/s` (chạy) `× Race.hungerDrainMult × (1.35 nếu Ban Đêm)`.
  - **Độ Khát (`thirst`):** Giảm `0.88/s × Realm.thirstRateMult × Race.thirstDrainMult × Season.thirstMult × (1.35 nếu Ban Đêm)`.
- **Phạt theo ngưỡng (`shared/stats.ts`):**
  - `hunger < 40%`: Giảm chỉ số chiến đấu nhẹ; `hunger < 20%`: Suy giảm nặng ATK/Speed; `hunger <= 15%`: Rút **`3.5% MaxHP / giây`** kèm cảnh báo `🍖 Đói Lả!`.
  - `thirst < 40%`: Giảm hồi MP & Tốc độ; `thirst < 20%`: Giảm mạnh hồi MP; `thirst <= 15%`: Rút **`4.0% MaxHP / giây`** kèm cảnh báo `💧 Cạn Nước!`.

### 4.2. 5 Bệnh Trạng Môi Trường (`SurvivalAilmentKind`)
| Bệnh Trạng | Vùng / Quái Gây Bệnh | Tác Hại & Khắc Chế |
| :--- | :--- | :--- |
| **`poison` (Trúng Độc)** | Đầm lầy độc (`poison_swamp`), thảo mộc độc | Rút **`2.8% MaxHP/s`** trong `12–16s` ngoài Khu An Toàn. Giải bằng phím `[4]` (Bách Độc Đan / Giải Độc Thủy). |
| **`bleed` (Chảy Máu)** | Rừng rậm, thú ăn thịt sắc nhọn | Rút **`2.8% MaxHP/s`**. Một số Tộc Hệ & Đan Dược miễn nhiễm. |
| **`burn` (Thiêu Đốt)** | Núi lửa (`volcano`), Hoang mạc (`desert_waste`) | Rút **`2.8% MaxHP/s`** + nhiệt độ vùng tăng cao. |
| **`chill` (Hàn Băng)** | Băng nguyên (`glacier`), Biển sâu (`deep_ocean`), Mùa Đông | Không rút DOT trực tiếp nhưng làm giảm tốc độ đánh/chạy & hiệu suất hồi phục. |
| **`miasma` (Ma Khí)** | Ma giới (`demon_realm`), U minh giới (`ghost_nether`) | Rút **`2.8% MaxHP/s`**, tỉ lệ dính tăng cao vào **Ban Đêm (`40%`)** nếu đi lệch khỏi Đường Mòn. |
