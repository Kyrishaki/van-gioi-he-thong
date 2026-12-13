# 02 — Chiến Đấu ARPG, Hitbox, Game Feel & Trí Tuệ Nhân Tạo (AI)

> **File nguồn tham chiếu chính:** [`shared/controls.ts`](../../shared/controls.ts), [`shared/skills.ts`](../../shared/skills.ts), [`shared/skillTree.ts`](../../shared/skillTree.ts), [`shared/alchemy.ts`](../../shared/alchemy.ts), [`shared/monsters.ts`](../../shared/monsters.ts), [`client/src/engine/GameEngine.ts`](../../client/src/engine/GameEngine.ts), [`client/src/components/MobileControls.tsx`](../../client/src/components/MobileControls.tsx).

---

## 1. Hệ Thống Điều Khiển Chuẩn Đa Nền Tảng

### 1.1. PC (Bàn Phím + Chuột) — Chuẩn ARPG Hiện Đại
- **Di chuyển:** `WASD` hoặc phím mũi tên `↑↓←→` (8 hướng chuẩn hóa vector đơn vị để đi chéo không bị nhanh hơn `√2` lần).
- **Lướt (`Space`):** Dash 8 hướng theo phím đang giữ (`computeWasdDashAngle`), không ép lướt theo trỏ chuột giúp né đòn mượt ngay khi đang kiting.
- **Đánh thường (`Chuột Trái`):** Hướng về vị trí con trỏ trong thế giới 3D (`raycaster.intersectPlane` trên mặt đất `Y=0`). Nếu click trực tiếp lên NPC/trạm đứng trong tầm tương tác → tự mở dịch vụ thay vì chém nhầm.
- **Bộ 5 Kỹ Năng (`Q / E / R / T` + Tuyệt Kỹ Hệ Thống `Z`):**
  - Thiết kế cụm phím `Q-E-R-T-Z` bao quanh `WASD`, loại bỏ hoàn toàn kiểu phím `1-2-3-4` khó với khi đang chạy né đòn.
  - **Cơ chế Hold-to-Aim / Release-to-Cast:** Nhấn giữ phím → hiển thị hình chiếu vùng ảnh hưởng 3D trên mặt đất (`SkillAimPreview` theo đúng hình dạng chiêu); **thả phím** để thi triển; nhấn **Chuột Phải hoặc `Esc`** để hủy ngắm không mất Mana/CD.
- **Thẩm Định (`Tab`):** Không tự hiện full thông tin khi rê chuột lên quái! Chỉ người chơi đã học hoặc sở hữu kỹ năng Thẩm Định mới kích hoạt được để soi Cấp bậc (`F..SSS`), ATK/DEF, tỉ lệ bắt gốc và phần thưởng rớt.
- **Tương Tác Duy Nhất (`F`):** Mở trạm NPC, dịch chuyển cổng, hái thảo dược, thu thập dị bảo hoặc bắt đầu câu cá.
- **Thanh Sinh Tồn (`1 / 2 / 3 / 4`):** Tách hẳn xuống dãy số cho các thao tác dùng bình nhanh: `1` Hồi HP, `2` Hồi MP, `3` Ăn/Uống, `4` Giải Độc.
- **Tiện Ích Nhanh:** `C` ném Ngự Thú Hoàn bắt quái, `X` Hồi thành (trừ PvP), `Y` Focus ô Chat Thế Giới.

### 1.2. Mobile Browser Touch (`MobileControls.tsx`)
- **Bên trái:** Floating Virtual Thumbstick có deadzone `12%` và bán kính max `48px` cho di chuyển 360° mượt.
- **Bên phải:** Nút đánh thường lớn (`64×64px`), vòng cung 4 nút kỹ năng `Q/E/R/T` + nút `Z` hỗ trợ **kéo ngón tay từ nút kỹ năng để ngắm hướng** (kéo vào biểu tượng `✕` ở mép để hủy chiêu), nút `Space` Dash, `F` Tương tác (tự sáng lên khi có `nearbyPrompt`), `Tab` Thẩm Định và `C` Bắt thú.
- **Auto-Target Assist (Mobile):** Nếu bấm thả nhanh nút kỹ năng mà không kéo hướng, tự động khóa vào quái/Boss gần nhất trong tầm chiêu (`range * 1.1`).

---

## 2. Đặc Tả Vi Mô "Game Feel" (Micro-Juice — Chuẩn Mục Tiêu Nâng Cấp M1)

