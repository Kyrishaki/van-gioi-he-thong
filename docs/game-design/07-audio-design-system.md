# 07 — Hệ Thống Thiết Kế Âm Thanh Đa Kênh (Multi-Bus WebAudio Engine)

> **Hiện trạng (`client/src/audio/sfx.ts` — 94 dòng):** Chỉ có `SoundEngine` đơn lẻ tổng hợp oscillator trực tiếp ra `ctx.destination` cho ~16 sự kiện (`playCoinFlip`, `playSlash`, `playLevelUp`...), chưa có nhạc nền (BGM), chưa có âm thanh môi trường theo vùng/thời tiết, chưa có bus phân tách và chưa có polyphony limit.  
> **Mục tiêu nâng cấp (Milestone M3):** Kiến trúc **5-Bus Procedural + Sample-Hybrid WebAudio Engine** giữ nguyên phong cách gọn nhẹ không nặng dung lượng tải trang Web/Mobile.

---

## 1. Kiến Trúc Routing 5 Bus & Auto-Ducking

```mermaid
flowchart LR
    BGM["BGM Layer (Adaptive Music)"] --> B_BGM["GainNode: bgmBus (0.0–1.0)"]
    AMB["Ambience Layer (Biome + Weather + Night)"] --> B_AMB["GainNode: ambienceBus (0.0–1.0)"]
    CMB["Combat SFX (Skill, Hit, Footstep)"] --> B_CMB["GainNode: combatBus (0.0–1.0)"]
    UI["UI & System SFX (Ding, Coin, Error)"] --> B_UI["GainNode: uiBus (0.0–1.0)"]

    B_BGM --> DUCK["Auto-Ducking Gain (Boss Roar / LevelUp -6dB)"]
    B_AMB --> DUCK
    DUCK --> COMP["DynamicsCompressorNode (Chống rè clipping)"]
    B_CMB --> COMP
    B_UI --> COMP
    COMP --> MASTER["GainNode: masterBus + Global Mute"] --> OUT["ctx.destination"]
```

### Quy Tắc Kỹ Thuật Web/Mobile Audio
1. **Browser Autoplay Unlock:** Tự động gọi `ctx.resume()` ngay tại pointerdown / keydown đầu tiên ở màn hình Đăng Nhập hoặc Chọn Nhân Vật.
2. **Điều chỉnh âm lượng độc lập & Lưu LocalStorage:** `master`, `bgm`, `ambience`, `combat`, `ui` (mặc định `bgm = 0.45`, `ambience = 0.35`, `combat = 0.75`, `ui = 0.70`).
3. **Auto-Ducking:** Khi phát `playLevelUp`, `playSupremeCoin` hoặc `boss_roar`, `duckGain` tự hạ xuống **`0.5` (`-6 dB`)** trong `150ms` rồi nhả về `1.0` trong `900ms`.
4. **Polyphony Cap & Cooldown Throttle:** Giới hạn tối đa **`16` giọng đồng thời**; cùng 1 loại âm (`hit`, `footstep`) cách nhau tối thiểu **`55ms`** và ngẫu nhiên hóa cao độ **Pitch Jitter `±6%`** để tránh hiệu ứng "tiếng súng máy" chói tai khi AOE 20 con quái cùng lúc.

---

## 2. Nhạc Nền Thích Ứng (Adaptive BGM State Matrix)

Chuyển trạng thái bằng **`linearRampToValueAtTime` Crossfade `1.5 giây`** (tổng hợp pentatonic Á Đông + hòa âm atmospheric để giữ bundle nhẹ < 50 KB nếu không load MP3 ngoài):

| Trạng Thái Thế Giới | Nhịp Độ (BPM) & Nhạc Cụ Chủ Đạo | Điều Kiện Kích Hoạt |
| :--- | :--- | :--- |
| **`HUB_DAY`** | `84 BPM` · Đàn tranh/Cổ cầm + Sáo trúc nhẹ, hợp âm ấm | Đứng tại `hub` hoặc Thành Trì từ `06:00 → 19:50`. |
| **`HUB_NIGHT`** | `68 BPM` · Tiếng chuông gió + dây gảy chậm thư thái | Đứng tại `hub` từ `20:00 → 02:00`. |
| **`EXPLORE_CALM`** | `92 BPM` · Pad khí quyển + bộ gõ gỗ nhẹ theo mùa (`Xuân/Hạ/Thu/Đông`) | Open-World ngoài vùng chiến đấu (`không có quái aggro`). |
| **`COMBAT_SKIRMISH`** | `124 BPM` · Thêm lớp trống chiến (Taiko/Bass synth) | Có `>= 1` quái truy đuổi hoặc vừa gây/nhận sát thương trong `6s`. |
| **`BOSS_DUEL / WORLD_BOSS`** | `144 BPM` · Bộ đồng trầm + arpeggio căng thẳng | Giao tranh Thủ Lĩnh / World Boss / Phá Sóng cuối Dungeon / PvP. |
| **`SLEEP_AMBIENT`** | `56 BPM` · Sóng sine êm dịu sâu lắng (nền cực nhỏ) | Khi bật chế độ `🛌 Nằm Ngủ`. |

