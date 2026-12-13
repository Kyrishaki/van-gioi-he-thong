# 04 — Kinh Tế Khắc Khe, 6 Nghề Đời Sống, NPC Tương Tác & Hệ Thống MMO

> **File nguồn tham chiếu chính:** [`shared/economyConfig.ts`](../../shared/economyConfig.ts), [`shared/worldInteraction.ts`](../../shared/worldInteraction.ts), [`shared/professions.ts`](../../shared/professions.ts), [`shared/fishing.ts`](../../shared/fishing.ts), [`shared/alchemy.ts`](../../shared/alchemy.ts), [`server/src/economy.ts`](../../server/src/economy.ts), [`server/src/routes/social.ts`](../../server/src/routes/social.ts), [`server/src/routes/market.ts`](../../server/src/routes/market.ts).

---

## 1. Mô Hình Kinh Tế Khắc Khe (`shared/economyConfig.ts`)

Mục tiêu: Giữ **Linh Thạch (LT)** thực sự khan hiếm ở giai đoạn đầu & giữa game, ngăn lạm phát nhờ bộ **Faucet/Sink** chặt chẽ và 3 tầng mệnh giá.

### 1.1. Quy Đổi 3 Tầng Tiền Tệ (`formatSpiritStones`)
- Toàn bộ lưu trữ dùng đơn vị **Hạ Phẩm (`gold`)**.
- **`1` Linh Thạch Trung Phẩm** = **`1,000` Hạ Phẩm**
- **`1` Linh Thạch Thượng Phẩm** = **`100,000` Hạ Phẩm**

### 1.2. Bảng Hằng Số Faucet (Nguồn Vào) & Sink (Nguồn Rút)
| Hằng Số / Thông Số | Giá Trị | Vai Trò Cân Bằng Kinh Tế |
| :--- | :---: | :--- |
| `STARTER_BASE_GOLD` | `25 LT` | Vốn khởi đầu siêu ít (chỉ hơn chút nếu Xuất Thân giàu), bắt buộc farm/làm nghề. |
| `MONSTER_GOLD_MULT` | `0.42` | Tiền quái rớt bị siết còn `42%` chuẩn thông thường. |
| `QUEST_GOLD_MULT` / `DUNGEON` / `CHEST` / `CHEAT` | `0.55` / `0.50` / `0.45` / `0.45` | Không có nguồn nào in tiền dễ dãi để phá giá chợ người chơi. |
| `NPC_BUY_MARKUP` | `1.45` | Mua từ NPC đắt **`+45%`** so với giá niêm yết gốc. |
| `NPC_SELL_RATIO` / `JUNK_SELL_RATIO` | `0.35` / `0.25` | Bán đồ cho NPC chỉ thu lại `35%` (đồ rác `25%`), khuyến khích **đấu giá/giao dịch giữa người chơi**. |
| `SYSTEM_OFFICIAL_TAX_RATE` | `15%` | Bán qua Thương Hội chính thức bị khấu trừ `15%` thuế. |
| `AUCTION_LISTING_FEE_RATE` / `AUCTION_SALES_TAX_RATE` | `5%` (tối thiểu `10 LT`) / `15%` | Phí niêm yết & thuế bán Đấu Giá rút tiền lưu thông khỏi server. |
| `BLACK_MARKET_PATROL_FINE_RATE` | `55%` | Chợ Đen có hàng hiếm/rẻ hơn, nhưng nếu không phải **Thương Gia (`merchant`)** rất dễ bị Tuần Tra tịch thu/phạt nặng **`55%`**. |
| `CRAFT_FEE_MULT` | `1.55` | Chi phí công rèn/luyện đan cao (`×1.55`), tạo giá trị cho nguyên liệu tự kiếm & nghề. |
| `RECALL_FEE` & Teleport Fee | `30 LT` / `35 + 25×threat` | Dùng `[X]` Hồi thành mất `30 LT`; Dịch chuyển cổng tốn phí theo độ nguy hiểm vùng (Bí cảnh `40 + 12×tầng`). |
| `DUNGEON_ENTRY_FEES` | `30 / 60 / 110 / 180 / 270 / 380 / 520 LT` | Vé vào Phó Bản từ `F` tới `SSS` tạo sink ổn định khi farm trang bị cao. |

