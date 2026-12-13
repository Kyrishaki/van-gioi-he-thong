# 01 — Core Loop, Khởi Tạo Nhân Vật, RNG Tiers & Hệ Thống Tiến Trình

> **File nguồn tham chiếu chính:** [`shared/stats.ts`](../../shared/stats.ts), [`shared/bio.ts`](../../shared/bio.ts), [`shared/races.ts`](../../shared/races.ts), [`shared/story.ts`](../../shared/story.ts), [`shared/talents.ts`](../../shared/talents.ts), [`shared/systems.ts`](../../shared/systems.ts), [`shared/systemCheats.ts`](../../shared/systemCheats.ts), [`shared/rngStats.ts`](../../shared/rngStats.ts), [`shared/titles.ts`](../../shared/titles.ts), [`shared/progression.ts`](../../shared/progression.ts), [`client/src/components/CreationScreen.tsx`](../../client/src/components/CreationScreen.tsx).

---

## 1. Kiến Trúc Vòng Lặp Trò Chơi (3-Tier Game Loop)

```mermaid
flowchart LR
    subgraph MICRO["Micro Loop (5–30 Giây)"]
        M1["Di chuyển & Né [Space]"] --> M2["Thẩm Định Quái [Tab]"]
        M2 --> M3["Giữ Ngắm Q/E/R/T & Đánh Thường"]
        M3 --> M4["Bắt Thú [C] / Nhặt Linh Thạch & Đồ"]
        M4 --> M1
    end

    subgraph SESSION["Session Loop (14–45 Phút / 1–3 Ngày Stardew)"]
        S1["06:00 SA: Kiểm tra Thời Tiết & Tưới Linh Điền"] --> S2["Lại gần NPC Sư Phụ/Công Hội nhận Quest"]
        S2 --> S3["Mạo Hiểm Hoang Dã / Bí Cảnh (Cân bằng Đói/Khát/Đêm)"]
        S3 --> S4["Về Thành Rèn/Luyện Đan/Bán Chợ hoặc Đấu PvP"]
        S4 --> S5["Trước 02:00 ĐÊM: Nằm Ngủ (Hack EXP) hoặc Qua Đêm"]
        S5 --> S1
    end

    subgraph MACRO["Macro Loop (Mùa 28 Ngày / Năm / Liên Server)"]
        L1["Mở khóa 7 Giới Vực & Bản Đồ Vùng"] --> L2["Đột Phá Cảnh Giới & Lv 1–9999"]
        L2 --> L3["Nâng Hệ Thống v1.0 → v5.0 (Giải Debuff)"]
        L3 --> L4["Chuyển Chức 6 Nghề + Lập Bang/Thành Trì"]
        L4 --> L5["Săn World Boss / Di Bảo / Đua BXH & Anh Linh"]
        L5 --> L1
    end
```

---

## 2. Quy Trình Khởi Tạo Nhân Vật 4 Bước (`CreationScreen.tsx`)

Tổng thời gian kỳ vọng cho người chơi mới hoàn tất: **60–120 giây**. Cho phép **Admin God Mode** (nếu tài khoản `role === 'admin'`) bật chế độ chọn thủ công toàn bộ để test.

### Bước 1: Đạo Hiệu, Giới Tính, Tuổi Tác, Bối Cảnh & Tộc Hệ
1. **Đạo Hiệu:** `2–24` ký tự Unicode, kiểm tra trùng thời gian thực qua `GET /api/characters/check-name` (`normalizeName` NFC).
2. **Màu Đạo Bào Khởi Đầu:** Chọn màu áo choàng đại diện trên mô hình 3D & BXH.
3. **Giới Tính & Thiên Hướng Thể Chất (`shared/bio.ts` — `GENDER_DEFS`):**
   - **Nam Giới (`male`):** `+6 ATK, +4 VIT, +2 DEF, +6% Công vật lý, +5% HP` nhưng **`-4 AGI, -2 CHA, -3% Né`** (sức mạnh cơ bắp vượt trội, kém khéo léo hơn nữ).
   - **Nữ Giới (`female`):** `+6 AGI, +4 CHA, +3 LUK, +2 SPI, +5% Né/Bạo/Tốc chạy` nhưng **`-4 ATK, -2 VIT, -4% Công vật lý`** (thân pháp, bạo kích & mị lực cao, yếu sức vật lý hơn nam).
