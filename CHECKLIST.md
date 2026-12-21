# Cửu Khê Giới · Vụ Mạch — Implementation checklist

Nguồn chuẩn: bộ tài liệu đồng bộ V0.2, bổ sung bằng ba bible V0.1 ở những phần không bị thay thế. Checkbox chỉ đánh dấu sau khi đã thực hiện và kiểm tra. Đây là tiến độ code, không phải chứng nhận production.

## 0. Canon và nền dự án
- [x] Lưu bản văn trích xuất của tài liệu để tra cứu trong repository.
- [x] Ghi lại canon, stable IDs và hai ADR pending.
- [x] Monorepo web client / game server / content / protocol / tests.
- [x] Phaser + TypeScript + Vite, DOM UI tiếng Việt.
- [x] ASP.NET Core .NET 10 authoritative backend.
- [x] Schema và content validation.
- [x] README có hướng dẫn chạy, kiểm thử và giới hạn bản hiện tại.

## 1. Playable foundation — mục tiêu batch đầu
- [x] Bốn origin giữ nguyên ORG_*; initial affiliation độc lập faction membership.
- [x] Tạo nhân vật local development; validate tên Unicode ở server.
- [x] Bản đồ origin dạng draft có collision, điểm tương tác và lớp foreground.
- [x] Movement được server validate; client render và gửi input intent.
- [x] Q0001_BITTER_WATER dùng chung ID, origin lens và objective variants.
- [x] Server kiểm tra thu thập, quan sát, nhận việc và giao thưởng. UI hiển thị lời thoại mẫu từ dữ liệu Q0001.
- [x] Server lưu cấp tri thức và nguồn. Đã kiểm thử HEARD → OBSERVED → VERIFIED → UNDERSTOOD. Trong Q0001 chỉ mở OBSERVED.
- [x] UI mở theo server capability; không dùng số phút chơi.
- [x] Inventory, sổ thảo dược, quest tracker, hội thoại và knowledge journal.
- [x] Khung chân dung, sinh lực, tiền đồng, bản đồ nhỏ và thanh kỹ năng cố định phía dưới.
- [x] Tập chiêu khi khám phá, có hoạt ảnh và thời gian hồi do server tính, giữ NPC quê nhà an toàn khi tập chiêu.
- [x] Hồ sơ, hướng dẫn, thiết lập lưu theo trình duyệt, nhiệm vụ có dẫn đường.
- [x] Bản đồ Thanh Khê Phủ có năm địa điểm và bản đồ khu vực theo xuất thân.
- [x] Reward idempotent, kiểm tra khoảng cách và điều kiện server.
- [x] Reload/reconnect giữ tiến trình đã commit.
- [x] Bàn phím, chuột, nút chạm và cần di chuyển ở kích thước mô phỏng 844×390.
- [x] Hiển thị trạng thái tải, túi trống, lỗi yêu cầu và mất kết nối.
- [x] Automated server/domain + browser flow checks và ảnh kiểm tra desktop/mobile.
- [x] Đánh dấu rõ art draft/candidate, không tự duyệt production art.

### Bờ đông và chợ thử
- [x] Nối bốn cảnh bờ đông riêng, đường qua cầu hai chiều, camera theo người chơi và địa đồ mở rộng.
- [x] Bốn chủ quầy có cử chỉ, ba người đi đường bổ sung, hàng và lời chào theo vùng.
- [x] Khung đồng, sổ giấy, biểu tượng hàng hóa và hiệu ứng theo đòn đánh, né, đỡ và bốn sở trường. Ghi hướng mỹ thuật trong [AGENTS.md](AGENTS.md).
- [x] Mua linh thạch, đổi đặc sản, bán lại cho NPC. Máy chủ xác minh quầy, khoảng cách, giá và số dư.
- [x] Ký gửi và rút hàng, trao đổi giữa hai nhân vật, chặn tự mua, khóa vật phẩm nhiệm vụ, kiểm tra hai yêu cầu tranh cùng một món.
- [ ] Chốt công thức giá, nguồn thu lặp lại, lịch chợ, tồn kho và phí theo cốt truyện.

### Mobile web · [b.md](docs/b.md)

