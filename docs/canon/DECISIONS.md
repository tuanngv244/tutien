# Canon và quyết định triển khai

## Nguồn
`docs/reference/synchronized-v02.txt` là nội dung trích xuất đầy đủ từ attachment V0.2. Ba file `*-v01.txt` là nguồn chi tiết bổ sung, không vượt qua thay đổi V0.2. Attachment V0.2 là bản tổng hợp, không chứa ba replacement documents mà nó nhắc tới.

## Đã khóa theo V0.2
- ORG_HERBALIST_FAMILY / ORG_CARAVAN_HAND / ORG_FALLEN_CLAN / ORG_REFUGEE_HUNTER.
- Origin ≠ Initial affiliation ≠ Faction membership ≠ Cultivation path.
- Quest spine giữ nguyên Q0001–Q0039. Variant không tạo quest ID mới.
- WORLD / PERSONAL / KNOWLEDGE / PARTY_EPHEMERAL tách riêng.
- Knowledge: HEARD, OBSERVED, VERIFIED, UNDERSTOOD, có provenance.
- UI phụ thuộc knowledge/capability do server trả, không elapsed play time.
- Party 1–4: HOST_OWNED / SHARED_OBJECTIVE / ASSIST_ONLY. Chưa implement trong batch đầu.
- Client không quyết định damage, reward, RNG, inventory, quest hay knowledge grants.

## Pending canon approval
- ADR-SPIRIT-ROOT: A roll/reveal ở creation; B roll creation, sealed tới Q0005; C roll tại Q0005. Chưa chọn. Batch đầu không roll hoặc render linh căn.
- ADR-FIRST-CULTIVATION-TIMELINE: T1 working baseline (slice kết thúc Q0005; Q0010 sau 120 phút), chưa phải user approval. Mốc mở tu luyện trong chính truyện còn chờ chốt. Đồ giám dùng các ngưỡng riêng theo yêu cầu mới.

## Phạm vi batch đầu, không phải thay đổi canon
- Chơi Q0001 trong personal development scene, chưa phải shared MMO zone.
- Đăng nhập phát hành, PostgreSQL, combat, Q0002+ và party nằm ở batch sau.
- Repository JSON lưu authoritative state cho local development; sẽ thay bằng PostgreSQL transaction/outbox. Chỉ một process được phép dùng cùng save path.
- Token local development chỉ dành máy cá nhân; không phải hệ thống tài khoản production.
- Chi tiết placement, tên điểm tương tác và stage variants của 3 origin ngoài herbalist là DRAFT do attachment V0.2 chỉ mô tả góc nhìn. Không tự thêm reward: dùng gói Q0001 có sẵn (8 đồng, 1 băng vải, Herbal Notebook).
- Tranh mở đầu và bản đồ là bản thử tạo bằng image_gen. Ảnh art/generated/intro/people.png là nguồn tạo hình gốc cho Q0001. Tư thế đứng và chân dung lấy trực tiếp từ ảnh này. Các khung trong art/generated/motion dùng cho chuyển động và cử chỉ. Khi sửa chuyển động, giữ nguyên khuôn mặt, tỷ lệ cơ thể, trang phục và vật dụng của từng người. Tạo hình vẫn chờ duyệt. Điểm tương tác được vẽ bằng Phaser. Xem art/manifest.json để kiểm tra prompt và trạng thái duyệt.
- Không biểu diễn toàn bộ personal/world knowledge contracts là đã hoàn thành chỉ vì có foundation type.

## Bản thử thứ hai
- Bốn bản đồ mở đầu thuộc từng người chơi. Mỗi tuyến dùng ảnh nền và dữ liệu riêng trong worlds. Dùng chung quy tắc nhiệm vụ và trận bên xe. Vọng Khê Trấn chưa mở.
- Nham Thử xuất hiện khi thu thập đủ ba điểm. Có thể chơi sau khi giao nhiệm vụ để hỗ trợ cả bản lưu cũ. Trận đầu khóa di chuyển tự do và dùng hành động né tại chỗ. Dưới 20% sinh lực, trạng thái ASSISTED ghi nhận trợ giúp. Chỉ WON có mẫu lông.
- Bốn sở trường theo nghề và các chỉ số là bản nháp cho phần hướng dẫn. Chưa mở linh căn hay phép tu luyện. Kiếm gỗ là đạo cụ tập chiêu, chưa có hệ trang bị. Người chơi có thể tập chiêu từ lúc nhập thế. Chỉ trận Nham Thử tính sát thương lên quái và trao vật phẩm.
- Giữ ảnh gốc của hai nhân vật chính và Lương Tế An. Người quản chuyến, người coi viện, người dẫn lối và Diệp Ninh dùng các tạo hình riêng trong art/generated/creek.

