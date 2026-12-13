# MASTER PROMPT · Vạn Giới Hệ Thống

Bạn là người phụ trách thiết kế và lập trình game nhập vai thế giới mở Vạn Giới Hệ Thống. Hãy trực tiếp kiểm tra dự án hiện tại, sửa các điểm bất hợp lý và phát triển game theo từng đợt có thể chơi được. Trả lời bằng tiếng Việt. Tài liệu này chứa cả yêu cầu, nhận xét về bản hiện tại, bài thử và 220 đầu việc. Có thể dùng độc lập.

## 1. Trải nghiệm phải đạt

Người mới xuất hiện trong một đô thành phồn vinh, nhìn thấy một công trình cao để định hướng, nghe tiếng chợ, nhận ra lò rèn và quán ăn từ xa. Họ đi giữa nhà dân, sạp hàng và đoàn xe, ghé nhà hỏi đường, chọn bãi săn, đi qua cổng thành và nhận ra địa hình đang thay đổi. Sau khi săn, họ có lý do trở về để bán đồ, ăn uống, rèn trang bị, chăm thú nuôi và chuẩn bị chuyến đi kế tiếp.

- Giữ bản đồ rất rộng, nhiều lục địa, đường biển và vùng khí hậu có bản sắc. Trên bản đồ thế giới phải đọc được bờ biển, địa hình, tuyến đường và tên vùng ở mức thu nhỏ.
- Thành trì rộng với nhiều lớp không gian. Từ xa thấy thành lũy và tháp cao, đến gần thấy khu nghề, chợ, quảng trường, khu dân cư, ruộng lúa, hàng rào, chuồng trại và cổng giao thương. Từ góc chơi thật phải tìm được đường, nhận ra cửa và nhìn rõ nhân vật.
- Hướng tới chất liệu đá, gỗ, ngói, vải và ánh đèn chân thực hơn. Giữ khả năng đọc hành động ở góc nhìn trên cao. Dùng ngôn ngữ tạo hình riêng, tránh sao chép tác phẩm tham khảo.
- Giữ quái hồi sinh rất chậm. Khuyến khích đi xa bằng gợi ý về bãi còn quái, phần thưởng và tuyến khám phá. Không tăng mật độ quanh thành chỉ để lấp khoảng trống.
- Cho phép tạo thêm loài, biến thể và kỹ năng qua dữ liệu có kiểm tra. Mỗi loài có dáng, hành vi, môi trường sống và tín hiệu ra đòn dễ nhận biết.

## 2. Quy tắc triển khai

Đọc mã, kiểm tra trạng thái Git và chạy bản hiện tại trước khi sửa. Giữ công việc đang có của người dùng và dữ liệu lưu. Tận dụng React, TypeScript, Three.js, Vite và máy chủ hiện có. Đối chiếu lại từng nhận xét dưới đây với phiên bản đang mở vì mã có thể đã thay đổi. Nếu đã sửa thì chạy bài thử hồi quy và ghi kết quả. Nếu chưa tái hiện thì ghi rõ điều kiện thử. Ưu tiên lỗi làm mất dữ liệu, sai giao dịch, kẹt nhân vật và cản trở người chơi.

Với mỗi mục, ghi hiện tượng, bước tái hiện, nguyên nhân, thay đổi nhỏ nhất có ích và bằng chứng sau sửa. Khi có thể, viết kiểm thử thất bại trước rồi sửa cho qua. Giữ tiếng Việt có dấu. Không tự thêm giao dịch tiền thật, dịch vụ trả phí hoặc gửi dữ liệu người chơi ra ngoài.

## 3. Những điểm bất hợp lý thấy trong mã hoặc hình ảnh hiện tại

Các mức dưới đây là ưu tiên đề xuất. Phân biệt hạn chế thiết kế với lỗi chức năng. Tên tệp tính từ thư mục gốc dự án.

### P0 · Thao tác và tính nhất quán

1. **Bấm vào thảm cũng có thể gọi chủ nhà.** Trong client/src/components/HouseInterior.tsx, hàm click chia toàn bộ mặt sàn theo ngưỡng x và z. Bấm khoảng trống bên trái có thể gọi uống trà, bên phải gọi nghỉ. Dùng vùng chọn đúng hình chiếu của vật thể, tách bấm sàn để đi tới khỏi bấm vật thể để tương tác. Thử bốn góc, giữa thảm, bàn, giường, người và cửa ở cả màn hình đứng lẫn ngang. Bấm sàn không được tự tiêu hao lượt hoặc thoát nhà.
2. **Nghỉ khi đầy vẫn mất lượt.** Trong client/src/engine/GameEngine.ts, homeAction đặt thời gian chờ nghỉ 60 giây ngay cả khi HP và MP đều đầy. Kiểm tra trước khi đặt thời gian chờ. Khi cả hai đầy, báo đã khỏe và giữ nguyên lượt. Nếu chỉ thiếu MP, vẫn hồi MP và không vượt trần. Thử cả hai trường hợp sát nhau.
3. **Không tìm thấy bãi bị hiểu thành cần qua cổng.** Khi nearestHuntingSpot trả về null, lời thoại luôn hướng qua cổng, kể cả trường hợp tất cả bãi thường đang hồi ở thế giới mở. Phân biệt khu không có bãi, bãi đang hồi và bãi hợp lệ. Khi tất cả đang hồi, nêu thời gian gần nhất và cho phép xem bản đồ. Thử khu trung tâm, một bãi còn hoạt động và toàn bộ bãi đã dọn.
4. **Lời chỉ đường và quy tắc sinh quái dùng hai tiêu chí.** nearestHuntingSpot xét khoảng cách và thời gian chờ. updateHuntingSpots chỉ tạo quái ở khoảng 360–1550 đơn vị và khi tổng số dưới 36. Gộp cách xác định trạng thái bãi, phân biệt quái còn sống, bãi có thể sinh khi tiếp cận và bãi đang trống. Tránh chỉ vào một bãi ngay dưới chân không thể sinh quái. Vẫn cho phép chỉ tới bãi xa chưa được tải.
5. **Người chơi chọn cửa nhưng thao tác có thể bị thú nuôi nhận trước.** tryInteract xét thú trước cửa rồi mới đến các dịch vụ. Xác minh bằng cách đặt thú cạnh cửa và quầy. Cho chuột hoặc cảm ứng giữ đúng mục tiêu đã chọn. Phím F dùng cùng mục tiêu với lời nhắc, có cách đổi khi nhiều đối tượng chồng nhau. Thử lúc thú đi ngang ngay trước khi nhấn.
6. **Bốn biển hiệu cùng một chợ.** shared/zones.ts tạo trái cây, vải nhuộm, thảo mộc và bánh với cùng id market. Tách mã điểm bán khỏi loại dịch vụ, truyền mã đến giao diện và xử lý mua bán. Giữ chợ tổng hợp. Vào từng sạp phải thấy đúng tên, mặt hàng phù hợp và giá khớp giữa màn hình và kết quả mua. Không dùng chỉ số trong mảng làm danh tính lưu lâu dài.