- [x] Tự nhận diện cảm ứng, yêu cầu toàn màn hình ngang sau thao tác, [hướng dẫn xoay](docs/art/chapter/phone-rotate.png) khi trình duyệt từ chối.
- [x] [HUD cảm ứng](docs/art/chapter/phone-844.png), cần di chuyển, né, đỡ, dùng chiêu và bình, [menu](docs/art/chapter/phone-menu.png) và [thư viện](docs/art/chapter/phone-fitting.png).
- [x] Máy tính có khung xem thử tại [mobile.html](http://127.0.0.1:5173/mobile.html). Mô phỏng 568×320, 667×375, 844×390 và 932×430 trong Chromium.
- [ ] Đối chiếu vùng khuyết màn hình, cử chỉ hệ thống và khóa hướng trên Safari iOS và Chrome Android thật.

### Bốn xuất thân và tuyến cấp 1–5

- [x] Mỗi cặp xuất thân và giới tính có 24 khung động riêng. [Video](docs/art/chapter/hero-motion.mp4) · [So sánh tư thế](docs/art/chapter/hero-motion.png) · [Chạy ở Bến Bắc](docs/art/chapter/hunter-walk.png) · [Kiểm thử](tests/browser/hero-motion.spec.ts)
- [x] Tám tạo hình nam và nữ, bốn giai thoại và bốn cảnh nền. [Đoàn xe](docs/art/chapter/story-logistics-male.png) · [Ngoại viện](docs/art/chapter/story-courtyard-female.png) · [Màn hình ngang](docs/art/chapter/story-mobile.png)
- [x] Lời mời tu tiên, hiệu ứng mở cảnh và đốm sáng. Tôn trọng thiết lập giảm chuyển động và cho vào game ngay.
- [x] [Chỉ số](docs/art/chapter/attributes.png) theo cấp, cảnh giới và ô trang bị. Máy chủ tính giảm hồi, phòng thủ và sát thương.
- [x] Chỉ số quái và đại yêu theo loại và vùng, có thể xem khi chọn mục tiêu.
- [x] Cuộn trong cả bốn tab Thư viện. Giữ ô đã chọn, tìm kiếm và bộ lọc.
- [x] [Tương tác tại chỗ](docs/art/chapter/at-guide.png) theo camera và dùng được bằng chuột, chạm hoặc phím E.
- [x] [Năm cấp](docs/art/chapter/chapters.png), dẫn đường, lựa chọn ở [trạm Bắc](docs/art/chapter/quest-4.png), kiểm tra giao thưởng một lần và tải lại.

### Màn đầu, phòng thử và HUD · [b.md](docs/b.md)

- [x] [Màn đầu](docs/art/gallery/welcome.png) chỉ còn nút vào game và trợ giúp. [Danh sách nhân vật](docs/art/gallery/chooser.png) tách khỏi tạo nhân vật mới.
- [x] Xem toàn thân [nam](docs/art/gallery/preview.png) và [nữ](docs/art/gallery/preview-female.png) trước khi xác nhận. Quay lại chỉnh sửa, chuyển nhân vật và tiếp tục đúng bản lưu.
- [x] Kiểm tra 32 mẫu [mặc thử](docs/art/gallery/fitting.png), mua y phục bằng tiền nhiệm vụ, trang bị, [tải lại](docs/art/gallery/preview-worn.png) và so sánh.
- [x] Căn dấu đóng vào giữa nút. Giữ nút cách họa tiết góc trên màn máy tính và cảm ứng ngang.
- [x] [Thanh nội năng dưới máu và hai ô tài nguyên liền nhau](docs/art/gallery/gauges.png). Kiểm tra thay đổi sau khi thi triển.

### Tham Lang Thành · [b.md](docs/b.md)

- [x] [Thư viện](docs/art/gallery/herbs.png) có 248 dược liệu thuộc 31 nhóm, tra công thức và số lượng đang giữ.
- [x] [72 đan phương](docs/art/gallery/brew.png) dùng 3 hoặc 4 nguyên liệu. Kiểm tra thiếu vị, lặp lệnh, quầy NPC và chợ người chơi.
- [x] [Bốn khu](docs/art/gallery/city-map.png) có NPC riêng. Kiểm tra đi bộ, truyền tống, miễn sát thương trực tiếp và diện rộng trong thành.
- [x] Kiểm tra 8 lần thi triển nối tiếp đến cạn nội năng, uống bình và thi triển lại. Kiểm tra quà bản lưu v2 khi lên v3.

### Thư viện, nội năng và ngoại vực · [b.md](docs/b.md)

- [x] Đổi cách dựng năm ngoại vực, bổ sung chất liệu tại vị trí camera và giữ nguyên va chạm. Kiểm tra [hang động](docs/art/gallery/field-grotto.png), [cấm địa](docs/art/gallery/field-seal.png), [liên thác](docs/art/gallery/field-cascade.png), [sa mạc](docs/art/gallery/field-dunes.png) và [ngoại ô](docs/art/gallery/boss.png).
- [x] Tách [Thư viện](docs/art/gallery/arts.png) và hồ sơ thành hai nhóm riêng. Kiểm tra mở bằng biểu tượng và phím K, thay chiêu, tháo và tải lại.
- [x] [Thanh dưới](docs/art/gallery/field.png) có bốn công pháp, ba bảo vật, vũ khí, hai ô tài nguyên, đánh thường và sở trường. Giữ Né và Đỡ trên bàn phím.
- [x] Kiểm tra 200 máu, 200 nội năng ban đầu, trần theo cảnh giới, mức tiêu hao riêng của 100 công pháp, hồi, từ chối khi thiếu, gửi lại lệnh và chuyển bản lưu v1 sang v2.
- [x] Sửa lỗi xe tiêu cắt góc ở cầu phía nam. [Kiểm tra đường đi](tests/browser/routes.spec.ts) qua 180 tình huống và chạy lại ba chuyến từ Bến Lê đến Trạm Đông Điền.
- [x] Kiểm tra hình học chín thế đánh, ranh giới tầm 428 và 429, đánh vào khoảng trống, sát thương và hoạt ảnh của 195 chiêu có thể trang bị.

### Ngoại vực và đồ giám

- [x] Làm lại tranh cho 255 mục. Lưu prompt, mã kiểm tra ảnh và liên kết ID trong [manifest](art/manifest.json).
- [x] Thử 195 chiêu ở đúng ô. Kiểm tra tách biệt 180 cặp thế đánh và tác dụng, 21 nội tại sử dụng được, trạng thái, tầm đánh và thưởng kết liễu diện rộng.
- [x] Thử [khắc ấn](docs/art/gallery/mark.png) và phá ấn giữa hai máy khách. Xác nhận sinh lực từ 200 xuống 174 rồi 116 và xóa ấn.
- [ ] Cân bằng PvP sau khi thử nhiều bộ chiêu với người chơi.

- [x] Năm vùng chung 6.000 × 4.000, 15 trạm, lối đi theo địa hình, trở về đúng xuất thân.
- [x] PvP ở trạm và trong nhiệm vụ, săn thú, vận tiêu, cướp tiêu, hồi sinh. Kiểm tra đòn kết liễu, trợ chiến, lệnh lặp và ngày mới.
- [x] Ba loại tinh anh mỗi vùng, cấm địa tăng sức mạnh. Giữ vật phẩm đại yêu cho người đánh đòn cuối.
- [x] [Hồ sơ và đồ giám](docs/chien-dau-do-giam.md) có sửa tên, giới thiệu, chiến lực, cảnh giới, giới thiệu quan hệ và thống kê.
- [x] Tám ô kỹ năng. 96 công pháp, 4 bí pháp trưng bày, 120 cổ vật và 3 món Thần phẩm. Đồ giám có tìm kiếm, bộ lọc, điển tích và xem trước hiệu ứng.
- [x] Trang bị mũ, áo, vũ khí, cánh, 32 y phục, mua và nhận quà. Máy chủ kiểm tra quyền sở hữu, vị trí gắn và hạn mức cảnh giới.
- [ ] Cân bằng theo thời lượng chơi thực tế, duyệt hình chuyển động trên từng tư thế, thiết kế nhiệm vụ riêng cho phần thưởng hiếm.
- [ ] Kết bạn và lập ước đạo lữ khi có đặc tả.

## 2. Foundation production
- [ ] PostgreSQL 18, migrations và transactional outbox.
- [ ] Account, register/login, verification, server directory, ba character slots.
- [ ] Account/server anti-reroll entitlement 30 ngày.
- [ ] One-time WSS tickets, session ownership và disconnect grace.
- [ ] Fixed tick zone runtime, AOI, snapshot, prediction/reconciliation.
- [ ] Structured telemetry, rate limits và backup/restore.

- [ ] Hội thoại theo điều kiện, chỉ trả lựa chọn server cho phép. Mở rộng tri thức theo nguồn truyền.
- [x] Tách cảnh, NPC, đạo cụ, tọa độ và va chạm cho bốn xuất thân.
- [ ] Hoàn chỉnh các đoạn mở đầu riêng, kiểm thử thời lượng và hội tụ tại Vọng Khê.

## 3. Mortal / First Blood
- [ ] Đưa tuyến Q0002–Q0004 từ bản chơi riêng sang Vọng Khê chung, thêm lịch NPC.
- [x] Nham Thử có đánh, né, đỡ. Máy chủ quyết định sinh lực, hồi chiêu và mẫu lông.
- [x] Bốn sở trường phàm nhân có biểu tượng, hồi chiêu và hiệu ứng riêng.
- [x] Lưu trận khi ngắt kết nối, hỗ trợ dưới 20% sinh lực và hội thoại Diệp Ninh theo dấu vết.
- [x] Chết và hồi sinh tại trạm ngoài trận hướng dẫn.
- [ ] Evidence economy, personal/world/historical/rumor/NPC belief separation.

## 4. First Contact / First Qi
- [ ] Mở rộng Q0005 từ điểm tương tác Khe Cạn sang bản đồ hang riêng và tổ đội 1–4.
- [ ] HOST_OWNED / SHARED_OBJECTIVE / ASSIST_ONLY và checkpoint late join.
- [ ] ADR-SPIRIT-ROOT được user duyệt trước khi implement roll/reveal.
- [ ] ADR-FIRST-CULTIVATION-TIMELINE được user duyệt; T1 chỉ là working baseline.
- [ ] First Contact kết thúc Q0005; First Qi/Q0010 tách milestone.
- [ ] Tu luyện density/breath/pressure/element/fatigue/mastery authoritative.

## 5. Full V0.1
- [ ] Q0012 luyện đan, crafting, provenance và evidence consumption.
- [ ] Q0015 progression Vân Trúc / Tán Tu; membership history.
- [ ] Balance: origin expected combat/progression delta sau Q0015 trong ±5%.
- [ ] Living world: NPC, contamination, market, rumor và seasons.
- [ ] Q0020/Q0024/Q0028 điều tra Nghịch Triều.
- [ ] Q0031 chuẩn bị Trúc Cơ, ba phương pháp.
- [ ] Q0035 Khóa Mạch / Phá Trận / Phân Lưu, personal ending tách world outcome.
- [ ] Q0039 breakthrough, scar/recovery và epilogue.

## 6. Art, QA và phát hành
- [x] Q0001 giữ ảnh đứng và chân dung gốc. Các khung chuyển động mới gồm chạy hai góc nhìn, cúi hái, quan sát, chào, trao đồ và người đi đường. Xem [video thường và chậm](docs/art/character-motion.mp4).
- [x] Kiểm tra chân trụ trong mô phỏng khớp khi đi và chạy 8 hướng, bước chậm ở 120 Hz mô phỏng và động tác cúi hái thuốc.
- [ ] Stable asset registry, references, provenance, candidate/approved separation.
- [ ] Asset gallery, atlas builder, pivot/alpha/import validation.
- [ ] Named NPC/player rig/faction language qua human art review.
- [ ] Tiled production maps: connectivity, collision, trigger, objective reachability.
- [ ] Vietnamese/accessibility/safe-area/reduced-motion review.
- [ ] CI visual baselines, load test và thiết bị mục tiêu thực tế.
- [ ] Capacitor Android lifecycle/reconnect/secure storage.
- [ ] Staging và production rollout riêng khi được yêu cầu.

## Kết quả bản chơi đầu tiên

Chạy theo [README](README.md). Bản hiện dùng file JSON, bốn bản đồ cá nhân, năm bản đồ chung và hình thử nghiệm. Các phần 2–6 vẫn còn việc.

- `npm run build` qua kiểm tra TypeScript, schema, đường tới mục tiêu và đóng gói. Có cảnh báo kích thước gói Phaser.
- `npm test` qua cả bốn xuất thân, gồm gọi lặp, kiểm tra quyền, khoảng cách, mua bán NPC, đổi hàng, mua đồng thời, tranh đòn kết liễu, hồi sinh, mốc nửa đêm Việt Nam, cảnh giới, trang bị, sát thương và đọc lại dữ liệu.
- `npm run test:browser` đã qua 31 bài kiểm thử trên Chrome và mô phỏng chuyển động. Đã đi từ vùng khởi đầu tới từng quầy, đối chiếu ảnh nền dược quán, thử ký gửi, rút và mua Kim cúc khô giữa hai phiên Chrome riêng, kiểm tra nối lại và điều khiển trên màn hình ngang. Đã thử truyền tống, PvP, cướp tiêu, đi bộ giao hàng, đánh đại yêu, đổi hồ sơ và lưu trang bị.
- Đã so sánh hình vẽ của 255 mục trong đồ giám và hai thời điểm của từng hiệu ứng trong 223 công pháp, cổ vật. Xem [ảnh hồ sơ](docs/art/gallery/identity.png), [công pháp](docs/art/gallery/arts.png), [cổ vật](docs/art/gallery/treasures.png) và [trang phục](docs/art/gallery/costumes.png).
- Ảnh desktop và mobile được ghi trong `test-results/`. Chưa đối chiếu baseline tự động hoặc đo hiệu năng thiết bị thật.

## Cập nhật theo [b.md](docs/b.md) · 0.2.0-draft.12

- [x] Giảm kích cỡ HUD cảm ứng và thử năm khung ngang bao gồm 852 × 393.
- [x] Ghép tư thế vũ khí với đòn thường và chiêu, canh lúc buông dây, vệt chém và điểm chạm. Xem [giương cung](docs/art/chapter/hunter-bow.png), [chạy với Lam Khói](docs/art/chapter/running-robe8.png) và [ra kiếm](docs/art/chapter/robe8-sword.png).
- [x] Dùng 16 tư thế cho mỗi bộ trong 32 y phục. Kiểm tra riêng 48 tư thế cung và kiếm của tám tạo hình xuất thân. Xem các bộ [1–8](docs/art/chapter/motion-0.png), [9–16](docs/art/chapter/motion-1.png), [17–24](docs/art/chapter/motion-2.png), [25–32](docs/art/chapter/motion-3.png) và [các tư thế vũ khí](docs/art/chapter/motion-4.png).
- [x] Nối 55 chặng sau Khe Cạn. Kiểm tra lệnh giao hàng, luyện bình, ra chiêu, săn thú và tinh anh qua máy chủ đến lựa chọn cuối cấp 60. Lượt thử trình duyệt đi qua [Đan Các](docs/art/chapter/chapter-7.png), đạt cấp 8 và thông tầng đầu.
- [x] Kiểm tra [15 lần thử luyện](docs/art/chapter/trial.png) và khóa yêu cầu sai tầng. Hiển thị các điều kiện do máy chủ trả về.
- [x] Nhạc theo vùng và giao chiến, tiếng động môi trường, UI, vũ khí, yêu thú, giao dịch, nhiệm vụ và điều chỉnh âm lượng.
- [ ] Kiểm tra vùng an toàn của tai thỏ, độ mượt, âm lượng và chế độ im lặng trên Safari iPhone 15 thật.

## Sân luyện trong Thư viện · [b.md](docs/b.md)

- [x] Dựng sân luyện, bốn tư thế mộc nhân và 16 nét hiệu ứng. Kiểm tra kích thước, ảnh và lời nhắc sinh ảnh trong manifest.
- [x] Dùng chung tư thế, hướng đánh, thời lượng và đường chiêu giữa sân luyện và bản đồ. Phân biệt 100 công pháp, 71 bảo vật chủ động, 29 vũ khí và 23 món mặc thử. Giữ bảy mục chỉ trưng bày.
- [x] Dùng cùng thông tin chiêu ở Thư viện và thanh kỹ năng. Tách phần xem thử khỏi lệnh thi triển, trang bị, máu, nội năng và thuần thục.
- [x] Kiểm tra [255 biểu tượng, 223 cảnh và phạm vi mộc nhân](tests/browser/artwork.spec.ts), gồm cả điểm dừng sau khi kéo hoặc đẩy. Máy chủ kiểm tra 195 chiêu có thể dùng.
- [x] Kiểm tra [phát lại, giảm chuyển động, tua, phóng to và thu nhỏ](tests/browser/practice.spec.ts) trong Chrome. Đối chiếu [màn hình máy tính](docs/art/practice/chain.png), [màn hình ngang](docs/art/practice/ding.png) và [video 10 chiêu](docs/art/practice/san-luyen.mp4).
- [ ] Thử cảm ứng và tốc độ vẽ sân luyện trên Safari iPhone thật.

## Tham Lang Thành và tông môn · 0.2.0-draft.13

- [x] Dùng cùng tọa độ người giữ động cho máy chủ, hình NPC và bản đồ của bốn quê. Kiểm tra đường đến cửa, chặn vào sớm và đột phá ngoài động.
- [x] Thêm thông báo Hậu kỳ, bế quan riêng tại Động Tĩnh Khê và trở về sau khi phá cảnh.
- [x] Bốn kênh truyền âm, thiệp kết giao và thư riêng. Đối chiếu hai trình duyệt khi chuyển từ người lạ sang bạn.
- [x] Thêm bảy điểm giao dịch và bốn nguồn vật liệu gồm đại yêu, lệnh trừ yêu, quầy khoáng và linh điền. Kiểm tra đòn kết liễu, hoàn giá, trả đồ, kết phiên sau khởi động và đổi bảo.
- [x] Lập tông từ Nguyên Anh với 50 linh thạch, duyệt bái thiếp, tách bản đồ Vân Đài Sơn theo tông môn, tu học, luyện khí, diễn võ, thu hoạch và nâng bậc.
- [x] Đồng bộ mã tiền tệ cũ, sáu vật liệu, mười khí phổ và ba trang di cảo giữa Kho Khoáng, lò, Thư viện, Sổ tay và túi. Đối chiếu ảnh trên Chrome máy tính và màn hình ngang.
- [x] Kiểm tra nhân vật tự hành nhận lệnh, săn đủ ba thú, nhận thưởng và giữ định danh qua lần tải lại. Danh sách do máy chủ quản lý.
- [x] Kiểm tra 692 lượt tìm đường giữa các trạm và xác nhận 50 nhân vật cũ tải lại đúng xuất thân, tiền, cảnh giới và trang bị.

## Thành, ngoại vực, giao diện và vận hành · 0.2.0-draft.14

- [x] Vẽ bốn khu phố, 11 nội thất và năm ngoại vực. Đối chiếu điểm tương tác, bậc thềm, đường đi và vị trí vào thành.
- [x] Cho nhân vật đi lại và giao dịch trong nhà, hiện đúng khách cùng phòng và trở về đúng cửa.
- [x] Bổ sung tư thế lấy đà, vồ, va chạm và thu đòn của yêu thú. Kiểm tra dấu thời gian đòn đánh từ máy chủ.
- [x] Dùng tranh giấy, bảng sơn, nút đóng, ô nhập và danh sách cuộn chung. Xem lại ảnh Thư viện, Truyền âm và HUD ở máy tính và màn hình ngang.
- [x] Tăng sinh lực theo cấp và cảnh giới, điều chỉnh vũ khí, bí pháp và cổ bảo. Kiểm tra sát thương, hồi máu và các điều kiện theo máu tối đa.
- [x] Mở thử cổng LAN 5175, kiểm tra màn tạo nhân vật qua IPv4 và giữ trang quản trị trên loopback.
- [x] Kiểm tra 8 phiên WebSocket, bản tin rút gọn, di chuyển đồng bộ, cách ly phòng, kết nối lại và luồng giao dịch nhiều người.
- [x] Đăng nhập Sổ quản thành, theo dõi người chơi, cáo thị, quản lý truyền âm, nhật ký và đăng xuất.
- [ ] Đo tải dài hạn trên nhiều thiết bị thật và mạng khác nhau trước khi phát hành.

## Nhật ký

- 2026-12-20 — Truyền âm lưu thư chưa đọc theo từng người gửi, giữ lời đang soạn khi kết bạn và đồng bộ dấu báo trên khung chơi. Đã kiểm tra gửi đồng thời, xác nhận trùng, tải lại và quyền đọc bằng máy chủ và Chrome.

- 2026-12-19 — Bản 0.2.0-draft.13 mở [Truyền âm, bế quan và tông môn](README.md#truyền-âm-bế-quan-và-tông-môn).

- 2026-12-19 — Bổ sung [sân luyện](docs/chien-dau-do-giam.md#sân-luyện-trong-thư-viện) cho Công pháp và Cổ vật.

- 2026-12-18 — Bản 0.2.0-draft.12 theo [b.md](docs/b.md). Xem [hướng dẫn chơi](README.md) và [hình kiểm tra](docs/art/chapter/phone-852.png).

- 2026-12-16 — Đồng bộ tám tạo hình từ lúc tạo nhân vật đến khi di chuyển, tương tác, xem chiêu và giao đấu. Giữ dữ liệu nhân vật đã lưu.
- 2026-12-16 — Bản 0.2.0-draft.11 thêm bốn giai thoại, tuyến nhiệm vụ cấp 1–5 và chỉ số chiến đấu.
- 2026-12-16 — Bản 0.2.0-draft.10 cập nhật luồng vào game, thử trang phục, thanh chỉ số và nút đóng.

- 2026-12-16 — Bản 0.2.0-draft.9 thêm Tham Lang Thành, dược liệu, hai bình và luyện đan. Xem [hướng dẫn](README.md#tham-lang-thành-và-luyện-đan).
- 2026-12-16 — Bản 0.2.0-draft.8 tách Thư viện, cập nhật thanh chiêu, máu, nội năng và địa hình ngoại vực. Xem [điều khiển](README.md#điều-khiển-trong-game).
- 2026-12-15 — Bản 0.2.0-draft.7 có [công pháp, kỳ vật và phối trang bị](docs/chien-dau-do-giam.md) theo yêu cầu trong [b.md](docs/b.md).
- 2026-12-15 — Bản 0.2.0-draft.6 có [đồ giám](README.md#hồ-sơ-và-đồ-giám), trang bị, cảnh giới, bốn địa hình mới thay bản phác và 15 loài tinh anh.
- 2026-12-15 — Bản 0.2.0-draft.5 có [truyền tống, PvP, vận tiêu và boss hằng ngày](README.md#năm-vùng-chung).
- 2026-12-15 — Bản 0.2.0-draft.4 bổ sung bốn khu bờ đông, hiệu ứng chiêu, quầy hàng và [chợ người chơi](README.md#quầy-hàng-và-chợ).
- 2026-12-15 — Bản 0.2.0-draft.3 bổ sung giao diện người chơi và tập chiêu ngoài trận. Đã kiểm tra chọn địa điểm bằng chuột và chạm, hồi chiêu, lưu thiết lập và dẫn đường.
- 2026-12-15 — Bản 0.2.0-draft.2 có bốn bản đồ, Nham Thử và Diệp Ninh. Xem [hướng dẫn thử kỹ năng](README.md#chơi-thử).
- 2026-12-15 — Khôi phục people.png, bổ sung các khung chuyển động theo ảnh tham chiếu. Kiểm thử mã ảnh, tư thế nghỉ, chân dung và các khung bước chân trong [artwork.spec.ts](tests/browser/artwork.spec.ts).
- 2026-12-15 — Hoàn thành bản local Q0001. Xem [manifest hình thử](art/manifest.json).
- 2026-12-15: Khởi tạo checklist từ V0.2; bắt đầu playable foundation. Chưa chốt thêm ADR canon.

## Draft.15 · tài khoản, hồ sơ và thú cưỡi

[Xem video chơi thử](docs/art/draft15/thu-cuoi.mp4) · [Hai nhân vật ngoài trạm](docs/art/draft15/riding-visitor.png)

- [x] Màn đầu có đăng ký, đăng nhập, đăng xuất và chơi khách. Kiểm tra đổi thiết bị bằng phiên trình duyệt riêng, giữ lối vào cho bản lưu khách.
- [x] Tách 12 ô trang bị khỏi Tổng quan, thêm tab Thú cưỡi và phím N. Dùng chung chân dung toàn thân và y phục đã chọn.
- [x] Tạo 16 bảng thú, 1 bảng người cưỡi theo xuất thân và 4 bảng theo y phục. Kiểm tra 256 tư thế của 32 con cùng hình ngồi cưỡi. Đo lại tọa độ bằng `node scripts/mount-frames.cjs` khi thay tranh.
- [x] Kiểm tra giá, cấp, quyền sở hữu, lưu thú đang cưỡi, tốc độ và gửi lại lệnh mua trên máy chủ. Thử nâng bản lưu cũ với 52 nhân vật và 12 cư dân tự hành.
- [x] Xem ảnh chụp máy tính và điện thoại giả lập nằm ngang. [Xem hướng dẫn và hình đối chiếu](README.md#tài-khoản-và-thú-cưỡi).

## Draft.16 · Thư viện, ngoại vực và vận hành

- [x] Thư viện K có năm mục chỉ để xem. Mua ở NPC Tham Lang Thành, chọn ô từ C hoặc N để học, nhận và trang bị. Kiểm tra cả lệnh mua gửi trực tiếp đến máy chủ.
- [x] Hồ sơ hiển thị hình cưỡi theo người và áo đang chọn. Kiểm tra 320 tư thế của 40 con, khóa tám con Thái cổ, kiểm tra chỉ số khi đổi hoặc xuống thú.
- [x] Năm ngoại vực 9.000 × 4.000, mỗi vùng có năm trạm và 33 điểm xuất hiện tính cả đại yêu. Đối chiếu trạm phía đông trên máy tính và màn hình ngang, thử 980 lượt đường đi ở các nhịp mạng. Tách tên và máu khi áp sát.
- [x] CMS đăng và gỡ tin, mở hội, phát quà, đếm lượt tham gia và kết thúc sớm. Thử nhận quà rồi mua thú, từ chối nhận lặp và hết hạn cả sau khi nạp lại bản lưu.
- [x] Kiểm tra build web, publish .NET, bộ test máy chủ, 44 ca trình duyệt, nguồn công khai và cổng quản trị riêng. Kịch bản VPS qua kiểm tra Bash, Compose và mô phỏng chuyển dịch vụ. [Hướng dẫn triển khai](docs/deploy.html).
- [ ] Kiểm tra trên VPS thật khi chủ máy chạy deploy.sh, gồm Nginx, Docker, chứng chỉ, đường hầm SSH, WebSocket và phục hồi bản sao. Chưa thay dịch vụ trên ans-game.fun.

## Draft.17 · Ngoại vực, nhân vật và màn hình cảm ứng

- [x] [Lục Thanh Vân](docs/art/draft17/nguyen-anh.png) cấp 48, Nguyên Anh sơ kỳ, 5.000 đồng, 2.000 linh thạch. Kiểm tra đăng nhập, hồ sơ và nhiệm vụ Bậc đá dưới mây. Đã lưu bản sao trước khi thêm nhân vật.
- [x] Cặp chiêu riêng của bốn xuất thân đồng bộ từ tạo nhân vật đến thanh chiêu. Kiểm tra hai ô còn trống, nội năng, lưu lại và tăng sức mạnh theo cấp, cảnh giới.
- [x] Năm tranh liền, mỗi tranh 1.881 × 836. Kiểm tra đường đi, va chạm, trạm, quái, vận tiêu và đường đến đại yêu. [Sa mạc Lưu Kim](docs/art/draft17/luu-kim.png) dùng cùng tranh ở cả ba góc nhìn.
- [x] Bảng tin mặc định lúc 00:00 giờ Việt Nam hiển thị năm đại yêu cùng vật liệu rơi. Kiểm tra cùng tin hệ thống và hội phát quà.
- [x] [Truyền âm](docs/art/draft17/truyen-am.png) có chân dung, giờ gửi và 16 biểu cảm. Kiểm tra tin riêng, nháp theo người nhận và đồng bộ trạng thái đã đọc.
- [x] [Giá trang bị](docs/art/draft17/gia-vu-khi.png) và thú theo bậc, hiển thị số dư và số còn thiếu. Máy chủ trừ đúng loại tiền, từ chối khi thiếu và xử lý yêu cầu lặp.
- [x] Kiểm tra vị trí tên đại yêu, trạm và ảnh nền của năm vùng ở 568 × 320, 667 × 375, 844 × 390, 932 × 430 và 1.024 × 768. Kiểm tra xoay, cần điều khiển, cụm kỹ năng và khung chat bằng trình duyệt mô phỏng.
- [ ] Đo thời gian khung hình, phản hồi cảm ứng và thử bàn phím thật trên Safari iOS và Chrome Android.