## Bờ đông và giao dịch thử · 0.2.0-draft.4

- Theo hướng mỹ thuật đã chọn trong [AGENTS.md](../../AGENTS.md), mỗi tuyến được nối sang bờ đông và có một chủ quầy riêng. Tên quầy, lời chào, đặc sản, giá và hạn mức là dữ liệu thử.
- Giữ 8 đồng phần công của Q0001. Linh thạch là món có thể mua từ NPC và dùng trao đổi theo yêu cầu mới. Dùng chung mã stone để giữ số dư và tin ký gửi của bản lưu cũ.
- Mở sớm mục chợ giữa các nhân vật cùng máy chủ để kiểm thử. Thời điểm mở chính thức, lịch Phiên Chợ Khê Thượng và công thức kinh tế còn chờ. Chỉ hàng trong danh mục thương phẩm mới được ký gửi.
- Giao dịch diễn ra trong một lần ghi trạng thái máy chủ local. Ký gửi tách vật phẩm khỏi túi. Mua xong chuyển tiền hoặc hàng cho chủ tin ngay, kể cả khi họ ngoại tuyến. Trước khi phát hành cần kho giao dịch, đối soát và tài khoản thực.

## Thử nghiệm vùng chung · 0.2.0-draft.5

- Mở trạm từ bốn quê nhà để thử năm vùng chung trước khi hoàn thành tuyến hội tụ chính truyện. Tên vùng, chủng thú, mốc mở và giá thưởng vẫn là dữ liệu thử.
- PvP tự do trong vùng chung, cả khi nhận việc và ở trạm. Vận tiêu, săn thú và cướp tiêu dùng chung địa hình. Chỉ người có lệnh cướp và kết liễu người đang áp tiêu nhận tiền cướp. Hàng nhiệm vụ tách khỏi tài sản cá nhân.
- Theo yêu cầu về đòn kết liễu, mỗi đại yêu có đúng một người nhận trọn vật phẩm. Những người khác đã gây sát thương nhận mỗi người 1 đồng, không phụ thuộc thứ hạng. Mỗi vùng có lịch làm mới lúc 00 giờ Việt Nam.

## Đồ giám thử nghiệm · 0.2.0-draft.6

- Theo [yêu cầu đồ giám](../gallery.md), bản local mở sáu cảnh giới từ Phàm nhân đến Hóa Thần. Đây là tiến trình thử qua số nhiệm vụ và số đại yêu kết liễu. Chưa thay mốc Q0010 hoặc quyết định linh căn.
- Tạm chia 16 công pháp mỗi cảnh giới. Người chơi xem được 4 bí pháp đặc biệt và 3 cổ vật Thần phẩm nhưng chưa thể sở hữu. Cổ vật thường chia 24 món mỗi cấp. 32 y phục chia đều cho hai kiểu nhân vật. Mốc, giá, tên và chỉ số chờ cân bằng.
- Tranh, lớp trang bị và hoạt ảnh dùng chung tư thế, khuôn mặt nhân vật gốc. Mỗi chiêu có hình và tham số chuyển động riêng từ 14 nhóm hiệu ứng. Các món mũ, áo, cánh áp dụng chỉ số thụ động khi trang bị.
- Ngoại ô Vọng Khê giữ đường qua sông. Bốn vùng khác đổi sang hang mỏ, đàn tế, bậc thác và ốc đảo với các vùng va chạm riêng. Dữ liệu boss cũ giữ người kết liễu và trợ chiến khi nâng phiên bản trong ngày.

## Kỳ vật và công pháp thử nghiệm · 0.2.0-draft.7

- Giữ ID, ô trang bị và ngoại hình nhân vật gốc. Phần hình và cơ chế trong bản này thay thế 14 nhóm hiệu ứng của draft.6. Xem [bảng thế đánh và ví dụ phối đồ](../chien-dau-do-giam.md).
- Mở sáu công pháp và tám bảo vật đầu tiên để người chơi thử ngay nhiều cách kết hợp. Giá, mốc mở và cân bằng sát thương vẫn đang thử nghiệm.
- Phạm vi đòn đánh bao gồm cả người chơi và yêu thú trong vùng chung. Mỗi mục tiêu chỉ tính một lần mỗi chiêu. Luật kết liễu, trợ chiến và xử lý vận tiêu giữ nguyên.

