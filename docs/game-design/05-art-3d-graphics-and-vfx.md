# 05 — Định Hướng Mỹ Thuật, Đường Ống Đồ Họa 3D, Shaders, VFX & Tối Ưu Hiệu Năng

> **File nguồn tham chiếu chính:** [`client/src/engine/three/ThreeWorldRenderer.ts`](../../client/src/engine/three/ThreeWorldRenderer.ts), [`client/src/engine/three/AlbionShaders.ts`](../../client/src/engine/three/AlbionShaders.ts), [`client/src/engine/three/AlbionMaterials.ts`](../../client/src/engine/three/AlbionMaterials.ts), [`client/src/engine/three/AlbionModels.ts`](../../client/src/engine/three/AlbionModels.ts), [`client/src/engine/VfxSystem.ts`](../../client/src/engine/VfxSystem.ts), [`client/src/engine/Renderer.ts`](../../client/src/engine/Renderer.ts).

---

## 1. Art Bible — Phong Cách Bán Tả Thực Albion / Diablo × Tu Tiên

1. **Bảng Màu Thế Giới (Grounded Earthy Palette):**
   - Mặt đất, đường đá, tường thành và tán cây sử dụng tông **đất/đá trầm ấm, bão hòa vừa** (không neon gắt).
   - Màu bão hòa cao (`#fde047`, `#38bdf8`, `#f43f5e`, `#4cc38a`) **chỉ dành riêng** cho chiêu thức, lõi ma pháp cổng dịch chuyển, vật phẩm rớt và cảnh báo nguy hiểm để mắt người chơi đọc combat tức thì trong `0.2s`.
2. **Tỉ Lệ Không Gian & Hình Khối Điêu Khắc:**
   - Nhân vật cao `~38 units`, giáp vai/ngực vát (`createArmorTorsoGeo`), áo choàng cong bay (`createCurvedCapeGeo`), vũ khí lưỡi kiếm vát cạnh (`createSculptedBladeGeo`), vòng chân chọn mục tiêu mềm (`getSoftSelectionRingTexture`).
   - Kiến trúc Thành Trì không dùng hộp/nón thô: sử dụng **mái đầu hồi (`createGabledRoofGeo`)** có xà gỗ, **mái đình cong 2 tầng (`createPagodaRoofGeo`)**, cổng dịch chuyển **vòm đá `TorusGeometry`**, đài phun nước bát giác khắc la bàn cổ, và **Cơ Quan Rồng/Boss** có cánh màng điêu khắc (`createDragonWingGeo`) + đá tự nhiên (`createOrganicRockGeo`).

---

## 2. Đường Ống Kết Xuất Three.js (`0.187.0`) & Hậu Kỳ

```mermaid
flowchart LR
    A["Scene 3D (FOV 34° Isometric)"] --> B["Directional Sun/Moon Shadow (PCFSoft 2048px, normalBias 1.6)"]
    A --> C["PMREMGenerator IBL + 3-Point + Hearth Light"]
    B --> D["RenderPass"]
    C --> D
    D --> E{"graphicsQuality === 'high'?"}
    E -- "✨ Cao" --> F["UnrealBloomPass (Threshold 0.86 · Strength 0.34 · Radius 0.45)"]
    F --> G["OutputPass (ACESFilmic ToneMapping · Exposure 1.02)"]
    E -- "⚡ Mượt (Mobile/Yếu)" --> H["WebGLRenderer Direct Output"]
    G --> I["Overlay 2D Canvas (Nameplates, Vignette, La Bàn Minimap)"]
    H --> I
```

- **Chế độ dự phòng 2D (`2D Mode`):** Dành cho thiết bị không hỗ trợ WebGL hoặc người chơi thích góc nhìn 2D cổ điển (`Renderer.ts` + `SpriteRenderer.ts`), chuyển đổi tức thời trên HUD không cần tải lại trang.

---

## 3. Thư Viện Shader Tùy Biến (`AlbionShaders.ts`) — Hiện Tại & Nâng Cấp M2

### 3.1. Đã Triển Khai (`onBeforeCompile` + `customProgramCacheKey`)
1. **`applyMacroTerrainShader`:** Pha vân nhiễu động đa tầng theo tọa độ thế giới thực (`modelMatrix * transformed`, hỗ trợ `USE_INSTANCING`), tạo độ ẩm/vũng phản xạ và viền sáng theo hướng mặt trời (`sharedShaderUniforms.uSunDir`) giúp thảm đất rộng `17,200×13,000` không lộ vết lặp tile.
2. **`applyFoliageShader`:** Tạo sóng gió đung đưa tán lá theo `uTime` & chiều cao cục bộ của đỉnh mesh.
3. **`createStylizedWaterMaterial`:** Shader mặt nước hồ hữu cơ (`createOrganicLakeGeo`) và đài phun nước với gợn sóng 2 lớp, viền bọt trắng mép bờ và phản xạ Fresnel theo góc nhìn camera.