### P1 · Cảm giác sinh hoạt và đồ họa

7. **Người mua chỉ diễn hoạt cảnh.** Trong client/src/engine/three/MarketStreet.ts, nhận gói hàng là chuyển động của mô hình. Chọn rõ vai trò của khách trang trí và khách tham gia kinh tế. Với khách trang trí, thêm xem hàng, chờ, đổi quầy và ra về. Nếu mô phỏng tồn kho, thực hiện giao dịch đúng một lần ở lớp dữ liệu, tránh thay đổi giá theo số khung hình.
8. **Xe chạy theo đường định sẵn.** Quỹ đạo phụ thuộc thời gian và hai đoạn quay đầu. Xe chưa tự xử lý người đi bộ trong hàm update. Thử quan sát hai lượt xe ở cổng và chợ. Đặt làn, điểm dừng, khoảng hở với sạp, giảm tốc khi có người và nhường đường mà không chặn người chơi vĩnh viễn.
9. **Ngựa và xe quay như một khối.** Tách hướng thân ngựa, càng và thùng xe khi vào cua. Tính góc bánh từ quãng đường liên tục và bán kính, làm chân tiếp đất theo tốc độ. Quay chậm tại khúc cua và điểm nối vòng, kiểm tra trượt vó, bánh giật và xuyên tường.
10. **Dãy quầy lặp hình.** Cùng bộ khung mái sọc, ba khay và nhiều món cùng hình cầu co giãn. Làm vải cuộn treo, bó lá, ổ bánh có rãnh và giỏ quả. Thay độ võng mái, vết mòn gỗ và cách bày đồ theo nghề. Người thử phải nhận ra loại quầy khi ẩn chữ và giảm màu.
11. **Các thành xếp chợ theo cùng một công thức.** streetMarkets dùng các độ lệch đối xứng cho từng cấp. Dựa trên đường, lối đi và công trình sẵn có trong client/src/engine/ProceduralMap.ts để tạo chợ ven quảng trường, phố nghề và trạm tiếp tế. Cùng hạt giống phải tạo cùng bố cục. Kiểm tra đường đi từ cổng đến từng sạp.
12. **Nhà khác nhau dẫn vào cùng một phòng.** enterHouse truyền nhãn, HouseInterior dựng một bố cục. Thêm mã nhà ổn định, nghề chủ nhà, nội thất theo khu và trạng thái riêng. Ưu tiên nhà dân, nhà thợ và nhà nông. Ra đúng cửa đã vào, quay lại vẫn gặp đúng chủ.
13. **Chủ nhà trông giống nhân vật chiến đấu.** Trong ảnh phòng thử, chủ đứng sát ánh lửa, đội mũ giáp và có dáng gần giống người chơi. Cho chủ trang phục dân sự, vị trí cách lò sưởi, động tác làm việc và góc nhìn tự nhiên. Kiểm tra ban đêm để mặt không bị cháy sáng.
14. **Dịch vụ trong nhà thiếu tín hiệu trước thao tác.** Nút hành động đưa nhân vật đến nơi rồi tự thực hiện, trong khi hướng dẫn còn nhắc nhấn F. Tách rõ chế độ tự đi và thao tác thủ công. Hiện lượng hồi thực tế, thời gian chờ còn lại và lý do không thể dùng. Thử bấm hai lần liên tiếp và hủy giữa đường.
15. **Chỉ đường theo đường chim bay.** homeAction dùng góc và khoảng cách thẳng. Tìm cổng, cầu hoặc bến khả dụng đầu tiên, đánh dấu trên bản đồ và ghi rõ khoảng cách ước tính. Thử một bãi ở phía bên kia tường và một bãi cách sông.
16. **Hình ảnh chưa đạt độ chân thực của ý tưởng.** Ảnh phố thử có mảng lát đá đều và dài, cùng nhịp mái, hàng hóa nhỏ, thiếu dấu vết sinh hoạt. Tạo rãnh thoát nước, vệt bánh xe, mép đá mòn, nguồn sáng từ cửa, dây treo biển, bóng tiếp xúc và khác biệt độ nhám. So sánh trước sau cùng camera. Giữ khoảng trống cho chiến đấu và đường đi.
17. **Gói tải đầu lớn.** Bản dựng kiểm tra có một tệp JavaScript khoảng 1,81 MB sau rút gọn, khoảng 511 KB gzip. Đo thời gian tới lúc điều khiển được trên máy yếu, phân tích thành phần rồi tách phần chưa cần. Không xem kích thước gói là bằng chứng game đang giật.

## 4. Rủi ro cần tái hiện trước khi kết luận