Hiện tại `GameEngine.ts` đã có hit flash, screen shake và floating text cơ bản; ở Milestone **M1** cần hoàn thiện chuẩn ARPG cảm giác tay xuất sắc với các thông số cứng sau:

| Cơ Chế Micro-Juice | Thông Số Kỹ Thuật Chuẩn | Mục Đích Cảm Giác Người Chơi |
| :--- | :--- | :--- |
| **Input Buffering** | Cửa sổ đệm **`120ms`** cuối animation đánh/dash | Bấm `Q` hoặc `Space` sớm hơn 0.1s trong lúc đang chém vẫn tung ra ngay lập tức, không bị cảm giác "nuốt nút". |
| **Animation Cancel** | Dash `Space` ngắt được recovery của đòn đánh thường & kỹ năng không khóa cứng | Tạo độ cơ động né đòn Boss thời gian thực kiểu Hades / Albion. |
| **Dash I-Frames** | Miễn nhiễm sát thương trong **`180ms`** đầu của pha Dash (`dashTime`) | Thưởng cho phản xạ né đòn chuẩn khung hình. |
| **Hitstop (Khung Dừng Đòn)** | Đòn thường: `0ms` · Bạo kích: **`35ms`** · Kết liễu Boss/Tuyệt kỹ `Z`: **`75–110ms`** (chỉ đóng băng rig & hit-spark, không dừng HUD) | Tạo "trọng lượng" (weight/impact) rõ rệt khi vũ khí chém trúng mục tiêu. |
| **Directional Shake Decay** | Giật camera theo vector hướng đòn đánh/nổ, tắt dần hàm mũ (`shake *= Math.exp(-16 * dt)`) | Rung đòn chắc tay, không gây chóng mặt khi AOE nhiều mục tiêu. |
| **Knockback & Poise** | Quái thường bị đẩy lùi `14–32 units`; Tinh Anh giảm `50%`; Boss/Dummy miễn đẩy lùi (`Poise 100%`) | Quái có cảm giác bị va đập vật lý thật, Boss vẫn uy nghiêm đứng vững. |
| **Damage Number Clustering** | Số sát thương bay parabol ngẫu nhiên góc `±25°`, chữ to hơn `1.35x` khi **Bạo Kích / Bách Bội**, gom nhóm nếu >8 hit/giây cùng 1 quái | Không bị chồng chéo chữ gây mù màn hình khi xả chiêu AOE đa hit. |
| **Skill Telegraph Clarity** | Hiển thị mặt đất rõ viền ngoài (fill opacity `0.16`, border `0.78`) trước khi nổ chiêu từ `0.45s–1.4s` cho cả người chơi và Boss | Biết chính xác 1px nào an toàn để lách ra. |

---

## 3. Pipeline Sát Thương, Mana & Hồi Chiêu Sinh Tồn

### 3.1. Cân Bằng Mana & Cooldown (`shared/alchemy.ts`)
- Mọi kỹ năng chiến đấu đều phải cân nhắc tài nguyên để **Nghề Luyện Đan / Tụ Khí Đan** giữ vai trò sống còn:
  - `SKILL_MP_SURVIVAL_MULT = 1.85` → `effectiveMp = max(8, round(baseMp * 1.85 * mpCostMult))`
  - `SKILL_CD_SURVIVAL_MULT = 2.15` → `effectiveCd = max(1.8, baseCd * 2.15 * rankCdMult * (1 - clamp(cdr, -0.4, 0.4)))`
  - Tuyệt kỹ Hệ Thống `Z`: `SYSTEM_ACTIVE_MP_MULT = 1.65`, `SYSTEM_ACTIVE_CD_MULT = 2.0` (tối thiểu `8.0s`).

### 3.2. Thứ Tự Tính Sát Thương (Damage Pipeline)
1. **Kiểm tra Né / Bất Tử:** Nếu mục tiêu đang Dash i-frame hoặc còn `shieldUntil` (bất tử) → trả `0 DMG` + chữ `NÉ` / `MIỄN`.
2. **Tính Sát Thương Thô:**
   $$\text{RawDmg} = (\text{Stat} \times \text{SkillRatio} + \text{FlatSkill}) \times (1 + \text{WeaponBonus}) \times \text{MasteryMult}$$
   (Vũ khí `melee` ưu tiên `physAtk`, `ranged/staff` ưu tiên `magicAtk`, kỹ năng lai cộng tỷ lệ hai nguồn).
3. **Giáp & Xuyên Giáp (`DEF Mitigation`):**
   $$\text{EffectiveDef} = \max(0, \text{TargetDef} \times (1 - \text{ArmorPenPct}))$$
   $$\text{Mitigated} = \text{RawDmg} \times \frac{120}{120 + \text{EffectiveDef}}$$