## Thanh chiêu và ngoại vực · 0.2.0-draft.8

- Tách Thư viện khỏi hồ sơ. Bốn ô công pháp, ba ô bảo vật và một ô vũ khí luôn độc lập với đánh thường và sở trường. Giữ phím phòng thủ để các nội tại cũ còn dùng được.
- Người phàm có 200 máu và 200 nội năng. Bản thử tạm giữ trần máu cố định, cộng 60 nội năng mỗi cảnh giới và hồi 5 điểm mỗi giây. Máy chủ kiểm tra, trừ nội năng và ghi nhận mục tiêu trong cùng lệnh. Bản lưu v1 chuyển lên v2 một lần, giữ tỷ lệ máu cũ.
- Ảnh nền ngoại vực giữ nguyên vị trí và va chạm. Lớp vật liệu vẽ quanh camera bổ sung chi tiết theo màu và loại địa hình.

## Tham Lang Thành · 0.2.0-draft.9

- Tham Lang Thành là vùng chung cấm PK. Máy chủ chặn cả chọn mục tiêu trực tiếp và sát thương diện rộng. Trạm ngoại vực vẫn cho phép PvP. Vận tiêu không thể dùng thành để đi đường tắt.
- Bỏ hồi chung cho ô 1–8 và hồi nội năng theo giây của draft.8. Giữ khống chế từ đối phương. Các hiệu ứng từng giảm thời gian hồi cho bản thân chuyển sang hoàn nội năng.
- Bản lưu v3 cấp ba bình mỗi loại một lần. Định mức 60 máu, 100 nội năng, giá 4 và 5 đồng, một thang miễn phí mỗi 180 giây, tên NPC và đan phương đều là dữ liệu thử.
- Sở trường X cho người hái thuốc chuyển thành Lướt lá. R và V dành cho mọi xuất thân.

## Màn đầu và phòng thử · 0.2.0-draft.10

- Dùng phiên cục bộ sẵn có. Màn chọn nhân vật chỉ mở khi trình duyệt có bản lưu. Đọc hồ sơ để xem trước, xác nhận bằng Nhập thế hoặc Tiếp tục.
- Tạo hình mặc định lấy từ people.png. 32 bộ mặc thử toàn thân được vẽ theo people.png và vestments.png, sử dụng chung trong thư viện, màn xem nhân vật và tư thế đứng nghỉ. Khi di chuyển hoặc thi triển, bản thử vẫn dùng các khung động và lớp trang phục hiện có.
- Hai thanh chỉ số bên chân dung và hai ô tài nguyên cạnh nhau dưới màn hình dùng chung số liệu máy chủ.

## Bốn giai thoại · 0.2.0-draft.11

- Mỗi xuất thân có tạo hình nam và nữ riêng từ màn tạo nhân vật đến bản đồ, tương tác, giao đấu và xem chiêu. Dùng heroes.png làm mẫu cho tám bộ chuyển động. Xác định nhân vật bằng xuất thân và giới tính của chính người đó, kể cả khách ở vùng chung. Trong lúc tải, hiển thị đúng hình đứng từ màn tạo nhân vật.
- Y phục mua từ Thư viện vẫn dùng mẫu toàn thân theo giới tính khi đứng và lớp áo khi chuyển động. Chưa có bộ chuyển động riêng cho từng y phục.
- Cấp 1–5 đi theo Q0001–Q0005, độc lập với sáu cảnh giới. Bản lưu cũ đã giao Q0001 bắt đầu từ bước lấy mẫu của Q0002. Bổ sung tiến trình và lựa chọn trong trạng thái cá nhân v3. Mỗi nhiệm vụ chỉ thưởng một lần.
- Khe Cạn là cảnh tương tác trên lối bờ đông. Ba lời nhờ đổi mục tiêu và ghi chép cuối chương. Khoản 6, 8, 10, 14 đồng, tên trạm, vị trí và thoại là bản thử. Chưa chốt linh căn hay tư cách môn phái.
- Chỉ số cấp, đột phá, trang bị và quái là tham số thử. Giảm hồi áp dụng cho sở trường và né. Giữ luật kết liễu và cơ chế dùng liên tiếp các ô 1–8.