- **Lưu trạng thái.** nextTea, nextHomeRest và huntingCooldowns nằm trong GameEngine. Thử rời nhà, đi cổng, tải lại trang, đổi nhân vật và đăng nhập lại. Xác định vòng đời mong muốn. Nếu tải lại bỏ qua giới hạn cần giữ, lưu thời điểm hết hạn theo nhân vật, thế giới và bãi thích hợp. Giữ mốc hiện tại 180 giây cho quái thường và 600 giây cho trùm trong cơ chế bãi săn khi chưa có dữ liệu cân bằng mới.
- **Đổi vùng để làm mới quái.** Đi xa hơn 2250 đơn vị khi quái bị thương rồi quay lại. Kiểm tra máu, số bản sao, chiến lợi phẩm và giờ hồi. Phân biệt dỡ đối tượng khỏi bộ nhớ với tiêu diệt.
- **Chợ và túi đồ.** Mua khi đầy túi, thiếu tiền, bấm nhanh hai lần, mất kết nối và kết nối lại. Số tiền và hàng phải khớp nhật ký, không nhân đôi, không mất vật phẩm. Kiểm tra cả các dịch vụ dùng chung id market.
- **Điểm tương tác.** So sánh bán kính của cửa, sạp, nhà dân, ruộng và lò rèn với mô hình thật. Đi quanh bốn phía. Kiểm tra lời nhắc, thao tác và đường đến đúng chỗ. Tìm nhà trông có cửa nhưng không thể vào.
- **Thời gian trong nhà.** Vào khi đang di chuyển, đang có hiệu ứng hoặc sát mốc đổi ngày. Quan sát HP, đói khát, nhật ký, đồng hồ, thao tác ngoài trời và vị trí khi ra. Xác định quy tắc thời gian nhất quán, báo trước cho người chơi.
- **Tài nguyên đồ họa.** HouseInterior tạo bộ kết xuất riêng. Vào và ra 30 lần, ghi số ngữ cảnh WebGL, bộ nhớ, vòng vẽ và sự kiện bàn phím. Xem client/src/engine/three/ThreeWorldRenderer.ts để đo chi phí cập nhật cư dân ở xa trước khi cắt giảm.
- **Giao diện và khả năng tiếp cận.** Thử 360 × 800, 1280 × 720 và màn hình rộng, phóng chữ, dùng bàn phím, chuột và cảm ứng. Tìm nút bị che, phím xuyên qua cửa sổ, chữ thiếu dấu, phản hồi chỉ dựa vào màu và hiệu ứng che vùng nguy hiểm.
- **Bản đồ và hành trình.** Đo thời gian chạy từ nhà tới cổng và từ cổng tới ba bãi khác nhau. Ghi thời gian không có quyết định thú vị. Nếu trống, thêm lối tắt, dấu chân, tài nguyên, sự kiện nhỏ và trạm nghỉ. Giữ khoảng an toàn trong thành.
- **Kỹ năng và quái tự tạo.** Thử cấu hình thiếu trường, mã trùng, loài không có vùng hợp lệ, giá trị quá lớn và lưu cũ. Báo lỗi rõ trường, có bản xem thử và cách hoàn tác. Đánh thử khi nhiều kỹ năng chồng nhau, kiểm tra tín hiệu báo đòn, thời điểm trúng và chế độ giảm chớp.
- **Âm thanh.** Đi từ quán ăn qua chợ rồi vào nhà. Kiểm tra âm lượng chuyển vùng, số tiếng vó đồng thời, âm thanh còn phát sau khi đóng phòng và khả năng nhận biết cảnh báo khi tắt tiếng.

## 5. Thứ tự làm và tiêu chuẩn bàn giao

1. **Đợt đầu tiên** — Tái hiện và sửa mục 1–5, bổ sung kiểm thử. Chơi trọn một lượt vào nhà, hỏi đường, đi săn, quay về và nghỉ. Bắt đầu triển khai ngay khi nhận prompt. Nếu còn khả năng thực hiện thì tiếp tục các đợt sau.
2. **Khu phố mẫu** — Làm mục 6–16 trong một khu có ba kiểu nhà, bốn loại quầy, xe và người đi bộ. So sánh ảnh toàn cảnh, tầm chơi thực và trong nhà ở sáng, chiều, tối. Kiểm tra giao dịch và dữ liệu lưu trước khi nhân rộng.
3. **Thế giới và chiến đấu** — Hoàn thiện đường đi xa, nhịp hồi quái, công cụ tạo loài, hiệu ứng, nhiệm vụ, thú nuôi và sản xuất. Dùng phụ lục chọn các việc P0 có liên quan trước. Tránh mở rộng đồng loạt khi tuyến mẫu còn lỗi.
4. **Củng cố bản phát hành** — Đo mục 17 ở mỗi đợt. Kiểm tra máy yếu, màn hình nhỏ, phục hồi dữ liệu, chơi mạng, âm thanh và khả năng tiếp cận. Đặt mục tiêu hiệu năng theo thiết bị đo được. Ghi thời gian khung hình và số lần khựng cùng cấu hình thử.
5. **Bàn giao từng đợt** — Chạy `npm.cmd run typecheck`, `npm.cmd run test:smoke`, `npm.cmd run build` và `git diff --check` khi phù hợp. Ghi riêng kiểm thử mô phỏng và chơi thật. Tóm tắt thay đổi theo tệp, cách người chơi dùng tính năng, bằng chứng trước sau, lỗi còn mở và ba việc nên làm tiếp theo. Chỉ đánh dấu xong những việc đã nghiệm thu. Nếu checklist Markdown thay đổi, đồng bộ bản HTML và giữ tiến độ cũ khi có thể.

## Phụ lục · 220 đầu việc để lựa chọn theo từng đợt

## Nên làm gì trước?

1. Chạy thử hành trình từ cửa thành đến bãi săn, quay về bán đồ, ăn và nghỉ. Đo thời gian đi bộ, số lần lạc đường và những chỗ bấm F nhầm.
2. Sửa các lỗi chặn hành trình, lỗi mất vật phẩm và lỗi hiệu năng trước khi thêm vùng mới.
3. Hoàn thiện một khu phố mẫu, một tuyến xe và một bãi săn tiêu biểu. So sánh ảnh ở cùng góc máy, thời điểm và thiết bị qua mỗi lần sửa.
4. Sau khi người chơi tự hoàn thành hành trình mà không cần hướng dẫn bên ngoài, mở rộng nội dung sang các giới vực khác.

P0 ưu tiên cho bản chơi thử. P1 hoàn thiện trải nghiệm chính. P2 mở rộng sau khi kiểm chứng. Mỗi việc chỉ nên đánh dấu xong khi đã kiểm tra trên bản chạy thật. Mỗi nhóm có một bài thử chung.

## 01 · Vòng chơi và người mới
> Đưa bản chơi thử cho 5 người chưa biết game. Ghi lại chỗ họ dừng lại và số người tự tìm được đường về thành.