---

## 2. Cơ Chế Tương Tác Thế Giới Thật (`shared/worldInteraction.ts`)

> **Quy tắc cốt lõi:** Không cho mở tự do Rèn, Học Chiêu, Chuyển Chức, Nhận Nhiệm Vụ, Trồng Trọt hay Giao Dịch ở giữa đồng không mông quạnh! Mọi dịch vụ đều **gắn chặt vào không gian 3D**.

- **2 Nguồn Kích Hoạt Hợp Lệ:**
  1. **Lại gần NPC / Công Trình tại Thành Trì (`evaluateNearbyServices`):** Trong bán kính `station.radius + 75` tại Hub hoặc Thành Trì thế giới mở do người chơi/NPC dựng (`playerCities`).
  2. **Đứng cạnh Người Chơi Khác sở hữu Nghề Tương Ứng (`onlinePlayers`):** Ví dụ đứng cạnh người chơi là **Thợ Rèn (`blacksmith`)** → mở được Lò Rèn ngay ngoài dã ngoại; đứng cạnh **Dược Sư (`alchemist`)** → luyện đan; **Thương Gia (`merchant`)** → mở chợ; **Linh Nông (`botanist`)** → chăm Linh Điền; **Ngự Thú Sư (`tamer`)** → tiến hóa Linh Thú; **Cao Thủ `Lv >= 10` hoặc Sư Phụ** → bái sư/học kỹ năng.
- **Phím tắt thông minh:** Khi đứng gần dịch vụ, nút trên HUD chuyển màu **xanh ngọc (`#4cc38a`)** báo hiệu khả dụng và hiển thị prompt **`[F]`** ở chân màn hình; nếu cố mở từ menu khi đứng xa → hiện `lockedHint` chỉ rõ phải tìm NPC nào hoặc người chơi nghề nào.

---

## 3. Đặc Tả 6 Nghề Đời Sống (`shared/professions.ts`)

Mỗi Nghề yêu cầu **ngưỡng 2 Chỉ Số Cơ Bản phù hợp** mới được chuyển chức tại Sư Phụ (`checkProfessionRequirement`), mở Danh Hiệu riêng (`titleGrantId`) và cung cấp dịch vụ cho đồng đội đứng cạnh.

