# Bàn giao Vạn Giới Hệ Thống cho AI agent tiếp theo

Cập nhật ngày 13/12/2026. Tài liệu này có thể gửi riêng. Nếu có cả gói tài liệu, hãy đọc tệp này trước MASTER_PROMPT.md vì một số nhận xét cũ đã được xử lý.

## Yêu cầu gửi cho agent

Hãy tiếp tục phát triển game nhập vai thế giới mở Vạn Giới Hệ Thống trên mã nguồn hiện có. Trao đổi bằng tiếng Việt. Trước khi sửa, hãy kiểm tra trạng thái Git, đọc mã và chạy bản hiện tại. Giữ các thay đổi dở dang và dữ liệu người chơi. Khi được giao triển khai, hãy sửa trực tiếp, chạy thử và báo lại bằng chứng, giới hạn còn lại và cách trải nghiệm tính năng.

**Ưu tiên của người chơi là thế giới rộng, thành trì chân thực và nhộn nhịp, mỗi chuyến đi có điều mới.** Ngẫu nhiên cần tạo ra lựa chọn có ý nghĩa. Giữ địa hình, nhà và đường đi ổn định khi quay lại cùng mã bản đồ. Quái hồi rất chậm để người chơi chủ động đi xa thành farm.

Vòng chơi mong muốn là vào phố chợ → hỏi đường trong nhà → chuẩn bị ở quán ăn, lò rèn và sạp hàng → qua cổng → chọn bãi săn xa → chiến đấu, bắt thú, hái thuốc, khai khoáng và tìm kho báu → trở về bán đồ, hồi phục, nâng cấp.

## Hướng mỹ thuật và trải nghiệm

- Ảnh tham khảo đầu tiên là bản đồ nhiều lục địa bao quanh đại dương, có vùng tuyết, sa mạc, đồng cỏ, dãy núi, đảo, tuyến đường và địa danh rõ ràng. Đây là mục tiêu mỹ thuật cho bản đồ thế giới.
- Ảnh thứ hai là đại đô thành giả tưởng nhiều tầng trên địa hình cao, có cung điện, tháp nhọn, tường thành, cầu vòm, mái nhà dày đặc, cây xanh và ánh đèn vàng vào chiều tối. Người chơi nhiều lần yêu cầu tăng độ chân thực. Các ảnh thử trong gói, nếu có, cho thấy phong cách 3D hiện tại còn cách mục tiêu này.
- Nhìn từ xa phải nhận ra đường chân trời của từng thành. Ở tầm chơi cần thấy cổng, biển hiệu, cửa nhà, hàng rào, xe ngựa, ruộng lúa, lò rèn, quán ăn, thú nuôi và khách mua hàng. Tăng chi tiết vật liệu, bóng tiếp xúc, vết mòn và động tác nghề nghiệp. Giữ lối đi thoáng và nhân vật dễ nhìn.
- Kỹ năng cần có hiệu ứng đẹp và phân biệt được thời điểm báo đòn, trúng đòn, kết thúc. UI tiếng Việt rõ ràng, thao tác được bằng chuột, bàn phím và cảm ứng. Bản đồ nhỏ cần hỗ trợ tìm đường và bãi còn hoạt động.

## Những gì đã có trong mã