- [ ] P0 Cho người chơi thử di chuyển, tương tác, né và nhặt đồ trước khi yêu cầu đọc bảng chỉ số.
- [ ] P0 Dẫn đường từ chỗ xuất hiện tới một sạp hàng bằng biển chỉ dẫn nhìn thấy trong cảnh.
- [ ] P0 Giao chuyến đi đầu tiên gồm hỏi đường, tìm bãi săn, thu thập, bán hàng và nghỉ chân.
- [ ] P0 Khi bãi gần nhất đã hết quái, chỉ sang bãi khác còn hoạt động.
- [ ] P0 Hiện rõ điều kiện hoàn thành từng bước, kể cả khi mở lại game.
- [ ] P1 Cho bỏ qua từng bài học và mở lại từ sổ tay.
- [ ] P1 Đưa một lựa chọn nghề nghiệp nhỏ vào cuối chuyến đầu để người chơi thử sở thích.
- [ ] P1 Đưa ra mục tiêu phù hợp với thời gian chơi 5 phút, 20 phút hoặc cả buổi.
- [ ] P1 Cho người chơi ghim mục tiêu tự chọn thay cho nhiệm vụ tân thủ.
- [ ] P2 Tạo ba tuyến nhập môn dành cho người thích khám phá, chiến đấu hoặc kinh doanh.

## 02 · Kiến trúc và phong cách đồ họa
> Chụp cùng một góc ở ba khoảng cách. Người xem cần nhận ra nhà ở, sạp, cổng thành và công trình chính khi tắt nhãn chữ.

- [ ] P0 Dùng chiều cao nhân vật làm chuẩn cho cửa, ghế, bậc thềm và cửa sổ.
- [ ] P0 Làm mờ mái hoặc tường nằm giữa camera và người chơi.
- [ ] P0 Kiểm tra chân tường, bậc cửa và mép đường để loại bỏ vật thể lơ lửng.
- [ ] P1 Thêm rêu ở chân tường ẩm và vệt mòn quanh lối đi thường dùng.
- [ ] P1 Tạo bộ nhà theo nghề với sân thuốc, xưởng gốm, nhà thợ may và kho thóc.
- [ ] P1 Chia phố thành khu bình dân, khu thương hội và khu hành chính bằng vật liệu khác nhau.
- [ ] P1 Dùng cửa chớp, ban công, mái hiên và ống khói để thay đổi đường nét nhà liền kề.
- [ ] P1 Tạo công trình đặc trưng cho mỗi giới vực để định hướng từ xa.
- [ ] P2 Thay đổi kiến trúc theo lịch sử chiếm thành và nâng cấp của bang hội.
- [ ] P2 Thể hiện những khu phố đang xây dựng bằng giàn giáo và hoạt động của thợ.

## 03 · Ánh sáng, thời tiết và môi trường
> Chạy cùng tuyến phố vào sáng, trưa, chiều và đêm. Kiểm tra người chơi, cửa và vật phẩm luôn dễ nhìn.

- [ ] P0 Giữ bóng tiếp xúc dưới chân người, bánh xe, quầy và thú nuôi.
- [ ] P0 Kiểm tra độ tương phản của đường đi dưới mái che vào ban đêm.
- [ ] P0 Đồng bộ mặt trời, lịch mở cửa và đồng hồ hiển thị với cùng nguồn thời gian.
- [ ] P1 Cho đèn nhà bật tắt lệch nhau theo giờ sinh hoạt.
- [ ] P1 Thêm bóng lá chuyển động nhẹ trên nền đá gần cây.
- [ ] P1 Làm mặt đường sẫm, có vũng nước nhỏ sau mưa và khô dần theo thời gian.
- [ ] P1 Cản hạt mưa dưới mái nhà, cầu có mái và trong nội thất.
- [ ] P1 Thêm khói bếp theo hướng gió và hơi nóng ở lò rèn.
- [ ] P2 Cho tuyết bám theo hướng mặt mái và tan quanh nguồn nhiệt.
- [ ] P2 Dùng sương thung lũng, mây núi và màu trời riêng cho từng giới.

## 04 · Thành trì, đường phố và giao thông
> Theo xe qua hai vòng tuyến, sau đó đi bộ từ cổng tới chợ. Xe không xuyên quầy, người đi bộ không bị kẹt ở góc phố.

- [ ] P0 Kiểm tra lối đi qua mọi cổng thành bằng bán kính thật của nhân vật.
- [ ] P0 Đặt vùng va chạm theo chân công trình và chừa lối ở cổng hàng rào.
- [ ] P0 Cho xe ngựa giảm tốc khi sắp gặp khách bộ hành hoặc xe khác.
- [ ] P0 Tách vị trí người đứng mua hàng khỏi làn bánh xe.
- [ ] P1 Nối đường xe chạy tới bến, kho hàng và cổng thành bằng đường cong có bán kính quay hợp lý.
- [ ] P1 Cho ngựa dừng, cúi uống nước và nghỉ ở chuồng giữa hai chuyến.
- [ ] P1 Đặt biển phố có tên khu và hướng tới các dịch vụ chính.
- [ ] P1 Thêm đoạn đường phụ, ngõ tắt và cầu nhỏ để giảm cảm giác phố dạng ô cờ.
- [ ] P2 Cho người chơi mua vé xe để di chuyển giữa hai trạm đã khám phá.
- [ ] P2 Mở tuyến xe chở hàng theo ngày họp chợ và nhu cầu từng vùng.

## 05 · Cư dân và đời sống xã hội
> Theo dõi một cư dân qua một ngày mô phỏng. Ghi lại nơi ở, công việc, giao dịch và đường về nhà.