4. **Bạo Kích & Hệ Thống Bách Bội (`crit_cheat`):**
   - Tỉ lệ bạo kích cơ bản từ `LUK` + Trang bị + Thiên phú; nếu còn stack `cheatHundredCritCharges` → **100% Crit** với bội số ngẫu nhiên từ `rollHundredCritMultiplier`.
5. **Khiên Hấp Thụ (`Shield`), Hút Máu (`Lifesteal`), Phản Đòn (`Reflect`):**
   - Trừ vào `shieldHp` trước; phần tràn mới trừ vào `HP`.
   - Hút máu tính trên **sát thương thực tế gây lên HP** (giảm `50%` hiệu quả lên Boss để tránh bất tử đứng tank).
6. **Gắn Hiệu Ứng Khống Chế (CC & DOT):**
   - `stun`, `slow`, `burn`, `poison`, `bleed`.
   - **Diminishing Returns (M1 Target):** Boss/PvP chịu `stun` liên tiếp trong `10s` giảm thời gian còn `50% → 25% → miễn nhiễm 6s` để chống khóa chết vô hạn.

### 3.3. 12 Hình Dạng Kỹ Năng (`SkillBehavior` — `shared/skills.ts`)
| `SkillBehavior` | Cách Hoạt Động & Aim Preview |
| :--- | :--- |
| `melee_arc` | Quét hình quạt trước hướng ngắm (hiện cung tròn góc `arcDeg`). |
| `projectile` / `multi_shot` | Bắn 1 hoặc nhiều đạn đạo (`fan` / `lines`) theo hướng ngắm; có thể xuyên hoặc nổ khi chạm mục tiêu. |
| `aoe_cursor` | Đặt vòng phép tại con trỏ (kẹp trong `range` tối đa), gây sát thương tức thì hoặc vùng DOT theo thời gian. |
| `aoe_self` | Vòng xung kích nổ xung quanh tâm nhân vật. |
| `dash_strike` | Vẽ dải băng đường lướt + vòng nổ tại điểm đáp (`dash_aoe`). |
| `blink` | Dịch chuyển tức thời vượt địa hình ngắn tới con trỏ (kiểm tra va chạm tường không kẹt). |
| `shield_reflect` | Bật hộ thuẫn hấp thụ sát thương + phản đòn cận chiến. |
| `summon_minion` / `turret` | Triệu hồi đệ tử di chuyển đánh thay hoặc pháp trận/pháo đài đứng yên bắn phụ. |
| `formation` | Khắc trận pháp cố định trên mặt đất tăng buff đồng đội / debuff kẻ địch bên trong. |
| `buff_pets` | Cường hóa toàn bộ Linh Thú đang xuất trận (tốc đánh, ATK, hồi máu). |

### 3.4. Hệ Thống Cây Kỹ Năng 5 Nhánh (`25` Nodes — `shared/skillTree.ts`) & Tinh Thông
- Người chơi tiêu `skillPoints` (`+1 / cấp`) vào 5 nhánh chiến thuật (Võ Đạo, Linh Pháp, Thân Pháp, Ngự Thú/Sinh Tồn, Hệ Thống), hỗ trợ tẩy điểm lại theo điều kiện quy định.
- **Kỹ Năng Tinh Thông (`skillMastery`):** Chiêu càng dùng nhiều lần trong chiến đấu tăng cấp độ thuần thục → giảm nhẹ Mana, tăng sát thương hoặc mở rộng nhẹ phạm vi.

---

## 4. Cơ Chế Thẩm Định (`Tab`) & Ngự Thú (`C`)

1. **Kỹ Năng Thẩm Định (`Tab`):**
   - Quái ngoài map ban đầu **chỉ hiện Tên cơ bản & thanh HP nếu đã mất máu** (quái thường đầy máu được giữ sạch tên để không rối màn hình).
   - Khi nhấn **`Tab`**: Kiểm tra nhân vật có mở khóa kỹ năng `Thẩm Định` (`hasAppraisalSkill`) không; nếu có, quét mục tiêu gần con trỏ nhất, ghi vào `appraisedMonsterUids`, bật bảng **Thẩm Định Chi Tiết** trên HUD (Rank `F..SSS`, `Lv`, `ATK/DEF`, tỉ lệ bắt gốc, EXP/LT rớt dự kiến, trạng thái hiệu ứng).