| Hệ thống | Hiện trạng |
|---|---|
| Thế giới | 15 vùng mở. Vùng open_world có kích thước 20.800 × 15.600 đơn vị. Mỗi vùng mở có 1 thủ phủ, 2 thị trấn, 2 tiền đồn. Có đường, địa hình, tài nguyên, nhà và bãi săn. |
| Mã bản đồ | Mặc định tính từ ID nhân vật. Dịch chuyển giữ mã. Nút Đổi bản đồ tạo thế giới khác và lưu mã trong localStorage theo nhân vật nếu trình duyệt cho phép. |
| Thành trì | 6 sạp ở trung tâm và thủ phủ, 4 ở thị trấn, 2 ở tiền đồn. Có trái cây, vải, thảo mộc và bánh. Có người bán, khách nhận hàng, xe ngựa chở bao, vải hoặc thùng, chó mèo có thể vuốt ve. |
| Nhà dân | Dùng F gần cửa. Bên trong dùng WASD, phím mũi tên, bấm vào đồ vật hoặc dùng nút. Có hỏi đường, uống trà, nghỉ và ra phố. 8 nghề, 16 tên, 6 loại trà, màu thảm và áo, đồ nghề, 2 hướng bố trí. Bình thường trà hồi tối đa 20 nước, nghỉ hồi tối đa 25% HP và MP, mỗi hành động có thời gian chờ riêng 60 giây. |
| Quái | Bộ tạo trong shared/monsters.ts kết hợp 14 sinh cảnh × 8 họ × 2 thế hệ, tạo 224 biến thể ngoài danh mục gốc. Có 4 kiểu hành vi trong bộ tạo. Ở bãi săn, quái không phải trùm có 52% cơ hội nhận một trong 6 đặc tính đánh đổi máu, tốc độ hoặc sát thương. |
| Nhịp săn | Mỗi bản đồ mở có hơn 100 điểm săn trong các mẫu thử và 4 điểm trùm cố định. Hồi quái thường sau 180 giây, trùm sau 600 giây. Quái được tạo gần người chơi trong khoảng 360–1.550 đơn vị, giới hạn tổng 36 khi tạo thêm. Quái bãi săn ở xa từ 2.250 đơn vị bị dỡ khỏi vùng mô phỏng. |
| Sự kiện | 12 ngày mỗi chu kỳ, mỗi sự kiện xuất hiện một lần và tránh lặp ở ranh giới chu kỳ. Lịch hiện trên HUD. Có thưởng hái thuốc, khai khoáng, lấy nước, linh thạch, nguyên liệu, nghỉ, trà, bắt quái, kinh nghiệm, săn tinh anh và trùm, thu hoạch tổng hợp, săn đêm. |
| Khám phá | Mỗi vùng mở có 72 điểm gồm 24 rương, 24 đền kỳ ngộ và 24 suối hồi phục. Có 10 chủ đề vật phẩm bổ sung cho rương. Có cơ hội gặp Hỏa Tinh ở dung nham, Băng Tâm ở băng nguyên, Linh Mộc tại rừng hoặc vùng trống. |

## Giới hạn và việc nên làm tiếp

1. **Ưu tiên tương tác đúng mục tiêu.** Phím F đang xét thú nuôi trước cửa và dịch vụ. Thử khi thú đi ngang cửa. Dùng cùng một mục tiêu cho lời nhắc và hành động, cho phép đổi khi đứng gần nhiều thứ.
2. **Chỉ đường tới bãi săn hữu ích.** Lời chỉ đường hiện tính đường thẳng. Đối chiếu trạng thái thực, giới hạn sinh quái, thời gian hồi, cổng, cầu và chướng ngại. Khi hết quái, gợi ý bãi khác hoặc thời gian chờ. Không tăng tốc sinh quái để xử lý việc lạc đường.
3. **Làm một khu chợ có giao dịch rõ ràng.** Các sạp vẫn dùng chung dịch vụ market. Khách mua hàng đang diễn hoạt cảnh, chưa tác động tồn kho. Tách mã sạp, mặt hàng và giá. Kiểm tra mua thiếu tiền, đầy túi, bấm hai lần, mất kết nối. Xe đi theo tuyến định sẵn, cần thử tránh người và vào cua.
4. **Nâng cấp nhà và cư dân.** Hiện vẫn chung khung phòng với hai hướng bố trí và vật dụng theo nghề. Phát triển mặt bằng riêng, trang phục dân sự, lịch sinh hoạt, hội thoại, nhiệm vụ và thao tác nghề. Kiểm tra cửa vào được, va chạm và trở ra đúng cửa.
5. **Kiểm chứng dữ liệu qua phiên chơi.** Mã bản đồ tùy chọn chỉ lưu trên trình duyệt. Trạng thái rương, tài nguyên và thời gian hồi bãi săn hiện giữ trong bộ nhớ engine khi đổi vùng cùng mã. Thử tải lại, đổi thiết bị, đổi nhân vật, đổi mã và quay lại. Cần quyết định dữ liệu nào lưu theo nhân vật trên máy chủ để tránh làm mới phần thưởng ngoài ý muốn.
6. **Mở rộng ngẫu nhiên có kiểm soát.** Ưu tiên sự kiện đường xa, đoàn buôn, nghề cư dân, nhiệm vụ theo mùa, biến thể kỹ năng, hang động và hệ sinh thái vùng. Dùng luồng số ngẫu nhiên độc lập để đổi trang trí không làm lệch vị trí bãi săn. Giữ mã loài cũ ổn định. Bộ tạo loài đã có trong mã, chưa xác nhận có trình biên tập cho người chơi tự tạo loài trong UI.
7. **Đo chất lượng.** Chụp cùng góc máy ở sáng, chiều, tối. Đo thời gian tải, khung hình và bộ nhớ khi vào ra nhà nhiều lần, thử máy yếu và màn hình nhỏ. Bản dựng gần nhất cảnh báo gói JavaScript chính khoảng 1,81 MB sau rút gọn, 514 KB gzip.