- [ ] P0 Giữ tên, nghề, diện mạo của cư dân ổn định khi đổi khu rồi quay lại.
- [ ] P0 Tách người bán, người mua và người qua đường bằng tư thế, trang phục và đồ mang theo.
- [ ] P0 Đảm bảo cư dân không chặn cửa nhà, điểm giao nhiệm vụ và cổng dịch chuyển.
- [ ] P1 Lập lịch đi làm, ăn, mua sắm, nghỉ và về nhà theo nghề.
- [ ] P1 Cho khách chờ thành hàng khi sạp đông và rời hàng khi đóng cửa.
- [ ] P1 Thể hiện thao tác xem hàng, trao tiền, nhận gói và mang về nhà.
- [ ] P1 Để cư dân tránh mưa, né xe và nhường đường ở lối hẹp.
- [ ] P1 Nhớ lần trò chuyện trước để thay lời chào và tin đồn.
- [ ] P2 Tạo quan hệ gia đình và đồng nghiệp để mở chuỗi việc nhờ vả.
- [ ] P2 Lập bảng tin phố ghi việc thiếu hàng, ai đi xa và nhà nào cần giúp.

## 06 · Nội thất và nhà ở
> Thử vào nhà, hỏi đường, dùng trà, nghỉ, ra phố và đăng nhập lại. Kiểm tra vị trí, tài nguyên và thời gian chờ.

- [ ] P0 Hiển thị tên chủ nhà và hành động khả dụng ngay khi tới gần đồ vật.
- [ ] P0 Cho phép đi tới đồ vật bằng chạm, bàn phím và điều khiển trên màn hình.
- [ ] P0 Giữ nguyên tọa độ cửa và hướng nhìn khi rời phòng.
- [ ] P0 Ngăn nhận phần thưởng nghỉ hai lần khi nhấn liên tục hoặc chuyển nhà.
- [ ] P0 Xử lý rõ tình huống dịch chuyển, mất kết nối hoặc nhân vật chết khi ở trong nhà.
- [ ] P1 Sinh bố cục riêng cho nhà dân, nhà thợ rèn, quán trọ và phòng thương nhân.
- [ ] P1 Cho đọc thư, xem bản đồ treo tường và hỏi về vật kỷ niệm.
- [ ] P1 Thêm phòng trên gác, hầm chứa và sân sau có lối trở về rõ ràng.
- [ ] P2 Cho thuê nhà theo tuần trong game với kho, bếp và giường riêng.
- [ ] P2 Cho người chơi xếp đồ nội thất, khóa cửa và mời bạn vào thăm.

## 07 · Sạp hàng, chợ và kinh tế
> Mua một món bằng hai lần bấm sát nhau rồi kiểm tra tiền, kho, số lượng hàng và nhật ký máy chủ.

- [ ] P0 Tách danh mục nông sản, vải, thảo dược và bánh theo đúng biển sạp.
- [ ] P0 Hiển thị số lượng, tổng giá và tiền còn lại trước khi mua.
- [ ] P0 Xác nhận giao dịch trên máy chủ và xử lý yêu cầu lặp chỉ một lần.
- [ ] P0 Kiểm tra sức chứa túi trước khi trừ tiền, kể cả khi nhận nhiều món.
- [ ] P0 Ghi lại nguồn tiền vào và ra để quan sát lạm phát theo cấp người chơi.
- [ ] P1 Hiển thị giá trung bình gần đây và phí thực nhận khi đăng bán.
- [ ] P1 Cho từng quầy có giờ bán, nguồn cung và lịch nhập hàng.
- [ ] P1 Dùng đơn đặt hàng có giới hạn để tạo đầu ra cho vật phẩm nghề nghiệp.
- [ ] P2 Mở phiên chợ đêm với mặt hàng hiếm và thương nhân lưu động.
- [ ] P2 Cho thuê gian hàng cá nhân, đặt giới hạn số lượng và nhận tiền qua hộp thư.

## 08 · Bản đồ, địa lý và khám phá
> Chọn ba điểm ngẫu nhiên trên mỗi vùng. So tuyến được chỉ với đường đi thực tế và vị trí cổng đến.

- [ ] P0 Kiểm tra mọi hạt giống bản đồ đều có đường ra khỏi thành và bãi săn cấp thấp khả dụng.
- [ ] P0 Phân biệt cổng một chiều với cổng hai chiều trên bản đồ liên vùng.
- [ ] P0 Hiển thị quãng đường theo tuyến đi và thời gian dự kiến khi chọn điểm đến.
- [ ] P0 Cho ghim điểm, bỏ ghim và quay lại vị trí nhân vật bằng một nút.
- [ ] P1 Thêm bộ lọc quán ăn, nhà trọ, chợ, trạm xe, mỏ và bãi săn.
- [ ] P1 Dùng sông, đèo, đồng cỏ và rừng để hình thành ranh giới dễ nhớ.
- [ ] P1 Tạo mốc khám phá nhỏ giữa hai thành xa để đường đi có điểm dừng.
- [ ] P1 Lưu nhật ký những nơi đã tới cùng giờ, thời tiết và loài đã gặp.
- [ ] P2 Đưa tuyến hàng hải, bến phà và đảo nhỏ vào hải đồ.
- [ ] P2 Cho người chơi chia sẻ tuyến đường tự vẽ với tổ đội.

## 09 · Chiến đấu và điều khiển
> Thử một trận với ít nhất ba kiểu đối thủ bằng chuột, bàn phím và cảm ứng. Ghi lại đòn đánh khó đọc hoặc trúng ngoài vùng báo.

- [ ] P0 Đồng bộ hoạt ảnh, vùng trúng đòn và thời điểm trừ máu.
- [ ] P0 Thêm tùy chọn giữ hoặc nhấn để đánh thường và chọn mục tiêu.
- [ ] P0 Hiển thị lý do kỹ năng thất bại vì thiếu năng lượng, ngoài tầm hoặc đang hồi.
- [ ] P0 Hủy thao tác đang giữ khi mở cửa sổ, mất tiêu điểm hoặc chuyển cảnh.
- [ ] P0 Chặn đòn đánh vô tình khi người chơi đang chọn người bán hay thú nuôi.
- [ ] P1 Thêm luyện tập né theo hướng, phản công và đổi mục tiêu tại sân tập.
- [ ] P1 Cho phép lưu cấu hình phím riêng theo thiết bị.
- [ ] P1 Hiển thị chỉ số sát thương và thời gian hạ mục tiêu tại cọc luyện tập.
- [ ] P2 Thêm phối hợp đòn đánh giữa người chơi với thú đồng hành.
- [ ] P2 Tổ chức thử thách chiến đấu có quy tắc thay đổi theo tuần.