4. **Độ Tuổi Ngẫu Nhiên (`15–62 tuổi` — `AGE_STAGES`):**
   - `14–19` (**Thiếu Niên Khí Thịnh**): `+3 AGI, +2 LUK, +4% Tốc, +5% EXP`
   - `20–32` (**Thanh Niên Đỉnh Phong**): `+3 ATK, +3 VIT, +5% HP`
   - `33–49` (**Trung Niên Lão Luyện**): `+3 DEF, +3 CHA, +2 INT, +3% HP`
   - `50–68` (**Lão Tiền Bối Thâm Niên**): `+4 SPI, +4 INT, +8% MP`
5. **Bối Cảnh Xuất Xứ (`70` mẫu, tier `F..SSS`) & Tộc Hệ Bản Địa (`70` tộc, tier `F..SSS`):**
   - Mỗi Tộc Hệ quy định chỉ số cộng/trừ gốc, **Tuyệt Kỹ Bản Mệnh**, vùng lãnh địa được miễn giấy thông hành (`freeZones`) và **kháng/miễn 1 số bệnh trạng sinh tồn** (`survivalBonuses`: `hungerDrainMult`, `thirstDrainMult`, `immuneAilments`).

### Bước 2: Tung 80 Đồng Xu Thuộc Tính (Coin Flip Allocation)
- Phân bổ cho **8 Chỉ Số Gốc** (`atk, def, int, agi, vit, luk, spi, cha`), mỗi chỉ số tung **10 đồng xu** (tổng `80` xu).
- **4 Mặt Xu (`shared/rngStats.ts`):**
  - **Xu Dương (`yang` — 45%):** `+2` điểm
  - **Xu Âm (`yin` — 45%):** `+1` điểm
  - **Xu Thiên Kim (`supreme` — 5%):** `+5` điểm đột phá
  - **Xu Ám Khuyết (`dark` — 5%):** `0` điểm (hoặc `-1`, nhưng có **sàn tối thiểu `6 điểm / chỉ số`** để nhân vật không bị lỗi game không thể khởi đầu).

### Bước 3: Rút 3 Thiên Phú Bẩm Sinh (`105` mẫu) & Xuất Thân Cốt Truyện (`70` mẫu)
- Rút **3 ô Thiên Phú không trùng nhau** từ kho `105` mẫu (`TALENTS` + `talentsExpanded.ts`).
- Thiên Phú tier `F` mang **tật xấu hoặc giảm chỉ số** (ví dụ: mù đường, tay run, hao thể lực), tạo độ khó sinh tồn; tier `S/SSS` mang nội tại cực mạnh (kháng hiệu ứng, tăng mạnh tỉ lệ rớt/EXP/bạo kích).
- Xuất Thân (`70` mẫu) gắn với **Cốt Truyện 5 Chương riêng** (`generatePersonalStoryline`), Linh Thạch/Rương khởi đầu và cộng/trừ chỉ số vĩnh viễn.

### Bước 4: Thức Tỉnh Hệ Thống (`80` Hệ Thống × `9` Archetypes)
Mỗi Hệ Thống được gán vào **1 trong 9 Archetype** trong `shared/systemCheats.ts` với cơ chế chủ động (`Z` / nút Kích Cheat) & bị động riêng:

| Archetype | Ý Nghĩa Gameplay / "Hack Game" Đặc Trưng |
| :--- | :--- |
| `sleep_level` | **Nằm Không Lên Cấp:** Khi bật `🛌 Nằm Ngủ` tự động cộng EXP + Linh Thạch + đột phá chỉ số từng giây **và cả khi tắt game đi ngủ offline** (`OfflineSleepModal` tối đa 24h). |
| `crit_cheat` | **Bách Bội Bạo Kích:** Tích lượt đánh chắc chắn chí mạng & nhân sát thương bội số cực đại. |
| `craft_cheat` | **Thần Tượng Bất Bại:** Tích lượt rèn đồ/luyện đan chắc chắn thành công hoặc nhảy bậc phẩm chất. |
| `economy_cheat` | **Thiên Tài Thương Hội / Tiền Đẻ Ra Tiền:** Hoàn tiền mua bán (`12%–32%`), giảm giá shop, sinh lãi định kỳ. |
| `farm_cheat` | **Thần Nông Đột Biến:** Mở sẵn `10/16` ô ruộng (thay vì `6`), tăng tốc chín & tỉ lệ cây đột biến. |
| `gacha_cheat` | **Thần Quay Vạn Giới:** Giảm phí / tăng xác suất nổ tier hiếm khi mở rương & rút thẻ. |
| `devour_cheat` | **Thôn Phệ Tiến Hóa:** Hút thêm thuộc tính vĩnh viễn hoặc hồi phục khi hạ gục quái/Boss. |
| `time_sim_cheat` | **Bẻ Cong Thời Gian:** Reset toàn bộ hồi chiêu kỹ năng, xóa bệnh trạng, hồi `80% HP/MP` và kéo trời về `06:00 SA`. |
| `execute_cheat` | **Nhất Đao & Ngự Thú 100%:** Tích đòn xuyên giáp 600% hoặc ném Ngự Thú Hoàn bắt thành công 100%. |
| `survival_cheat` | **Sinh Tồn Bất Hoại:** Ban lương khô, nước uống, miễn đói/khát tạm thời hoặc tự hồi sinh lực. |