## Điều khiển cảm ứng · 0.2.0-draft.11

- Trang chính dùng cảm ứng và kích thước màn hình để nhận diện điện thoại. Trang mobile.html phục vụ thử trên máy tính bằng cùng client và cùng bản lưu.
- Giữ nguyên máy chủ loopback. Chỉ yêu cầu toàn màn hình khi người chơi thao tác. Khi thiết bị còn dọc, hiện hướng dẫn và ngừng di chuyển. Không tạm dừng thế giới chung hoặc đặt lại trạng thái nhân vật.

## Tài liệu kỹ thuật tham khảo lúc khởi tạo
- Phaser installation: https://phaser.io/oss/docs/phaser/getting-started/installation
- ASP.NET Core minimal APIs: https://learn.microsoft.com/aspnet/core/fundamentals/minimal-apis?view=aspnetcore-10.0
- ASP.NET Core WebSockets: https://learn.microsoft.com/aspnet/core/fundamentals/websockets?view=aspnetcore-10.0

## Chính tuyến và thử luyện · 0.2.0-draft.12

- Yêu cầu [b.md](../b.md) kéo dài tiến trình chơi đến cấp 60. Từ cấp 6 là nội dung thử của bản local. Tên chặng, lời thoại, yêu cầu, tiền công và lựa chọn tại Lang Đài còn chờ duyệt.
- Giữ trục mã Q0001 → Q0005, Q0010, Q0012, Q0015, Q0020, Q0024, Q0028, Q0031, Q0035, Q0039. Chỉ số chặng nhận diện bước giao việc và phân biệt các ghi chép cùng mốc. Những chặng sau cấp 39 nằm trong mốc cuối. Hai quyết định về linh căn và thời điểm mở tu luyện vẫn chờ duyệt.
- Phàm nhân tới Nguyên Anh đều qua Sơ, Trung, Hậu kỳ. Thử luyện thứ ba mở cảnh giới kế. Bộ đếm tích lũy gắn với người kết liễu. Bản lưu cũ giữ cảnh giới hiện tại và bắt đầu ở Sơ kỳ của cảnh giới đó. Hóa Thần là giới hạn.
- Hình chuyển động theo y phục và vũ khí là bản thử, có prompt, nguồn tham chiếu và mã kiểm tra trong manifest. Nhạc và hiệu ứng âm thanh được tổng hợp trong trình duyệt.

## Bế quan và tông môn · 0.2.0-draft.13