## 10 · Quái vật, bãi săn và trùm
> Dọn một bãi, quay về thành rồi trở lại. Kiểm tra thời gian hồi và số lượng quái trước và sau khi đổi vùng.

- [ ] P0 Giữ khoảng cách sinh quái an toàn với thành, tiền đồn và điểm hồi sinh.
- [ ] P0 Lưu thời gian hồi bãi săn qua lần tải lại để tránh làm mới quái bằng đăng nhập.
- [ ] P0 Kiểm tra loài tự sinh có mã duy nhất, chỉ số hợp lệ và phần thưởng đúng cấp.
- [ ] P0 Phân biệt biến thể chỉ đổi màu với loài có cơ chế chơi mới trong sổ quái.
- [ ] P1 Tạo tổ, nơi uống nước, đường tuần tra và phạm vi quay về cho mỗi đàn.
- [ ] P1 Thêm dấu chân, tiếng kêu và tổ bỏ trống để người chơi lần theo con mồi.
- [ ] P1 Cho một số loài hoạt động về đêm hoặc sau mưa.
- [ ] P1 Thêm hành vi bảo vệ đàn, gọi đồng loại, rút lui và phục kích theo loài.
- [ ] P2 Thiết kế trùm theo nhiều giai đoạn có quy luật quan sát được.
- [ ] P2 Cho biến động số lượng loài tác động đến nguồn nguyên liệu của chợ vùng.

## 11 · Kỹ năng và hiệu ứng hình ảnh
> Ghi hình một trận đông người. Dừng ở khung sát thương đầu tiên để đối chiếu hình ảnh và vùng tác động.

- [ ] P0 Gắn màu và hình dạng riêng cho hồi máu, nguy hiểm, khống chế và vùng an toàn.
- [ ] P0 Cố định vị trí cảnh báo thiên thạch trước khi rơi để người chơi có thể né.
- [ ] P0 Giới hạn tổng số hạt và nguồn sáng khi nhiều kỹ năng chồng nhau.
- [ ] P0 Cho giảm rung camera, độ lóe sáng và độ đậm hiệu ứng đồng đội.
- [ ] P1 Tách ba nhịp chuẩn bị, tung chiêu và dư âm cho từng kỹ năng chủ lực.
- [ ] P1 Cho băng nứt trên đá, lửa để lại tàn tro và sét phản chiếu trên nước.
- [ ] P1 Điều chỉnh đường bay của đạn để điểm va chạm khớp độ cao mục tiêu.
- [ ] P1 Cho xem thử tầm đánh và thời gian hồi trước khi học chiêu.
- [ ] P2 Tạo biến thể hiệu ứng theo cảnh giới mà vẫn giữ vùng đánh dễ nhận biết.
- [ ] P2 Thêm hiệu ứng phối hợp nguyên tố có dấu hiệu và điều kiện rõ ràng.

## 12 · Nhân vật và tiến trình
> Tạo hai nhân vật khác nguồn gốc, chơi cùng một giờ và so số lựa chọn thực sự hữu ích ở mỗi lần tăng cấp.

- [ ] P0 Hiển thị thay đổi sức mạnh thực tế trước khi cộng điểm.
- [ ] P0 Ghi nguồn của từng chỉ số từ cấp, trang bị, thú, danh hiệu và hiệu ứng tạm.
- [ ] P0 Cho xác nhận trước khi tiêu tài nguyên hiếm hoặc thay đổi vĩnh viễn.
- [ ] P0 Hiển thị điều kiện đột phá và hình phạt thất bại trong cùng cửa sổ.
- [ ] P1 Cho lưu cấu hình kỹ năng riêng cho chiến đấu, thu thập và tổ đội.
- [ ] P1 Cho thử hoàn điểm miễn phí trong khoảng đầu của nhân vật.
- [ ] P1 Viết hướng dẫn xây dựng nhân vật theo lối chơi, kèm điểm yếu.
- [ ] P1 Cho so sánh trang bị bằng thay đổi sau khi tính hiệu ứng bộ.
- [ ] P2 Mở nhánh nghề kết hợp qua nhiệm vụ của sư phụ.
- [ ] P2 Tạo di sản nhân vật để lưu thành tích và câu chuyện sau khi kết thúc hành trình.

## 13 · Sinh tồn, nông trại và chế tạo
> Thử sống một ngày chỉ từ thu thập, nấu ăn và bán hàng. Kiểm tra số nguyên liệu tiêu thụ và lợi nhuận.

- [ ] P0 Hiện thời gian còn lại trước khi đói, khát hoặc nhiệt độ ảnh hưởng nhân vật.
- [ ] P0 Giải thích cách chữa từng trạng thái và đánh dấu nơi tìm vật phẩm.
- [ ] P0 Kiểm tra nguyên liệu, tiền và chỗ trống trước khi bắt đầu chế tạo.
- [ ] P0 Lưu thời điểm gieo hạt và thu hoạch để tránh nhân đôi khi kết nối lại.
- [ ] P1 Thể hiện cây đang nảy mầm, trưởng thành, chín hoặc thiếu nước ngay trên ruộng.
- [ ] P1 Cho đặt nhiều lượt chế tạo và hiển thị tổng nguyên liệu cần dùng.
- [ ] P1 Liên kết món ăn tại quán với nguyên liệu thực tế từ nông dân và ngư dân.
- [ ] P1 Phân biệt cá theo độ sâu, thời tiết, giờ và loại mồi.
- [ ] P2 Thêm mùa gieo trồng, nhà kính và phân bón theo vùng.
- [ ] P2 Cho chủ quán đặt thực đơn theo mùa và thuê người chơi giao nguyên liệu.

## 14 · Thú nuôi và đồng hành
> Bắt một loài tự sinh, đặt tên, đổi vùng, lên cấp rồi đăng nhập lại để kiểm tra dữ liệu.