---

## 3. Phân Tầng RNG & Minh Bạch Thống Kê (`shared/rngStats.ts`)

- Hệ thống tách bạch 7 Tier `F / D / C / B / A / S / SSS`.
- Trọng số được thiết kế lệch xuống đáy để **tier `F` (phế vật) và `D` xuất hiện nhiều (~60%–70% tổng cộng)**, buộc người chơi trải nghiệm khởi đầu sinh tồn gian khổ; **tier `S` & `SSS` rất hiếm (< 3%–5%)** nhưng sở hữu hiệu ứng đổi đời.
- Người chơi có thể mở **Bảng Thống Kê RNG (`RngStatsModal`)** ngay tại màn tạo nhân vật để xem: tổng số lượng từng mục, % ra `F+D`, % ra `S+SSS`, % từng cá thể, và danh sách mẫu.

> **Cần bổ sung ở giai đoạn cân bằng (`M4`):** Hệ thống **Bad-Luck Protection (Pity ẩn theo tài khoản)** nếu một tài khoản tạo liên tiếp nhiều nhân vật thuần `F/D` bị chết sớm, cộng nhẹ trọng số ở lượt khởi tạo tiếp theo (vẫn giữ bản chất hardcore, không bảo hiểm `SSS`).

---

## 4. Công Thức Chỉ Số & Đường Cong Tiến Trình (`shared/stats.ts`)

### 4.1. 8 Chỉ Số Gốc & Công Thức Quy Đổi Phái Sinh (`DerivedStats`)
Tổng điểm mỗi chỉ số = `baseStats + allocatedStats + permBonusStats + Race + Origin + Background + Talents + Title + Equipment + Pet + SkillTree + Buffs`.

| Chỉ Số | Ảnh Hưởng Chính Lên Chỉ Số Chiến Đấu & Sinh Tồn |
| :--- | :--- |
| **`ATK` (Công Kích)** | Tăng Sát Thương Vật Lý (`physAtk`), cộng bonus nếu dùng vũ khí cận chiến. |
| **`DEF` (Phòng Ngự)** | Tăng Giáp & Giảm sát thương nhận vào theo công thức tiệm cận (`def / (def + 120)`), giúp tank quái vượt cấp. |
| **`INT` (Trí Tuệ)** | Tăng Sát Thương Phép (`magicAtk`) & Giảm thời gian hồi chiêu (`CDR`, giới hạn trần `-40%` để giữ nhịp chiến thuật). |
| **`AGI` (Thân Pháp)** | Tăng Tốc độ di chuyển (`moveSpeed`), Tốc độ đánh (`attackSpeed`) và Tỉ lệ Né tránh (`dodge`). |
| **`VIT` (Thể Phách)** | Tăng Máu Tối Đa (`maxHp`) và tốc độ hồi máu (`hpRegen`), trực tiếp kéo dài sinh tồn khi đói/bị độc. |
| **`LUK` (Khí Vận)** | Tăng Tỉ lệ Bạo Kích (`critChance`), Sát thương bạo kích (`critDamage`), tỉ lệ rớt đồ hiếm, mở rương & câu cá hiếm. |
| **`SPI` (Linh Lực)** | Tăng Mana Tối Đa (`maxMp`), hồi Mana (`mpRegen`), giảm tiêu hao Mana kỹ năng và tăng tỉ lệ bắt Thú (`captureBonus`). |
| **`CHA` (Mị Lực)** | Tăng ưu đãi mua/bán thương hội, sức mạnh đệ tử/Linh Thú đồng hành và điều kiện chuyển chức Thương Gia/Ngự Thú Sư. |

### 4.2. Đường Cong Kinh Nghiệm & Giới Hạn Cấp `9,999`
- `MAX_LEVEL = 9999`, `INITIAL_EXP_TO_NEXT = 360`.
- Công thức chuẩn từ `shared/stats.ts`:
  $$\text{ExpToNext}(L) = \text{round}\left(360 + (L - 1) \times 350 + (L - 1)^{2.35} \times 18\right)$$