2. **Thu Phục Linh Thú (`C` — Ngự Thú Hoàn):**
   - Yêu cầu mở khả năng Ngự Thú (`tamer` / Thiên phú / Hệ Thống tương ứng).
   - Quái phải còn máu thấp (HP thấp tăng mạnh tỉ lệ bắt), không phải NPC/Mộc Nhân.
   - Tỉ lệ bắt = `min(0.95, baseRate * (1 + (1 - hpRatio) * 1.8) * orbMult * (1 + spiBonus + tamerBonus))` (hoặc `100%` nếu tiêu hao `cheatExecuteCharges` của hệ thống đặc biệt).
   - Linh Thú bắt được (`PetInstance`) tham chiến tự động bên cạnh chủ (`SimAllyUnit` AI tự tìm quái trong `450 units` quanh chủ, có thể đặt tên, cho ăn/tiến hóa tại Sư Phụ/Ngự Thú Sư).

---

## 5. Trí Tuệ Nhân Tạo (AI) Quái Vật (`305` Loài), Boss & PvP

### 5.1. State Machine Quái Vật & Quái Đánh Xa / Húc / Tự Nổ

```mermaid
stateDiagram-v2
    [*] --> Idle: Spawn tại tọa độ hợp lệ
    Idle --> Patrol: Sau 2–4s nghỉ (lang thang trong 180 units)
    Idle --> Alert: Người chơi lọt aggroDist (620 ngày / 760 đêm)
    Patrol --> Alert: Phát hiện người chơi (ngoài Safe Zone)
    Alert --> Chase: Quay mặt & di chuyển tiếp cận tầm đánh
    Chase --> Telegraph: Trong attackRange & hết cooldown (0.45–1.1s chuẩn bị)
    Telegraph --> Attack: Tung đòn (melee / projectile / charger dash / exploder)
    Attack --> Recover: Delay hậu chiêu theo attackCooldown
    Recover --> Chase: Tiếp tục truy đuổi
    Chase --> Leash: Xa điểm spawn > leashRange hoặc chủ vào Safe Zone
    Leash --> Idle: Chạy về vị trí gốc & hồi đầy HP
```

### 5.2. 4 Hành Vi Quái & Cơ Chế Đặc Biệt
1. **`melee`:** Áp sát tầm gần đánh thường.
2. **`ranged` (Ma / Hư Không / Pháp sư):** Giữ khoảng cách tối ưu (`~280–360 units`), lùi nhẹ nếu người chơi áp sát quá gần, bắn đạn có thể né bằng Dash.
3. **`charger` (Dã thú / Yêu lang húc):** Dừng `0.65s`, vẽ **vạch đỏ Telegraph dài (`1.35×11` scale)** trước mặt (`AlbionModels.ts` `telegraphMesh`), sau đó lao tốc độ cao theo đường thẳng.
4. **`exploder`:** Lao thẳng về phía người chơi, nhấp nháy lõi sáng rồi tự hủy gây sát thương AOE sau `0.8s` cảnh báo.

### 5.3. Quy Tắc Đêm, Tinh Anh, Thủ Lĩnh & World Boss
- **Ban Đêm (`20:00–02:00` theo chuẩn Stardew):** Tầm phát hiện tăng `620 → 760`, tốc độ di chuyển `×1.18`, giảm hồi chiêu xuống `0.85x`, quái spawn mới nhận **`+45% ATK`**, **`+30% HP`**, tăng xác suất gắn bệnh trạng từ `28% → 40%`, và thưởng EXP/vàng **`×1.25`**.
- **Tinh Anh (`[Tinh Anh]`) & Thủ Lĩnh (`[Thủ Lĩnh]`):** HP `×1.55 / ×2.5`, ATK `×1.3 / ×1.5`, có kỹ năng đặc biệt đa pha khi HP tụt dưới `50%` (gọi đệ hoặc nổ vòng rune).
- **World Boss Server (`routes/worldBoss.ts`):** Toàn server cùng đánh 1 Boss chia sẻ HP qua API/WS, ghi nhận `topDamager`, thưởng chia theo bảng xếp hạng sát thương.
- **PvP (`Đài Luận Võ`): Shadow PvP & Live PvP:**
  - *Shadow PvP:* Đấu với bản sao dữ liệu của người chơi thật trong BXH (AI tự thả chiêu theo cooldown).
  - *Live PvP (`ws/pvpRoom.ts`):* Ghép cặp thời gian thực 1v1, vô hiệu hóa phím Hồi thành `X` và không mất mạng vĩnh viễn khi kết thúc luận võ.