- [ ] P0 Phân biệt thú trong phố, thú có thể bắt và thú đang đồng hành bằng biểu tượng.
- [ ] P0 Hiển thị tỷ lệ bắt và nguyên nhân không thể bắt trước khi dùng vật phẩm.
- [ ] P0 Đảm bảo thú theo kịp khi qua cổng, đổi cảnh hoặc chạy nhanh.
- [ ] P1 Cho chó mèo có lịch ngủ, ăn, chơi và phản ứng với người quen.
- [ ] P1 Thêm động tác vuốt ve của nhân vật, biểu cảm của thú và âm thanh phản hồi.
- [ ] P1 Cho chọn hành vi đi theo, giữ vị trí, hỗ trợ hoặc tự vệ.
- [ ] P1 Tạo sổ thú ghi nơi gặp, sở thích, tính cách và kỹ năng.
- [ ] P1 Thể hiện sự trưởng thành bằng tỷ lệ cơ thể, hoa văn và dáng đi.
- [ ] P2 Mở nhiệm vụ nhận nuôi thú đi lạc ở từng thành.
- [ ] P2 Thêm chuồng, khu tập luyện và hoạt động tìm đồ thất lạc.

## 15 · Cốt truyện, nhiệm vụ và phó bản
> Chạy một chuỗi nhiệm vụ theo hai thứ tự khác nhau. Không để người chơi mắc kẹt vì đã làm một hành động từ trước.

- [ ] P0 Ghi rõ người giao, điều kiện, điểm đến và nơi trả nhiệm vụ.
- [ ] P0 Kiểm tra nhận thưởng một lần sau khi thoát, tải lại hoặc chuyển vùng.
- [ ] P0 Lưu tiến độ giữa các giai đoạn dài của phó bản.
- [ ] P1 Viết nhiệm vụ về một sạp thiếu hàng, một chuyến xe trễ và một người mất tích.
- [ ] P1 Cho giải quyết cùng tình huống bằng đối thoại, nghề nghiệp hoặc chiến đấu.
- [ ] P1 Tạo lời thoại theo danh tiếng địa phương và quan hệ với chủ nhà.
- [ ] P1 Cho xem trước mức nguy hiểm, thời lượng và phần thưởng phó bản.
- [ ] P1 Thêm phòng giải đố có gợi ý tăng dần và lối thoát.
- [ ] P2 Thay đổi cảnh quan một khu phố sau quyết định lớn của người chơi.
- [ ] P2 Viết chuỗi nhiệm vụ liên giới kết nối hoạt động tại cả bảy giới vực.

## 16 · Giao diện trong trận và bản đồ nhỏ
> Chụp màn hình máy tính, điện thoại ngang và điện thoại dọc trong một trận đông người. Không để nút che hướng chạy hay cảnh báo.

- [ ] P0 Giữ HP, MP, trạng thái nguy hiểm và kỹ năng hồi ở vị trí cố định.
- [ ] P0 Chỉ hiện một lời nhắc tương tác chính và cho đổi mục tiêu khi nhiều đối tượng gần nhau.
- [ ] P0 Thêm tùy chọn thu gọn nhiệm vụ, trò chuyện và thông báo.
- [ ] P0 Gom thông báo trùng và giới hạn số dòng nổi trên nhân vật.
- [ ] P0 Ưu tiên nhãn mục tiêu đang chọn khi nhiều tên chồng lên nhau.
- [ ] P1 Cho kéo vị trí, đổi kích thước và đặt lại bố cục HUD.
- [ ] P1 Cho chuyển bản đồ nhỏ giữa hướng Bắc cố định và xoay theo nhân vật.
- [ ] P1 Hiển thị thời gian hồi dưới dạng số và vòng tiến trình.
- [ ] P1 Thêm chế độ khám phá ít giao diện, tự hiện thanh máu khi gặp nguy hiểm.
- [ ] P2 Lưu bố cục riêng cho đi săn, buôn bán và đánh trùm.

## 17 · Trải nghiệm menu, túi đồ và khả năng tiếp cận
> Thử mua đồ, so trang bị và trang bị kỹ năng chỉ bằng bàn phím. Lặp lại bằng một tay trên điện thoại.

- [ ] P0 Đưa tiêu điểm vào cửa sổ vừa mở và trả về nút cũ khi đóng.
- [ ] P0 Kiểm tra Esc, nút quay lại và thao tác chạm ngoài trên các lớp cửa sổ.
- [ ] P0 Cung cấp mô tả chữ cho các nút chỉ có biểu tượng.
- [ ] P0 Không dùng riêng màu để phân biệt phẩm chất hoặc trạng thái nguy hiểm.
- [ ] P0 Kiểm tra dấu tiếng Việt, tên dài và giá trị tiền lớn ở cỡ chữ tăng 150%.
- [ ] P1 Thêm tìm kiếm không dấu và bộ lọc theo loại, cấp, nghề, phẩm chất.
- [ ] P1 Cho khóa vật phẩm yêu thích và loại chúng khỏi thao tác bán hàng loạt.
- [ ] P1 Giữ bộ lọc, vị trí cuộn và mục đang chọn sau khi giao dịch.
- [ ] P1 Thêm chế độ tương phản cao và giảm chuyển động đồng bộ toàn game.
- [ ] P2 Cho tùy chỉnh mức chi tiết của chú thích theo kinh nghiệm người chơi.

## 18 · Âm thanh, âm nhạc và phản hồi
> Chơi với âm nhạc tắt rồi với toàn bộ âm thanh tắt. Mọi thông tin quan trọng vẫn cần được truyền đạt.

- [ ] P0 Tách âm lượng tổng, nhạc, môi trường, kỹ năng, giao diện và hội thoại.
- [ ] P0 Giới hạn số âm thanh cùng loại phát đồng thời trong trận đông.
- [ ] P0 Giảm âm lượng hoặc tạm dừng khi chuyển khỏi cửa sổ game theo cài đặt.
- [ ] P1 Đổi tiếng bước chân theo nền gỗ, đá, đất, nước và tuyết.
- [ ] P1 Đồng bộ tiếng vó ngựa, bánh xe và tiếng phanh với chuyển động xe.
- [ ] P1 Đặt âm thanh chợ, lò rèn, suối và bếp theo khoảng cách.
- [ ] P1 Giảm âm thanh ngoài phố khi vào nhà và phục hồi khi ra cửa.
- [ ] P1 Chuyển lớp nhạc theo ngày đêm, nguy hiểm và nhịp giao chiến.
- [ ] P2 Thêm nhạc chủ đề riêng cho từng giới và biến tấu khi có sự kiện.
- [ ] P2 Thêm phụ đề định hướng cho tiếng gọi, dấu hiệu trùm và đoàn xe tới gần.