- Mỗi lần lên 1 cấp nhận: **`+5 Điểm Tự Do (unspentStatPoints)`** và **`+1 Điểm Kỹ Năng (skillPoints)`**.
- **Cảnh Giới Tu Luyện (Realms by Level):** Từng ngưỡng cấp độ mở khóa danh xưng cảnh giới (`Phàm Nhân → Luyện Khí → Trúc Cơ → Kim Đan → Nguyên Anh → Hóa Thần → Độ Kiếp → Tiên Đế...`) và điều kiện đi vào 7 Giới Vực nguy hiểm hơn.

### 4.3. Debuff Hệ Thống Theo Phiên Bản (`v1.0 → v5.0`)
- Hệ thống phẩm chất càng thấp (đặc biệt `F/D`) khi mới khởi tạo mang tối đa **3 Debuff khắc nghiệt**: mất máu khi đứng yên (`standStillDrain`), rút máu liên tục khi chiến đấu (`combatDotPct`), hoặc **thu nợ định kỳ mỗi 15 giây (`debtTickGold`)** — hết tiền sẽ trừ thẳng `6% MaxHP`.
- Cày Điểm Hệ Thống (`systemPoints`) khi farm quái/quest để nâng phiên bản:
  - `v1.0` (`100%` debuff) → `v2.0` → `v3.0` → `v4.0` → **`v5.0` (`0%` debuff — hóa giải hoàn toàn & kích hoạt toàn lực Cheat)**.

---

## 5. Nhiệm Vụ, Cốt Truyện, Danh Hiệu & Tử Nạn Vĩnh Viễn

1. **8 Nhiệm Vụ Tân Thủ (`TUTORIAL_QUESTS`):** Hướng dẫn tuần tự từ di chuyển đánh quái, thẩm định, sử dụng kỹ năng, luyện đan sinh tồn, chế tạo, bắt thú tới nhận nhiệm vụ Công Hội. Thu gọn thành thanh theo dõi nhỏ trên HUD để không choán tầm nhìn.
2. **10 Nhiệm Vụ Ẩn (`HIDDEN_QUESTS`):** Kích hoạt khi người chơi đạt điều kiện bí mật (ví dụ: giết quái vào ban đêm `hq_night_stalker`, hạ đủ 30 quái `hq_slayer_50`, đạt Lv10 hoặc hạ 3 Boss `hq_supreme_awakening`...), trao thưởng lớn và Danh Hiệu hiếm.
3. **Cốt Truyện Riêng 5 Chương:** Gắn chặt với `OriginId` của nhân vật (từ phế vật bị từ hôn, hậu duệ ma tôn đến đọa tiên tái thế), tiến hóa qua giết quái, diệt Boss Giới Vực và khám phá thành trì mới.
4. **18 Danh Hiệu (`TITLES`):** Đạt qua thành tựu hoặc **chuyển chức 6 Nghề** (`title_dai_duoc_su`, `title_than_tuong`, `title_van_thu_vuong`, `title_tai_phu_thuong_nhan`, `title_moc_linh_vuong`, `title_an_si_cau_ca`). Trang bị Danh Hiệu cộng trực tiếp chỉ số hoặc bonus đặc biệt.
5. **Tử Nạn Vĩnh Viễn (Hardcore 1-Life) & Di Sản Anh Linh:**
   - Khi `HP <= 0`: Hệ thống kiểm tra túi đồ có **Bảo Vật Hộ Mệnh (`LIFE_ARTIFACT_IDS`)** hay không; nếu có tự tiêu hủy 1 cái để hồi sinh tại chỗ kèm bất tử ngắn.
   - Nếu không có bảo vật: Nhân vật **tử nạn vĩnh viễn (`isDead = true`)**, dựng **Bia Mộ (`tombstones`)** tại vị trí ngã xuống (người chơi khác có thể thắp hương hoặc loot một phần di vật/vàng rơi), ghi danh vào **Đền Anh Linh**, và cộng **`legacyBonusPct`** cho nhân vật đời sau cùng tài khoản!
   - *Lưu ý thiết kế quan trọng:* Riêng **kiệt sức quá `02:00 ĐÊM`** theo luật Stardew Valley sẽ **KHÔNG gây tử nạn vĩnh viễn**, chỉ bị đội tuần tra giải cứu về Thành Trì và mất tối đa `10%` LT (trần `1,000 LT`).