---

## 3. Âm Thanh Môi Trường (Biome & Weather Ambience)

| Nguồn Môi Trường | Âm Thanh Thiết Kế (Layered Noise + Filters) |
| :--- | :--- |
| **Vạn Giới Thành (`hub`)** | Tiếng nước đài phun bát giác (Bandpass pink noise), xì xào phiên chợ xa, tiếng búa lò rèn gõ nhịp đều khi lại gần khu `craft`. |
| **Rừng Rậm Ban Ngày / Đêm** | Tiếng gió qua tán lá (LFO filter sweep) + chim hót ngẫu nhiên ban ngày; chuyển sang tiếng dế/cú đêm sau `20:00`. |
| **Bờ Hồ / Biển Sâu** | Sóng vỗ nhịp sin `0.2 Hz` + bọt nước khi đứng gần tọa độ `waterKind` câu cá. |
| **Núi Lửa / Ma Giới** | Tiếng ù tần số thấp `55 Hz` + tiếng lửa/tro nổ lách tách. |
| **Thời Tiết `Linh Vũ` (Mưa)** | Lớp mưa nhẹ toàn cảnh (`1.2–4 kHz` filtered white noise) + sấm xa ngẫu nhiên nếu `Linh Khí Bạo Phát`. |
| **Mùa Đông / Băng Nguyên** | Tiếng gió rít lạnh tần số cao dịu (`Highpass + resonant sweep`). |

---

## 4. Ma Trận 50+ Sự Kiện SFX Toàn Game

| Nhóm | Danh Sách Sự Kiện SFX Chi Tiết | Đặc Điểm Âm Thanh |
| :--- | :--- | :--- |
| **Di Chuyển (`Footsteps`)** | `step_stone` (Thành/Đá), `step_grass` (Cỏ), `step_mud` (Đầm lầy), `step_water` (Lội nông), `step_snow` (Tuyết), `dash_whoosh` (`Space`) | Ngắn `35–60ms`, đồng bộ pha bước `walkPhase`, pitch jitter `±8%`. |
| **Chiến Đấu Cơ Bản** | `swing_melee`, `swing_ranged`, `swing_staff`, `hit_flesh`, `hit_armor`, `hit_crit`, `dodge_whoosh`, `shield_block`, `shield_break`, `parry_clang` | Tách rõ âm đánh trượt (gió), đánh trúng giáp (kim loại) và Bách Bội Bạo Kích (sub-bass + chime sắc). |
| **Kỹ Năng Nguyên Tố (`Q/E/R/T/Z`)** | `skill_aim_hold`, `skill_aim_cancel`, `cast_fire`, `cast_ice`, `cast_lightning`, `cast_void`, `cast_heal`, `cast_summon`, `system_ultimate_z`, `turret_fire` | Rải từng lớp theo tag nguyên tố kỹ năng. |
| **Quái & Boss** | `mob_aggro`, `charger_telegraph`, `exploder_fuse_tick`, `exploder_boom`, `boss_roar`, `boss_phase2`, `mob_death`, `tombstone_drop` | Âm cảnh báo rõ ràng giúp người chơi phản xạ né đòn bằng tai. |
| **Thời Gian Stardew & Sinh Tồn** | `clock_dawn_rooster` (`06:00`), `clock_midnight_chime` (`00:00`), `clock_urgent_heartbeat` (`01:00`), `passout_faint` (`02:00`), `drink_potion`, `eat_food`, `detox_cleanse`, `ailment_proc`, `stomach_growl` | Chime chuông đồng hồ đặc trưng khi sang `00:00` và `01:00`. |
| **6 Nghề Đời Sống** | `forge_hammer`, `forge_success`, `forge_fail`, `alchemy_bubble`, `alchemy_complete`, `fish_cast`, `fish_splash_bite`, `fish_reel_tick`, `fish_caught`, `fish_escaped`, `farm_till`, `farm_water`, `farm_harvest`, `mine_pickaxe`, `herb_gather` | Đồng bộ từng thao tác minigame câu cá, rèn và chăm ruộng. |
| **Kinh Tế, RNG & UI** | `ui_hover_subtle`, `ui_click`, `ui_modal_open`, `ui_modal_close`, `ui_locked_error`, `coin_flip`, `coin_supreme`, `card_reveal`, `system_ding`, `trade_gold`, `auction_bid`, `mail_notify`, `quest_complete`, `level_up`, `sleep_lullaby` | Âm lượng `uiBus` thanh mảnh, rõ nét, không chói tai. |