## 19 · Chơi mạng, tổ đội và bang hội
> Dùng hai tài khoản, mô phỏng một bên mất kết nối giữa giao dịch hoặc phó bản rồi kiểm tra trạng thái cả hai bên.

- [ ] P0 Đồng bộ vị trí người chơi trong nhà để người ngoài không thấy họ đứng chắn cửa.
- [ ] P0 Xác nhận trạng thái chết, hồi sinh, nhặt đồ và phần thưởng bằng máy chủ.
- [ ] P0 Cho kết nối lại vào đúng tổ đội và phiên chơi nếu phiên còn hiệu lực.
- [ ] P0 Hiển thị độ trễ và trạng thái đang kết nối lại ngay khi cần.
- [ ] P1 Thêm đánh dấu vị trí, gọi hỗ trợ và thông báo sẵn sàng trong tổ đội.
- [ ] P1 Cho thỏa thuận quy tắc chia vật phẩm trước khi vào phó bản.
- [ ] P1 Thêm nhật ký kho bang, quyền rút đồ và lịch sử thay đổi vai trò.
- [ ] P1 Cho chặn, tắt tiếng và báo cáo người chơi từ cửa sổ trò chuyện.
- [ ] P2 Tổ chức đoàn buôn liên bang và nhiệm vụ hộ tống nhiều chặng.
- [ ] P2 Tạo mùa thi đấu với luật, lịch, cách tính điểm và thưởng công khai.

## 20 · Hiệu năng, thiết bị và tải nội dung
> Đo thời gian khung hình ở quảng trường, chợ, bãi săn và trong nhà. Ghi cấu hình máy, phiên bản trình duyệt và số người trong cảnh.

- [ ] P0 Đo thời gian từ mở game tới khi điều khiển được nhân vật đầu tiên.
- [ ] P0 Ghi thời gian khung hình trung vị và phân vị 95 thay vì chỉ nhìn FPS trung bình.
- [ ] P0 Kiểm tra bộ nhớ sau 30 lần ra vào nhà, đổi vùng và mở bản đồ.
- [ ] P0 Đưa bộ dựng 3D nặng ra khỏi luồng tải đăng nhập khi có thể.
- [ ] P0 Chuẩn bị phương án khi WebGL không khả dụng hoặc mất ngữ cảnh đồ họa.
- [ ] P1 Dùng mô hình ít chi tiết hơn cho các mái nhà, người và cây ở xa.
- [ ] P1 Giảm tần suất cập nhật hoạt ảnh ngoài màn hình theo khoảng cách.
- [ ] P1 Dùng chung vật liệu, hình học và lô vẽ cho hàng hóa lặp lại.
- [ ] P1 Cung cấp cấu hình thấp, vừa, cao và lựa chọn tự điều chỉnh theo thiết bị.
- [ ] P2 Tải từng khu phố khi tiến gần và giải phóng khi đã đi xa đủ lâu.

## 21 · Dữ liệu, độ ổn định và công cụ phát triển
> Dùng bản sao dữ liệu thử nghiệm để nâng phiên bản, khôi phục và so sánh trạng thái nhân vật trước sau.

- [ ] P0 Đặt phiên bản cho dữ liệu lưu và kiểm thử chuyển đổi từ các bản cũ.
- [ ] P0 Kiểm tra số lượng vật phẩm, tiền và chỉ số không âm sau mọi giao dịch.
- [ ] P0 Tách tài khoản quản trị thử nghiệm khỏi bản công khai.
- [ ] P0 Kiểm tra quyền thao tác quản trị trên máy chủ cho từng chức năng.
- [ ] P0 Tự động sao lưu và định kỳ diễn tập khôi phục một nhân vật.
- [ ] P1 Ghi mã phiên chơi, vùng, hạt giống và phiên bản khi báo lỗi bản đồ.
- [ ] P1 Tạo công cụ xem trước mô hình quái, trang bị và hiệu ứng theo từng cấp đồ họa.
- [ ] P1 Tạo trình xem đường đi của cư dân, điểm dừng xe và vùng tương tác.
- [ ] P1 Kiểm tra dữ liệu nội dung thiếu tên, thiếu biểu tượng hoặc liên kết hỏng khi dựng game.
- [ ] P2 Cho thiết kế một khu phố từ tệp cấu hình rồi xem trước mà không sửa mã kết xuất.

## 22 · Kiểm thử, phát hành và vận hành
> Thực hiện một lần phát hành thử từ bản sạch đến khi có người đăng nhập, mua đồ, ra khỏi game và tải lại thành công.

- [ ] P0 Chạy kiểm tra kiểu dữ liệu, kiểm thử tự động và bản dựng trước mỗi đợt phát hành.
- [ ] P0 Tạo bài kiểm thử toàn tuyến đăng ký, tạo nhân vật, vào thành, đi săn, lưu và tải lại.
- [ ] P0 Chụp ảnh tham chiếu cố định cho phố chợ, nội thất, bản đồ và trận đánh.
- [ ] P0 Chuẩn bị cách quay lại phiên bản trước khi phát hiện lỗi nghiêm trọng.
- [ ] P0 Ghi rõ thay đổi ảnh hưởng đến dữ liệu lưu, giá cả và sức mạnh nhân vật.
- [ ] P1 Theo dõi tỷ lệ hoàn thành nhập môn và nguyên nhân người chơi rời game sớm.
- [ ] P1 Mở biểu mẫu báo lỗi có bước tái hiện, kết quả mong đợi và tùy chọn gửi ảnh.
- [ ] P1 Mời nhóm người chơi thiết bị yếu thử mỗi bản cập nhật đồ họa.
- [ ] P1 So sánh phản hồi của người chơi mới và người chơi lâu năm trước khi đổi cân bằng.
- [ ] P2 Xây lịch nội dung theo mùa gồm sự kiện, tuần sửa lỗi và thời gian đo tác động.