Đề xuất nghiệm thu đợt đầu bằng một hành trình có thể chơi trọn vẹn từ cửa nhà tới chợ, qua cổng đi săn rồi quay về bán và nghỉ. Sau đó mở rộng sang các vùng khác.

## Bản đồ mã nguồn

Thư mục gốc trên máy ban đầu là D:\Codes\Games. Dự án dùng React, TypeScript, Three.js, Vite, Node.js từ 22.13.0, Express và WebSocket.

- `shared/worldVariety.ts` chứa lịch sự kiện, hàm ngẫu nhiên, nhà, đặc tính và hòm đồ.
- `shared/zones.ts`, `shared/monsters.ts`, `shared/items.ts`, `shared/timeSystem.ts` chứa dữ liệu vùng, quái, vật phẩm và lịch.
- `client/src/engine/ProceduralMap.ts`, `CityPlan.ts` cùng thư mục và `GameEngine.ts` xử lý địa hình, thành, chiến đấu, tương tác, hồi quái và phần thưởng.
- `client/src/engine/three/` có AlbionModels.ts, CityMaterials.ts, StreetLife.ts, MarketStreet.ts và ThreeWorldRenderer.ts.
- `client/src/components/` có HouseInterior.tsx, GameHUD.tsx, RiftModal.tsx. Xem thêm `client/src/App.tsx` và `client/src/store/useGameStore.ts`.
- `server/src/smokeTest.ts` có kiểm thử bản đồ, nhà, lịch và nguyên liệu.

## Chạy và kiểm chứng

Trong PowerShell tại thư mục dự án, dùng `npm.cmd run dev` để chạy game. Kiểm tra riêng từng lệnh sau.

```powershell
git status --short
npm.cmd run typecheck
npm.cmd run test:smoke
npm.cmd run build
git diff --check
```

Lần kiểm tra gần nhất các lệnh kiểm tra kiểu, smoke test, build và kiểm tra khác biệt đều đạt. Smoke test bao phủ 15 vùng × 3 mã, kiểm tra 100 chu kỳ lịch. Một trang thử Chrome cục bộ dùng nhân vật giả lập đã kiểm tra trà và nghỉ trong 12 ngày, tính ổn định của 100 điểm săn, hai hướng nội thất và dịch chuyển cùng vùng. Trang thử tạm đã được gỡ. Chưa kiểm chứng đầy đủ hành trình với tài khoản thật, cân bằng dài hạn và đồng bộ nhiều thiết bị.

## Đọc kèm nếu có

- MASTER_PROMPT.md có 17 nhận xét ban đầu, 10 nhóm rủi ro và phụ lục 220 việc. Các mục 1–3 đã được chỉnh ít nhất một phần về chọn vật thể trong phòng, nghỉ khi đầy và lời thoại lúc hết bãi. Mục 10–12 và 16 cần đối chiếu hình ảnh mới. Hãy tái hiện trước khi sửa.
- KE_HOACH_PHAT_TRIEN.html có tìm kiếm, lọc, đánh dấu và lưu tiến độ trong trình duyệt. KE_HOACH_PHAT_TRIEN.md là bản văn bản tương ứng. Có 22 nhóm, 91 việc P0, 91 việc P1, 38 việc P2. Đây là đề xuất, không phải 220 tính năng đã hoàn tất.
- Gói bàn giao tài liệu không chứa mã nguồn. Khi chuyển máy, cần cấp quyền truy cập bản làm việc hiện tại gồm cả các tệp chưa commit và chưa được Git theo dõi. Chỉ lấy commit gần nhất có thể thiếu nhiều tính năng.