| Nghề | Điều Kiện Chỉ Số | Bonus Nội Tại & Danh Hiệu | Vòng Lặp Gameplay Chi Tiết |
| :--- | :---: | :--- | :--- |
| **⚗️ Luyện Đan / Dược Sư (`alchemist`)** | `INT ≥ 16`, `SPI ≥ 16` | `+10% MP`, `+1.5 MP/s`, `+1` bậc phẩm chất luyện đan (*Đại Dược Sư*) | Thu thập thảo dược, nước suối, nội đan; chế **`13` công thức** Potion/Pill sinh tồn (`pot_hp_small`, `pot_mp_small`, `pot_detox`, thuốc bổ...). Phẩm chất roll từ Hạ phẩm tới Tuyệt phẩm (`rollAlchemyQuality`). |
| **⚒️ Thợ Rèn Thần Binh (`blacksmith`)** | `ATK ≥ 18`, `VIT ≥ 15` | `+8% Công vật lý`, `+6% DEF`, `+1` bậc hiếm rèn vũ khí (*Thần Tượng*) | Khai thác quặng trong Open-World; Rèn trang bị mới, **Cường Hóa (`+enhanceLevel`)**, Tẩy Luyện chỉ số, hoặc nâng cấp Cần Câu cùng Ngư Ông. |
| **🐾 Ngự Thú Sư (`tamer`)** | `SPI ≥ 15`, `CHA ≥ 15` | `+15%` tỉ lệ bắt quái, `+15%` sức mạnh Linh Thú (*Vạn Thú Vương*) | Chế/dùng Ngự Thú Hoàn `[C]` bắt quái ngoài thế giới; bồi dưỡng, đổi tên và tiến hóa Linh Thú thành trợ thủ chiến đấu AI. |
| **💰 Thương Gia Chợ Đen (`merchant`)** | `CHA ≥ 16`, `LUK ≥ 14` | `+15%` giá bán, `-8%` giá mua, `+12%` vàng rơi, **thông hành Chợ Đen** (*Tài Phú Thương Nhân*) | Giao thương xuyên thành trì, né phạt 55% của tuần tra Chợ Đen, hưởng chiết khấu buôn chênh lệch giá giữa Chợ Thành Trì người chơi & Thương Hội. |
| **🌿 Linh Nông Thảo Sư (`botanist`)** | `SPI ≥ 14`, `VIT ≥ 14` | `+25%` tốc độ trồng cây, `+12%` tỉ lệ đột biến, **mở khóa gieo hạt giống hiếm+** (*Mộc Linh Vương*) | Canh tác trên `16` ô Linh Điền (`6` ô mở đầu, `10` ô nếu `farm_god`): cày/gieo hạt `rare..mythic`, bắt buộc **tưới nước** (`watered` mới lớn, hoặc chờ mưa `Linh Vũ`), bón phân kích đột biến. Kết hợp **chu kỳ Stardew qua đêm** để đẩy nhanh thu hoạch! |
| **🎣 Ngư Ông Hải Vực (`angler`)** | `AGI ≥ 15`, `LUK ≥ 15` | `+6%` Bạo kích, `+8%` Né tránh (*Ẩn Sĩ Câu Cá*) | **Bắt buộc đứng bên cạnh Hồ nước hoặc Biển (`waterKind`)** mới quăng cần được (`evaluateFishingLocation`). Sở hữu **minigame giữ thanh lực kéo cá** (`FishingPanel.tsx`) với **16 loài cá** chia theo độ sâu/vùng, mồi câu & 7 bậc Cần Câu (`F..SSS`). |

---

## 4. Các Hệ Thống Xã Hội & MMO (`routes/social.ts`, `ws/hub.ts`)

1. **Bang Hội (`guilds`, `guild_members`):** Tạo bang, gia nhập/rời bang, phân quyền chức vụ, đóng góp Linh Thạch xây dựng quỹ bang, mở buff chung.
2. **Xây Dựng Thành Trì Riêng & Chợ Thành (`player_cities`, `city_market_items`):**
   - Người chơi / Bang hội dựng Thành Trì ngay trên bản đồ thế giới mở (`x, y, zone`).
   - Nâng cấp cấp độ thành (`walls`), cấu hình thuế suất/tên thành, bày bán vật phẩm tại **Chợ Thành Trì riêng**, và có cơ chế **Công Thành / Chiếm Thành (`takeover`)** tranh đoạt lãnh địa.
3. **Áp Tiêu Liên Thành (`caravan`):**
   - Nhận nhiệm vụ hộ tống **Xe Tiêu 3D** di chuyển từ thành A đến thành B; dọc đường kích hoạt **Đạo Tặc phục kích định kỳ (`caravanAmbushTimer`)**, người chơi phải bảo vệ HP Xe Tiêu về đích an toàn để nhận thưởng lớn.
4. **Tổ Đội (`parties`), Chợ Đấu Giá (`market_listings`), Hộp Thư (`mailbox`), Chat Thế Giới (`[Y]`) & BXH (`leaderboard`):**
   - Nhắn tin toàn server qua WebSocket (`hub:chat`), nhìn thấy người chơi khác di chuyển thời gian thực trong cùng vùng (`hub:players` tick `150ms`), nhận đồ bán đấu giá & phần thưởng qua Hộp Thư.
5. **Sự Kiện Thế Giới Hàng Ngày (`world_events`) & World Boss (`worldBoss.ts`):**
   - Tự động sinh **Dị Bảo (World Relic)** kèm cột sáng khổng lồ trên bản đồ; kẻ nhặt được kích hoạt trạng thái **Mang Dị Bảo (`relicCarrierUntil`)** phát sáng, phải sống sót chạy về Thành Trì trong thời hạn để nhận **`+300 LT`** & phần thưởng hiếm!