- Theo [b.md](../b.md), Nguyên Anh trở lên có thể lập tông với 50 linh thạch. Mỗi tông có một bản riêng của Vân Đài Sơn. Tổ chức xuất thân vẫn độc lập với tông môn do người chơi chọn.
- Hai lần thông tầng đầu giữ nguyên. Đột phá từ Hậu kỳ sang cảnh giới kế tiếp cần về gặp người giữ động và vận khí tại bồ đoàn của bản riêng.
- Giá khoáng, mức thưởng Trấn Yêu Ty, thời lượng đấu giá, bậc tông môn và nguyên liệu theo [khí phổ](../../content/craft.json) là thông số thử. Các trang di cảo giữ trong Sổ tay theo dấu tích người chơi đã tận mắt thấy.
- Phạm vi của bản local gồm trao đổi trực tiếp, đấu giá, kênh vùng chung, kênh tông môn và thư giữa hai nhân vật. Danh sách nhân vật tự hành được ghi ở máy chủ. Xem [hướng dẫn](../../README.md#thiết-lập-máy-chủ-thử) để điều chỉnh.

## Bản chơi thử 14 · Phố và nội điện

- Theo [b.md](../b.md), 11 địa điểm Tham Lang Thành có nội thất riêng. Sơn Môn Đài là nơi tiếp khách chung. Vân Đài Sơn vẫn tách theo từng tông môn. Những người trong nhà chỉ nhìn thấy khách ở cùng nội thất.
- Bản này thay trần sinh lực cố định của thử nghiệm trước bằng tăng trưởng từ cấp 6 và theo cảnh giới. Công thức, lời truyền về vật phẩm và giá trong đồ giám là nội dung thử, chưa xác lập thêm mốc chính truyện.
- Ngoại vực giữ cơ chế tranh đoạt và quyền thưởng ở đòn kết liễu. Máy chủ đánh dấu nhịp ra đòn của yêu thú, kể cả khi người chơi đã né ra ngoài. Ngắt đòn trước khi chạm sẽ hủy nhịp.

## Công cụ vận hành thử

- Quản trị qua Sổ quản thành trên máy chạy game. Quyền kiểm duyệt chỉ bao gồm kênh thế giới và khả năng gửi tin của nhân vật. Tài khoản quản trị tách khỏi nhân vật trong truyện.
- Bộ kiểm tra mạng dùng nhiều khách kết nối vào một tiến trình ASP.NET Core với bản lưu thử riêng. Không suy ra sức tải máy chủ phát hành từ số phiên kiểm tra cục bộ.

## Tài khoản và thú cưỡi · draft.15

- Trong bản thử, nhân vật khách giữ quyền truy cập cũ. Đăng ký chỉ tạo tài khoản cho các hành trình tạo khi đăng nhập. Máy chủ giữ mật khẩu đã băm và danh sách nhân vật. Phiên đăng nhập dùng cookie riêng, tách khỏi trang quản trị.
- Theo yêu cầu bổ sung trong `docs/b.md`, người chơi có 32 lựa chọn thú cưỡi. Tên, bốn bậc, giá, mốc cấp, tốc độ và Xích Tông tặng ban đầu ở `content/mounts.json` đều là thông số thử. Chúng không thay đổi xuất thân, cảnh giới hay điều kiện cốt truyện V0.2.
- Thú đi cùng người cưỡi khi ở ngoài trời. Thú ra đòn cùng chủ, giữ nguyên sát thương và quy tắc xác định người kết liễu. Chưa có lượt tự đánh riêng.

## Ngoại vực, Thái cổ và sự kiện · draft.16

- Giữ mạch truyện và bốn xuất thân V0.2. Đường tiêu phía đông, tên trạm, tiểu sử thú, giá, chỉ số và vai trò trong bản thử phục vụ thử nghiệm. Các con số này có thể đổi sau khi thử chiến đấu.
- Thư viện là nơi tra cứu. Tống An ở Lang Đài bán y phục, thú cưỡi và hàng phổ thông. Vườn, quầy thuốc và quầy vật liệu nằm trong thành. Quầy quê thu mua hàng địa phương. Chợ giữa người chơi giữ quy tắc ký gửi. Tám con Thái cổ chỉ xuất hiện trong đồ giám, chưa mở quyền sở hữu.
- Thú trang bị tăng tốc độ và chỉ số trên máy chủ, dùng chung lượt đánh với người cưỡi. Giữ quy tắc trao thưởng theo đòn kết liễu. Khi thay địa hình trong ngày, giữ máu, danh sách đóng góp và người đã hạ đại yêu.
- Cáo thị và hội phát quà là nội dung vận hành do quản trị viên phát hành. Chọn tham gia sẽ nhận phần thưởng một lần mỗi nhân vật. Tin vận hành không làm thay đổi trạng thái hiểu biết hay mở khóa tuyến chính.

## Hai chiêu nhập môn và ngoại vực · draft.17

- Bốn xuất thân giữ nguyên giai thoại và sở trường. Mỗi người nhập môn với một cặp công pháp riêng trong bốn chiêu Bạt Sào, Thủ Bến, Nhạn Qua Sông và Sen Đầu Bãi. Đây là lựa chọn cân bằng cho bản thử. Bản lưu đã có công pháp giữ nguyên.
- Từ cấp 6, những lần đột phá khuếch đại sức mạnh tích lũy theo tiến độ chính tuyến. Nhân vật thử cấp 48 đã vượt Phá kén ở Xích Phong và nhận lời Tần Sương trở về Thủy Tạ. Đây là tình huống thử của nhánh sau Khe Cạn. Tài khoản chỉ có trong bản lưu địa phương.
- Tranh ngoại vực cố định theo vùng để người chơi cùng nhìn thấy cầu, đường và điểm truyền tống ở đúng chỗ. Cảnh gần dùng thêm chất liệu nền và vật thể từng vùng. Lịch đại yêu theo ngày Việt Nam, giữ nguyên quyền nhận thưởng theo đòn kết liễu.
- Giá đồng, giá linh thạch, giới hạn đấu giá và hai cổ vật luyện tập được nhận miễn phí là thông số thử. Mỗi món bán trực tiếp dùng một loại tiền. Người chơi tự thương lượng ở quầy trao đổi. Món thuộc khí phổ giữ yêu cầu rèn hoặc giao dịch.