### 3.2. Shader Nâng Cấp Cần Bổ Sung ở Milestone M2
| Shader / Hiệu Ứng | Kỹ Thuật Triển Khai Đề Xuất | Giá Trị Trải Nghiệm |
| :--- | :--- | :--- |
| **Occlusion Silhouette (X-Ray)** | Render nhân vật/Boss lần 2 với `depthFunc: THREE.GreaterDepth`, màu viền vàng/đỏ bán trong suốt khi đứng khuất sau tường thành hoặc cây cao | Không bao giờ bị mất dấu nhân vật hay dính chiêu mù trong Thành Trì đông nhà/rừng rậm. |
| **3D Rain / Snow Streaks** | Buffer hạt nghiêng theo hướng gió khi thời tiết `Linh Vũ` hoặc mùa `Đông`, tắt tự động ở chế độ `⚡ Mượt` | Thời tiết Stardew hiện diện sống động ngay trong thế giới 3D, không chỉ là dòng chữ trên HUD. |
| **Ground Projected Skill Decals** | Shader chiếu vòng ngắm `Q/E/R/T` & `telegraphMesh` ôm sát địa hình không bị Z-fighting trên mặt đất | Loại bỏ hiện tượng nhấp nháy mặt phẳng ngắm phép. |

---

## 4. Hệ Thống VFX 3D (`VfxSystem.ts` + Pools trong `ThreeWorldRenderer.ts`)

- **Object Pooling Đã Chuẩn Hóa (Zero-Allocation mỗi frame):**
  - `vfxParticlePool`: `BufferGeometry` cấp phát sẵn `vfxParticleMax = 420` hạt `Points` dùng `AdditiveBlending`.
  - `vfxRingPool`: `40` vòng xung kích mở rộng tái sử dụng.
  - `vfxDecalPool`: `28` ấn ký/rune mặt đất tái sử dụng.
  - `vfxAfterimagePool`: `18` tàn ảnh lướt Dash tái sử dụng.
  - `sharedSphereGeo / OctGeo / RingGeo / PlaneGeo / BoxGeo / ConeGeo / CapsuleGeo`: dùng chung 1 bộ geometry duy nhất cho đạn đạo, drop và linh kiện động.
- **Quy tắc dọn bộ nhớ (`dispose`):** Chuyển vùng (`rebuildStaticZone`) bắt buộc `dispose()` toàn bộ Geometry & Material không chia sẻ của vùng cũ; `disposeMaterialCaches()` giải phóng texture tạo bằng Canvas khi hủy Engine.

---

## 5. Ngân Sách Hiệu Năng & Lộ Trình Tối Ưu WebGL (Performance Budget)

| Chỉ Số Mục Tiêu | PC Browser (`✨ Cao`) | Mobile / Yếu (`⚡ Mượt`) | Biện Pháp Tối Ưu Cần Làm ở M2 |
| :--- | :---: | :---: | :--- |
| **Tốc độ khung hình (FPS)** | `>= 60 FPS` (1080p) | `>= 45–60 FPS` (DPR cap `1.5`) | Tắt Bloom ở `⚡ Mượt`, giảm shadow map `2048 → 1024` trên mobile. |
| **Draw Calls / Frame** | **`<= 250`** | **`<= 140`** | **Gộp `InstancedMesh`** cho cây (`buildOrganicTree`), đá (`buildObstacleProps`), đèn đường và nhà dân cùng vật liệu trong `AlbionModels.ts` / `CitySkyline.ts` (hiện tạo nhiều `Mesh` rời). |
| **Triangles Hiển Thị** | `<= 350,000` | `<= 150,000` | **3-Tier LOD (`THREE.LOD`):** `< 900 units` full chi tiết → `900–1,800 units` giảm sub-mesh/tắt đổ bóng → `> 1,800 units` ẩn hoặc billboard. |
| **Frustum & Distance Culling** | Quái/Cây ngoài tầm nhìn | Bán kính culling chặt hơn `20%` | Culling theo khoảng cách camera trước khi đồng bộ ma trận Rig trong `syncMonsters` & `syncResourceNodes`. |
| **VRAM Texture** | `<= 128 MB` | `<= 64 MB` | Gom các Canvas textures (`stoneWall`, `bark`, `cobble`, `plaster`) vào 1 Texture Atlas hoặc giới hạn `256×256` trên thiết bị `coarse` pointer. |
| **Zero-GC Update Loop** | `0` cấp phát `THREE.Vector3` / `Color` trong `render()` | `0` cấp phát trong `render()` | Dùng scratchpad tái sử dụng (`tmpColorA/B/C`, vector scratch) trong toàn bộ hàm `sync*` & `update*Rig`. |
