# Cửu Khê Giới · Vụ Mạch

Bản chơi local có [tông môn, truyền âm, bế quan](#truyền-âm-bế-quan-và-tông-môn), Tham Lang Thành, năm vùng săn chung và tuyến cấp 1–5 từ **Một bát nước đắng** đến **Khe Cạn** dựa trên [tài liệu đồng bộ V0.2](docs/reference/synchronized-v02.txt). Sau Khe Cạn có 55 chặng thử nghiệm đến cấp 60 và 15 thử luyện mở cảnh giới. Xem [checklist](CHECKLIST.md) và [các quyết định còn mở](docs/canon/DECISIONS.md).

## Đưa game lên filemdf.site

Đọc [hướng dẫn VPS từng bước](docs/deploy.html) trước khi chạy [deploy.sh](deploy.sh). Tên miền hiện do Vercel phục vụ ứng dụng FileMDF. Để thay bằng game, trỏ DNS về VPS, chép `ssl.zip` cạnh mã nguồn rồi chạy `sudo bash deploy.sh`. Script tự kiểm tra và cài [cấu hình Nginx](deploy/nginx/filemdf.site.conf), chứng chỉ máy chủ (Cloudflare Origin nếu bạn dùng loại đó), origin `https://filemdf.site`, stack `cuukhe` và cổng nội bộ 5454. CMS của VPS mở qua SSH trên cổng 5089. Dữ liệu game ở volume riêng `cuukhe_world`; không commit khóa riêng vào Git.

## Khởi chạy

Cần Node.js 20.18 trở lên, npm và .NET SDK 10. Dự án ưu tiên SDK tại `.local/dotnet/dotnet`, sau đó tìm `dotnet` trong PATH. Máy hiện tại đã cài SDK trong thư mục dự án.

```sh
npm ci
npm run dev
```

Mở [game trên localhost](http://127.0.0.1:5173/). Chờ Vite báo sẵn sàng. Lệnh dev chạy cả ASP.NET Core trên 5080 và Vite trên 5173. Nhấn Ctrl+C để dừng. Khi sửa dữ liệu JSON hoặc C#, khởi động lại lệnh dev.

## Thử trên màn hình điện thoại

Để chơi trên điện thoại thật, dừng phiên dev cũ rồi chạy `npm run dev:lan`. Mở địa chỉ có cổng 5175 in trong Terminal trên điện thoại cùng mạng Wi-Fi. Máy tính vẫn dùng cổng 5173. Nếu có nhiều giao diện mạng, đặt `LAN_HOST` bằng IPv4 của Wi-Fi. Khi đổi mạng hoặc sửa mã, chạy lại lệnh để lấy IP và bản build mới.

Cổng 5175 chỉ nhận kết nối từ cùng mạng con và phục vụ bản đã build trong `dist/web`. Chỉ dùng trên mạng riêng tin cậy vì HTTP không mã hóa phiên chơi. Đăng nhập cùng tài khoản trên hai thiết bị để mở lại danh sách nhân vật. Chỉ một phiên được điều khiển mỗi nhân vật. Chơi khách lưu quyền truy cập riêng theo trình duyệt và địa chỉ.

Mở [khung điện thoại trên máy tính](http://127.0.0.1:5173/mobile.html). Mặc định là 852 × 393 theo khung ngang iPhone 15. Chọn một trong năm kích thước, dùng nút **Xoay màn hình** để thử chuyển hướng khi đang chơi. Bản xem thử dùng cùng dữ liệu lưu với game. Chỉ mở một phiên cho mỗi nhân vật.

Trang chính nhận diện màn hình cảm ứng. Khi bấm **Vào game**, trình duyệt sẽ được yêu cầu mở toàn màn hình và khóa hướng ngang. Nếu trình duyệt từ chối, hãy mở khóa xoay của thiết bị và xoay ngang bằng tay. Game giữ màn đang xem qua lần xoay.

- Kéo cần trái hoặc chạm đất để đi. Chạm **Nhiệm vụ → Đi tới mục tiêu**, sau đó chạm nút cạnh NPC.
- Góc dưới phải có đòn đánh lớn, sở trường, **Né**, **Đỡ** và tám ô chiêu. Hai bình hồi phục nằm cạnh cần di chuyển. Xem máu và nội năng cạnh chân dung.
- Mũi tên cạnh **Truyền âm** thu gọn bảng theo dõi. Chạm lại để xem tiến độ. Nhấn dấu son trên đầu màn hình để xem cáo thị và lịch đại yêu.
- Chạm bản đồ nhỏ ở quê, chọn **Phóng to** để xem gần vị trí nhân vật. Kéo tranh để xem hai bờ và chọn **Thu nhỏ** để xem toàn vùng.
- Nút bốn ô bên cạnh bản đồ nhỏ mở chợ, thư viện, túi đồ, sổ tay và thiết lập. Chạm chân dung để xem hồ sơ. [Xem bố cục và ảnh chụp khi chơi](docs/mobile-ui.md).

## Sổ quản thành

**Cáo thị** đăng một dòng tin hệ thống. **Sự kiện** mở hội phát quà ngay, đặt số lượng và thời hạn, kiểm tra số lượt nhận và kết thúc sớm. Trong game bấm **L** hoặc chạm dấu son trên điện thoại. Mỗi nhân vật nhận một lần trong thời hạn. Với nhân vật khách, giới hạn được tính theo nhân vật nên cần cân nhắc giá trị quà nếu mở thử công khai.

Trên máy chạy game, mở [trang quản trị](http://127.0.0.1:5173/admin). Tên đăng nhập là `admin`. Máy chủ tạo mật khẩu ngẫu nhiên ở lần chạy đầu, lưu riêng trong `.local/admin-password.txt`. Có thể đặt `GAME_ADMIN_PASSWORD` từ 16 ký tự trước khi chạy máy chủ để thay mật khẩu mặc định. Khi khởi động lại, các phiên quản trị cũ hết hiệu lực. Mật khẩu và dữ liệu lưu thử không đưa vào kho mã.

- **Nhân vật** hiển thị trạng thái trực tuyến, vị trí, cảnh giới và sinh lực. Tìm theo tên, mã nhân vật, khu vực hoặc tông môn. Quản trị viên có thể khóa và mở lại quyền truyền âm.
- **Cáo thị** đăng hoặc gỡ một thông báo chung dài tối đa 160 ký tự. Game hiển thị khi nhận tin và lưu nội dung hiện tại trong **Hướng dẫn**.
- **Truyền âm** hiển thị 80 tin công khai gần nhất để kiểm duyệt. Tin riêng và nội dung tông môn không xuất hiện trong sổ.
- **Nhật ký** lưu 100 thay đổi gần nhất. Các thao tác ghi cần xác nhận. Khi hai phiên cùng sửa sổ, máy chủ từ chối lệnh dựa trên phiên bản cũ.

Trang quản trị tự cập nhật mỗi 4 giây khi đang mở. Phiên hết hạn sau 4 giờ hoặc khi đăng xuất. Chế độ chơi trên điện thoại không phục vụ đường dẫn quản trị.

### Âm thanh

Chạm hoặc bấm phím để bắt đầu phát âm thanh. Trong **P → Âm thanh**, điều chỉnh riêng nhạc nền, hiệu ứng và môi trường hoặc tắt tất cả. Trình duyệt lưu lựa chọn và tạm dừng âm thanh khi ẩn trang. Game tổng hợp âm thanh tại máy bằng Web Audio.

## Chơi thử

1. Chọn **Đăng ký**, **Đăng nhập** hoặc **Chơi khách**. Nếu đã đăng nhập, bấm **Vào game**. Nếu đã có bản lưu, chọn **Tạo nhân vật** để bắt đầu thêm một hành trình. Chọn xuất thân, đặt tên, chọn nam hoặc nữ rồi bấm **Xem nhân vật**. Có thể quay lại chỉnh sửa trước khi bấm **Nhập thế**.
2. Nhấn **Q** và chọn đi tới mục tiêu hoặc đi chếch lên bên trái tới NPC có tên phía trên đầu. Bấm vào người đó để đi tới hoặc dùng WASD và phím mũi tên. Nhấn **E** khi ở gần, sau đó chọn **Để ta đi xem**.
3. Tìm ba điểm có vòng tròn nhỏ trong vùng tìm kiếm. Tùy xuất thân, ngươi sẽ hái Thanh Diệp, kiểm tra thùng nước, xem máng dẫn hoặc lần dấu thú. Đến gần rồi bấm **E** hoặc nút tương tác.
4. Tìm dấu hình thoi gần nguồn nước để quan sát lớp cặn trắng. Đây là manh mối tùy chọn. Mở **J** để đọc nguồn quan sát.
5. Quay về gặp người giao việc. Phần công gồm 8 đồng, một băng vải và sổ thảo dược. Có thể ghé xe lương trước hoặc sau khi giao việc.
6. Chọn **Đi tới đầu cầu**, đến gần xe và nhấn **E**. Bấm **Z** để đánh, **X** để dùng sở trường hoặc chạm hai nút tương ứng. Có thể né bằng **Space**, đỡ bằng **F** trên bàn phím. Khi sinh lực xuống dưới 20 điểm, người hộ tống đuổi Nham Thử đi.
7. Sau trận, nhấn **E** gặp Diệp Ninh. Nếu đã thắng và quan sát cây gân bạc, chọn câu nói về bụi bạc để ghi thêm bằng chứng vào sổ.

| Xuất thân | Bản đồ cá nhân | Sở trường thử nghiệm, hồi cơ bản 6 giây |
| --- | --- | --- |
| Hái thuốc | Vụ Sơn hạ | Lướt lá gỡ chậm, tăng tốc 3 giây |
| Đoàn xe | Trạm đoàn Bách Tế | Rung chuông hoãn cú vồ 1,4 giây |
| Chi tộc | Ngoại viện Vân Trúc | Trúc ảnh hóa giải đòn đầu trong 1,8 giây |
| Săn rừng | Bến Bắc | Đọc dấu cộng 20 sát thương cho đòn kế tiếp trong 3 giây |

[Xem tám nhân vật chuyển động](docs/art/chapter/hero-motion.mp4) hoặc [đối chiếu các tư thế](docs/art/chapter/hero-motion.png). Khi mặc đồ quê, thử đi chéo lên và xuống, quay đầu, nhặt đồ rồi dùng Z, Space và F. Bạn có thể tiếp tục nhân vật đã lưu để thử ngay.

### Điều khiển trong game

Trên máy tính, thanh kỹ năng nằm giữa cạnh dưới ngay khi nhập thế. Hai ô máu và nội năng nằm cạnh nhau ở đầu thanh chiêu. Góc trên trái cũng có hai thanh đỏ và xanh. **Z** đánh thường và **X** dùng sở trường. Hai động tác này có nút riêng và không tiêu nội năng. Né và đỡ dùng phím **Space** và **F**. Chiêu 1–8 có thể nối tiếp ngay, kể cả khi đang di chuyển. Thiếu nội năng, ô tương ứng mờ đi. Ở năm vùng săn, đòn đánh có thể trúng người chơi khác.

| Phím | Chức năng |
| --- | --- |
| **H** | Truyền âm, kết bạn, tông môn, các điểm trong thành và khí phổ |
| **T** | Mở địa đồ truyền tống, tìm trạm gần nhất |
| **C** | Hồ sơ, sửa tên và giới thiệu, cảnh giới, quan hệ, trang bị |
| **N** | Mở trang bị, chọn thú đã có, lên hoặc xuống thú |
| **L** | Xem cáo thị và tham gia sự kiện nhận quà |
| **K** | Xem công pháp, cổ vật, trang phục, dược liệu và thú cưỡi trong Thư viện |
| **R**, **V** | Uống Bình Tinh Huyết, Bình Tinh Lực |
| **1–4** | Thi triển bốn công pháp đang gắn |
| **5–7**, **8** | Ba bảo vật đang gắn và vũ khí |
| **Q** | Đọc nhiệm vụ và đi tới mục tiêu hiện tại |
| **G** | Đi đến Lang Đài, bán hàng tại quê, mở chợ người chơi và ký gửi |
| **M** | Xem năm địa điểm ở Thanh Khê Phủ. Chọn **Khu vực** để xem vị trí, NPC và mục tiêu |
| **B** / **J** | Mở túi đồ / sổ tay |
| **P** | Đổi độ phóng đại camera, bật tắt gợi ý phím, hiệu ứng, bản đồ nhỏ và khung nhiệm vụ |
| **?** / **Esc** | Mở hướng dẫn / đóng bảng |

Bản đồ thế giới cho xem các vùng xuất thân khác và Vọng Khê Trấn. Nhấn **T** để đi từ quê nhà tới các vùng chung. Trong trận hướng dẫn, một số menu tạm ẩn. Thiết lập được lưu riêng trên trình duyệt.

Trên màn hình cảm ứng ngang, dùng cần bên trái hoặc chạm mặt đất. Từ **Hướng dẫn** hoặc **Thiết lập** có thể quay về màn đầu. Chọn **Vào game** hoặc **Chơi khách**, rồi chọn tên nhân vật và bấm **Tiếp tục**. Màn xem trước hiển thị địa điểm, cảnh giới, máu, nội năng và y phục đã lưu.

### Nhiệm vụ cấp 1–60

Từ quê nhà, nhấn **Q → Đi tới mục tiêu**. Nhấn **E** hoặc chạm nút gần người giao việc, dấu vết hay vật cần kiểm tra. Nhân vật cũ đã nhận 8 đồng ở nhiệm vụ đầu có thể chơi tiếp từ cấp 2.

| Cấp | Chính tuyến | Việc cần làm | Tiền công |
| --- | --- | --- | ---: |
| 1 | Một bát nước đắng | Nhận việc, kiểm tra ba điểm của xuất thân, giao lại | 8 đồng |
| 2 | Nước còn lưu dấu | Lấy mẫu nước và mang về cho người giao việc | 6 đồng |
| 3 | Người bên sông | Qua cầu phía đông, quyết định có kể với Tống Vi về cặn trắng | 8 đồng |
| 4 | Giấy đổi màu | Tới trạm Bắc, chọn lời nhờ của Vân Trúc, Tần Sương hoặc Bách Tế | 10 đồng |
| 5 | Khe Cạn | Thu mẫu, tìm dấu tán tu hoặc lấy tinh thể theo lời đã hứa | 14 đồng |

Nhấn **J** để xem lại chứng cứ và lựa chọn. Xe lương bên cầu là việc phụ. Sau Khe Cạn, mở **Q** hoặc chạm **Nhiệm vụ** để tới Dược Viên ở Tham Lang Thành. Trạm Bắc và Khe Cạn trong bản thử nằm dọc đường bờ đông của từng quê nhà.

Từ cấp 6, chạm tên nhiệm vụ hoặc nhấn **Q** để đọc lời nhờ. Nút cạnh tên nhiệm vụ dẫn đường, mở vật chứng khi đến gần và cho giao việc khi về trạm. Khi cần đổi vùng, kiểm tra tên trạm và cảnh báo PvP trước khi xác nhận. Có thể xem lại ghi chép mới nhất ở đầu **J**. Nếu đang giữ lệnh khác vùng, hãy giao xong hoặc bỏ lệnh trước khi dịch chuyển.

- Cấp 6–10 đưa mẫu tới Dược Viên, luyện một bình, theo dấu thú bên guồng nước, tập chiêu và tìm hơi thở đầu tiên dưới thác. Hái một thang miễn phí tại Dược Viên, đến Đan Các và chọn đúng công thức đã hái.
- Từ Bến Lê ở cấp 8, có [16 chặng điều tra và năm lựa chọn để lại dấu vết](docs/ngoai-vuc.md). Ở các chặng này, có thể giải dấu thay cho săn thú hoặc luyện chiêu. Điều tra chỉ hoàn tất mục tiêu truyện. Thử luyện vẫn đếm số thú thực sự hạ được.
- Cấp 11–59 đan xen truy dấu, luyện đan, vận tiêu, săn yêu thú, hạ tinh anh và luyện chiêu giữa sáu vùng. Mỗi lần luyện bình hoặc thi triển thành công trong đúng vùng tính một lượt. Đòn kết liễu thú mới tính cho người ra tay. Vận tiêu phải giao hàng xong.
- Cấp 60 vẫn còn một lần chọn nơi lưu sổ tại Lang Đài. Lựa chọn cuối khép chính tuyến và mở điều kiện truyện cho lần thử luyện cuối. [Danh sách các chặng thử nghiệm](apps/game-server/Trail.cs).

### Tài khoản và thú cưỡi

Ở [màn đầu](docs/art/draft15/welcome.png), đăng ký bằng tên gồm 3–24 chữ cái không dấu, chữ số hoặc dấu gạch dưới, kèm mật khẩu 8–128 ký tự. Chỉ dùng mật khẩu thử nghiệm. Muốn đổi tài khoản, về màn đầu rồi chọn **Đăng xuất**. Nhân vật tạo khi đăng nhập thuộc tài khoản đó. Các bản lưu khách cũ vẫn ở **Chơi khách**, chưa có chức năng chuyển sang tài khoản.

Mở **C → Trang bị** để xem 12 ô. Chọn ô để học, nhận, gắn hoặc tháo đồ. Bấm **‹ Trang bị** để quay lại. Trong **C** hoặc **N** có hình cưỡi thử ngay ở chân dung. Chọn **Xích Tông → Lên thú**, đóng hồ sơ rồi dùng WASD và Z. Dòng “Xem thử” chưa cộng chỉ số. Thú đang trang bị cộng tốc độ và các chỉ số riêng theo [bậc và vai trò](content/mounts.json). Đổi hoặc xuống thú sẽ gỡ hiệu ứng cũ. **K → Thú cưỡi** cho xem cả 40 con với ba chế độ đứng, chạy, tấn công. Vào nhà sẽ đi bộ, ra phố tự lên lại. Đòn chồm dùng cùng lượt đánh và kết quả sát thương của người cưỡi.

| Bậc thử nghiệm | Cấp nhân vật | Tốc độ cộng theo tốc độ gốc | Giá tại Lang Đài |
| --- | ---: | ---: | ---: |
| Phàm thú | 1 | 15% | Xích Tông miễn phí, các con khác 35–95 đồng |
| Linh thú | 2 | 23% | 180–600 đồng |
| Huyền thú | 4 | 32% | 660–1.710 linh thạch |
| Thần thú | 6 | 42% | 1.800–36.000 linh thạch |
| Thái cổ | Chỉ trưng bày | 55% dự kiến | Phong ấn |

[Hồ sơ](docs/art/draft16/ho-so.png) · [Thú Thái cổ](docs/art/draft16/thai-co.png) · [Thư viện trên màn hình ngang](docs/art/draft16/thu-vien-ngang.png) · [Đồi Lê Trắng](docs/art/draft16/doi-le.png)

### Hồ sơ và đồ giám

**C → Tổng quan** hiển thị chỉ số đang có. Công kích quyết định đòn thường, phòng thủ giảm sát thương, uy lực tăng sát thương chiêu. Giảm hồi rút ngắn thời gian chờ của sở trường và né, tối đa 40%. Kỹ năng 1–8 vẫn dùng liên tiếp khi đủ nội năng. Từ cấp 2 đến 5, mỗi cấp cộng 1 công kích, 1 uy lực và 1% giảm hồi. Sau cấp 5, cứ ba cấp được một lần cộng. Mỗi hai lần cộng thêm 1 phòng thủ. Mỗi lần thông tầng tăng 1 công kích và 1 uy lực. Từ Hậu kỳ lên Sơ kỳ cảnh giới tiếp theo tăng 2 công kích, 2 uy lực, 1 phòng thủ, 2% giảm hồi, 20 sinh lực và 60 nội năng tối đa.

**H → Tham Lang Thành** mở 11 điểm đến. Bên bậc thềm, nhấn **E** để dùng dịch vụ ngay hoặc **Y** để vào nhà. Trong nhà, chạm người coi quầy để đi tới, rồi chọn tên quầy. Chọn **Ra phố** hoặc nhấn **Y** để về cửa cũ. Trong Sơn Môn Đài, thủ tục vào lãnh địa riêng của tông môn vẫn cần tư cách thành viên.

**K** chỉ để xem, tìm tên, lọc đồ, tập thử và so sánh. **H → Tham Lang Thành → Lang Đài → E** mở quầy Tống An bán y phục, thú cưỡi và hàng hóa. Xem dòng màu lục để biết chỉ số được cộng khi gắn. Tháo đồ sẽ gỡ phần cộng. Giá, tiền công và chỉ số đang được thử nghiệm.

Trong **K → Công pháp / Cổ vật**, chọn tên chiêu để xem nhân vật tập với mộc nhân. Bấm biểu tượng bốn góc để phóng to, **1×** để chuyển sang **½×**, **↺** để phát lại. Kéo thanh thời gian để dừng đúng nhịp ra đòn. Bấm **Esc** hoặc nút thu nhỏ để quay lại đúng khung hình đang xem. Khi bật giảm chuyển động, sân luyện mở ở một khung tĩnh. [Video 10 thế đánh](docs/art/practice/san-luyen.mp4) · [Cách đọc sân luyện](docs/chien-dau-do-giam.md#sân-luyện-trong-thư-viện).

Trong **K → Trang phục**, chọn một bộ để xem hình mặc thử toàn thân. Bấm **Xem bộ đang mặc** và **Thử lại** để so sánh các trang phục cùng giới tính. Mua ở Lang Đài rồi dùng **N → Y phục** để mặc. Mỗi bộ có 16 khung riêng cho chạy, tương tác và chiến đấu. Thử **Kiếm Chặn Cửa** sau 3 nhiệm vụ hoặc **Cung Gọi Gió** sau 4 nhiệm vụ trong **N → Vũ khí**. Gắn vào ô vũ khí, dùng **Z** đánh thường hoặc **8** thi triển. [Xem phòng thử](docs/art/chapter/fitting.png).

Bấm **C** hoặc chân dung để đổi tên và lời giới thiệu. Tab **Cảnh giới** hiển thị điều kiện và nút đột phá. **Quan hệ xã hội** mở kết bạn, truyền âm và tông môn. **Thông tin khác** ghi tổng nhiệm vụ, đại yêu và bộ sưu tập.

Bấm **N → Thuật I → Thiết Thủ → Học công pháp → Gắn Thuật I** rồi đóng bảng và bấm **1**. Vào **N → Bảo I → Cổ Đồng Đỉnh → Nhận cổ vật → Gắn Bảo I**, đóng bảng và bấm **5**. Đây là hai mục có thể thử ngay từ đầu. Tìm theo tên hoặc hiệu ứng, lọc thế đánh, cấp, loại trang bị hoặc chỉ xem những món đã có. Bấm **Tháo** trên món đang dùng để trả lại ô trống.

Mỗi xuất thân bắt đầu với một cặp công pháp. Chiêu thường và sở trường vẫn dùng riêng bằng **Z** và **X**. Nhân vật đã lưu giữ các chiêu từng học và trang bị.

| Xuất thân | Ô 1 | Ô 2 |
| --- | --- | --- |
| Hái thuốc | Bạt Sào | Sen Đầu Bãi |
| Đoàn xe | Bạt Sào | Thủ Bến |
| Thế gia sa sút | Nhạn Qua Sông | Thủ Bến |
| Tị nạn sơn rừng | Bạt Sào | Nhạn Qua Sông |

**N → chọn ô trang bị** để xem điều kiện, giá, số dư và số còn thiếu. Trên điện thoại, chạm giá dưới hình xem thử vũ khí để cuộn thẳng đến chỗ mua. Cổ Đồng Đỉnh và Đồ Bến Cũ được nhận miễn phí để tập phối hợp. Bảo vật, vũ khí và trang bị bán trực tiếp từ Trúc Cơ trở lên chỉ nhận linh thạch. Mười món trong khí phổ vẫn cần rèn hoặc trao đổi. Các con số là giá cân bằng thử, người chơi tự đặt giá ở Đấu Giá Lâu.

| Vị trí | Công dụng |
| --- | --- |
| 4 ô đầu | Công pháp **1–4**. Nhân vật mới có hai chiêu theo xuất thân. Ô 3 và 4 để trống cho người chơi chọn. Có thể thử chiêu đã gắn trong trận Nham Thử. |
| Ô 5–7 | Dùng đỉnh, bản đồ, sách, quạt và các bảo vật chủ động bằng **5**, **6**, **7**. |
| Ô 8 | Trang bị kiếm, đao, cung hoặc thương, bấm **8** để thi triển. |
| Mũ, áo, cánh | Mũ và áo giảm sát thương ở vùng chung, cánh tăng tốc di chuyển. |
| Y phục | Mua bằng đồng hoặc nhận Nhật Miện / Huyền Kim sau 12 nhiệm vụ tùy nhân vật. Có 16 bộ nam và 16 bộ nữ thuộc ba cấp. |

Thử **Mưa Đá Cuội → Đồ Bến Cũ** để khắc ấn rồi phá ấn. Xem [bảng tầm đánh, cách phối trang bị và liên chiêu](docs/chien-dau-do-giam.md).

Máu khởi điểm 200. Sau cấp 5, cấp nhân vật và cảnh giới cùng tăng sinh lực, công, thủ và uy lực. Cấp 48 Nguyên Anh sơ kỳ có 1.140 máu và 440 nội năng. Cấp 60 Hóa Thần có 1.608 máu. Nội năng tối đa theo sáu cảnh giới lần lượt là 200, 260, 320, 380, 440, 500. Dùng **V** để hồi 100 điểm. Nội năng không tự hồi theo thời gian. Đột phá và hồi sinh làm đầy nội năng. Xem mức tiêu hao của từng chiêu ở Thư viện hoặc rê chuột lên ô chiêu.

Mỗi cảnh giới mở 16 công pháp theo số nhiệm vụ và đại yêu đã kết liễu. Bản thử dùng các mốc cộng dồn bên dưới. Mỗi 10 lần dùng một công pháp được thêm 1 sát thương, tối đa 5. Đối thủ vẫn có thể phong ấn chiêu trong thời gian ngắn. Bốn bí pháp thất truyền và ba cổ vật Thần phẩm chỉ cho xem. Chọn trang phục để xem cả áo và nhân vật mặc thử.

Qua Sơ kỳ, Trung kỳ và Hậu kỳ của từng cảnh giới, bấm **C → Cảnh giới** để thông tầng hoặc đột phá. Ba số ở mỗi cột là mốc cộng dồn tương ứng ba lần thử luyện. Nhiệm vụ và đại yêu được kiểm tra ở lần thứ ba. Tinh anh cũng tính vào tổng số yêu thú. [Xem từng thử luyện](apps/game-server/Trials.cs).

| Đích | Nhiệm vụ chính tuyến đã giao ở cấp | Yêu thú | Trong đó tinh anh | Tổng việc | Đại yêu |
| --- | --- | --- | --- | ---: | ---: |
| Luyện Khí | 7 / 9 / 10 | 0 / 2 / 5 | 0 / 0 / 0 | 3 | 0 |
| Trúc Cơ | 13 / 17 / 22 | 8 / 12 / 20 | 0 / 2 / 4 | 10 | 0 |
| Kim Đan | 25 / 29 / 34 | 28 / 35 / 45 | 5 / 8 / 12 | 19 | 1 |
| Nguyên Anh | 37 / 41 / 46 | 55 / 66 / 80 | 14 / 18 / 22 | 29 | 2 |
| Hóa Thần | 50 / 55 / 60 | 95 / 110 / 130 | 28 / 34 / 42 | 40 | 3 |

Bản lưu cũ giữ nguyên cảnh giới, trang bị và các việc đã ghi nhận. Hai bộ đếm yêu thú và tinh anh bắt đầu từ lần hạ thú sau khi cập nhật.

[Ghi chú thiết kế](docs/gallery.md) · [Dữ liệu](content/gallery.json) · [Tranh và prompt](art/generated/gallery). Sau khi sửa [danh mục](scripts/gallery.mjs) hoặc [điển tích](scripts/inscriptions.mjs), chạy `node scripts/gallery.mjs` và khởi động lại game.

### Tham Lang Thành và luyện đan

[Đồ giám dược liệu](docs/art/gallery/herbs.png) · [Tham Lang Thành](docs/art/gallery/city.png) · [Địa đồ](docs/art/gallery/city-map.png) · [Lò luyện](docs/art/gallery/brew.png) · [Màn hình ngang](docs/art/gallery/city-small.png)

1. Nhấn **M** và chọn **Tham Lang Thành → Truyền tống**. Từ vùng săn, chọn thành và bấm tên khu. Hoàn tất hoặc bỏ việc ngoại vực trước khi đi. Trong thành có thể gặp người khác và tập chiêu an toàn.
2. Đến **Dược Viên**, nhấn **E** gặp Mộc Tâm. Chọn bình và đan phương, hái miễn phí một thang mỗi 3 phút hoặc mua lẻ mỗi vị 1 đồng. Tra tên, nhóm và công thức trong **K → Dược liệu**.
3. Chọn **Đan Các** rồi nhấn **E** gặp Lục Yên. Mỗi thang dùng 3 vị cho Tinh Huyết hoặc 4 vị cho Tinh Lực. Mỗi bình có 36 đan phương. Kiểm tra số lượng trước khi bấm luyện.
4. **R** hồi tối đa 60 máu, **V** hồi tối đa 100 nội năng. Nhân vật mới và nhân vật từ bản lưu cũ nhận ba bình mỗi loại một lần. Bình không bị mất khi chỉ số đã đầy.
5. Có thể mua tại **Dược Phường** tại Tham Lang Thành với giá thử 4 và 5 đồng. Gặp Tống An tại **Lang Đài** hoặc nhấn **G** để mua bán bình và nguyên liệu với người chơi. Nhấn **M → Về quê** để trở lại trạm cũ.

### Truyền âm, bế quan và tông môn

Chạm hình mặt cười cạnh ô viết để chọn một trong 16 biểu cảm. Bản nháp được giữ riêng theo kênh và người nhận trong phiên. Tin đến dùng chân dung theo xuất thân, kèm giờ gửi.

Nhấn **H** hoặc chạm **Truyền âm** để vào kênh thế giới, tông môn, bạn bè hoặc người lạ. Muốn kết bạn, chọn người nhận trong **Người lạ** rồi bấm **Kết bạn**. Khi người kia nhận thiệp, cuộc trò chuyện chuyển sang **Bạn bè**. Tin nhắn riêng chỉ hiện cho hai bên. Máy chủ thử lưu tối đa 500 tin chung cho mọi kênh, hiển thị 160 tin gần nhất mà nhân vật được xem cùng các thư riêng còn lưu. Số thư chưa đọc tính theo từng người gửi và được lưu khi đổi thiết bị. Tin gửi cách nhau ít nhất một giây theo đồng hồ máy chủ, tối đa 240 ký tự.

**Bế quan** mở ở Hậu kỳ khi đã đủ các mốc trong **C → Cảnh giới**. Kết thúc lệnh trạm trước. Chọn **Đủ sức đột phá** để về đúng quê, nhấn **E** gặp Tùng chân nhân rồi vào Động Tĩnh Khê. Tới bồ đoàn và nhấn **E → Vận khí đột phá**. Nhân vật trở về cửa động sau khi thành công.

**H → Tham Lang Thành** có 11 điểm đến. Nhấn **E** cạnh người giữ quầy hoặc chạm nút tương tác. Bảy điểm mới gồm

| Điểm đến | Việc có thể làm |
| --- | --- |
| Đấu Giá Lâu | Ký gửi cổ bảo hoặc vũ khí đã tháo. Mỗi phiên 3 phút, giá từ 1 đến 99.999 linh thạch. Giá sau phải cao hơn. Khi bị vượt giá sẽ được hoàn tiền. Hết phiên, người bán nhận tiền hoặc nhận lại món chưa có người mua. |
| Đổi Bảo Các | Chọn một món gửi và một món muốn nhận. Khi có người đồng ý, máy chủ chuyển cả hai món cùng lúc. Món đã chuyển nhượng không được lĩnh miễn phí lần nữa. |
| Phong Văn Quán | Xem tên người hạ đại yêu, nguồn khoáng hiếm và số phiên đang mở. |
| Trấn Yêu Ty | Nhận lệnh, tự kết liễu đại yêu và về báo công nhận thêm 3 linh thạch cùng 1 Nghịch lân, tối đa một lần mỗi ngày. Có thể trả lệnh nếu người khác đã hạ mục tiêu. |
| Kho Khoáng | Mua Huyền thiết, Bích đồng và Chu sa bằng đồng. Nghịch lân, Thiên ngoại vẫn thiết và Tủy lôi tinh lấy từ đại yêu hoặc giao dịch với người chơi. |
| Lò Vụ Hỏa | Mở **H → Khí phổ** xem 10 công thức. Mang đủ vật liệu và đạt cảnh giới ghi trên khí phổ để khai lò. Món từ Kim Đan cần Tủy lôi tinh của vùng cấm. Tìm ba trang di cảo trong **J** sau khi luyện các bậc khác nhau. Gắn món đã luyện trong **N → ô trang bị tương ứng**. |
| Sơn Môn Đài | Gửi bái thiếp, vào tông môn đã gia nhập hoặc lập tông khi đạt Nguyên Anh và có 50 linh thạch. Chưởng môn duyệt đơn trong **H → Tông môn**. |

**Vân Đài Sơn** có bản riêng cho từng tông môn. Nhấn **M** để đi giữa sáu điểm. Góp linh thạch tại Đại điện, nâng bậc để tăng hiệu quả tu học và thu hoạch. Tàng Thư, Diễn Võ Trường và Linh Điền mỗi nơi làm một lần mỗi ngày, làm mới lúc 0 giờ Việt Nam. Luyện Khí Đường dùng cùng khí phổ với Lò Vụ Hỏa.

### Thiết lập máy chủ thử

Biến môi trường `GAME_BOTS` đặt số nhân vật tự hành mỗi vùng từ 0 đến 4, mặc định 2. Ví dụ `GAME_BOTS=0 npm run dev` để tắt. Tên và mã nhân vật được ghi ở terminal máy chủ. Các nhân vật này chỉ hoạt động khi có người chơi trong cùng vùng. Chúng đi giữa các quầy trong thành, nhận lệnh săn ở ngoại vực và đôi lúc tấn công người trong tầm. Chúng không đăng nhập hoặc gửi tin nhắn.

### Năm vùng săn chung

Nhấn **T → Đi tới trạm gần nhất**. Khi gặp người giữ trạm, nhấn **E**, chọn vùng và bến đến. Bốn quê nhà vẫn riêng theo xuất thân. Trong vùng chung, **M** và **T** mở địa đồ có bảng việc. Dùng **Q** để theo chính tuyến. Bấm tên trạm trên tranh để đi bộ. Các nút bên dưới cho phép dịch chuyển khi ở gần trạm. Hoàn thành hoặc bỏ việc trước khi rời vùng. Chọn **Về quê** để trở lại Q0001.

Chạm dòng tin trên màn hình hoặc nhấn **L** để đọc lịch 00:00 hằng ngày theo giờ Việt Nam. Cùng dòng này hiển thị tin hệ thống và các hội đang mở.

| Vùng | Đại yêu | Vật liệu hiếm |
| --- | --- | --- |
| Ngoại ô Vọng Khê | Kim Nha Vương | Thiên ngoại vẫn thiết |
| Động Hàn Tinh | Hàn Tinh Giáp | Nghịch lân |
| Cấm địa Xích Phong | Xích Diệm Lang Vương | Tủy lôi tinh |
| Liên Thác Ngọc Khê | Ngọc Thiềm Chúa | Nghịch lân |
| Sa mạc Lưu Kim | Hoàng Kim Hạt Đế | Thiên ngoại vẫn thiết |

Mỗi [vùng](content/regions.json) rộng 9.000 × 4.000 đơn vị, có 5 trạm, 32 thú thường và tinh anh hồi sinh sau 30 giây và một đại yêu mỗi ngày theo giờ Việt Nam. Ba loài tinh anh mỗi vùng có chiêu vồ nhanh, chấn địa hoặc hút sinh lực. Cấm địa có 16 tinh anh và đại yêu 680 máu. Bấm tên đại yêu bên trái để tìm đường. Chọn mục tiêu trên đất để tới tầm chiêu xa nhất. Chọn lại để áp sát rồi nhấn **Z** để đánh thường. Vòng đỏ báo cú đánh sắp tới.

- **Săn thú** trả 1 đồng cho mỗi con kết liễu và thêm 6 đồng khi đủ ba con theo lệnh.
- **Vận tiêu** trả 12 đồng khi giao đúng trạm. Chọn **Theo dấu** để kéo xe đi bộ, rồi **E → Giao bảo vật**. Bị hạ sẽ mất kiện hàng nhiệm vụ, vẫn giữ đồ riêng.
- **Cướp tiêu** trả 9 đồng nếu người đang nhận lệnh đánh đòn kết liễu người áp tiêu. Chọn **Dò xe tiêu** để tìm xe đang hoạt động cùng vùng.
- **Đại yêu** xuất hiện lại từ 00 giờ Việt Nam. Máy chủ ghi nhận đòn đưa sinh lực về 0. Người kết liễu nhận trọn 1 Yêu đan, 2 linh thạch và 1 vật liệu hiếm. Mỗi người khác đã gây sát thương lên con đó nhận 1 đồng một lần, kể cả khi đã rời vùng. Yêu đan có thể ký gửi ở chợ.

Để thử PvP, mở cùng địa chỉ trong hai hồ sơ trình duyệt riêng, tạo hai nhân vật và chọn cùng một bến. Có thể giao tranh ở trạm và khi đang làm nhiệm vụ. Người bị hạ hồi sinh ở trạm. Các mức thưởng đang dùng để thử.

### Quầy hàng và chợ

Bốn bản đồ rộng 3.680 × 1.280 đơn vị. Từ điểm xuất phát, đi về đông qua cầu hoặc nhấn **G → Đi tới quầy**. Gặp chủ quầy rồi nhấn **E**. Quầy quê thu mua hàng địa phương. Chọn **G → Đến Lang Đài** rồi nhấn **E** để mua hàng từ Tống An. Hoàn thành Q0001 để nhận 8 đồng tiền công.

| Xuất thân | Chủ quầy | Địa điểm bờ đông | Đặc sản |
| --- | --- | --- | --- |
| Hái thuốc | Bà Tần | Dược quán Kim Cúc | Kim cúc khô |
| Đoàn xe | Trịnh Kha | Kho gạo Bách Tế | Gạo Bách Tế |
| Chi tộc | Vân Nương | Phường dệt Vân Trúc | Lụa Vân Trúc |
| Săn rừng | Lão Ngư | Lò hong Bến Bắc | Cá hun khói |

Giá thử của một linh thạch là 4 đồng, bán lại được 3 đồng. Một đặc sản giá 3 đồng hoặc 1 linh thạch, bán lại được 2 đồng. Danh sách hàng nằm ở `goods` trong [dữ liệu game](content/onboarding.json). Mỗi dòng `worlds.<lens>.vendor.stock` ghi món, đơn vị trả, giá mua và giá bán lại. Giá bán lại `null` nghĩa là quầy chỉ nhận thanh toán theo chiều mua. [Máy chủ](apps/game-server/Trade.cs) tra giá theo cặp món và đơn vị trả.

Để thử với hai người, mở hai hồ sơ trình duyệt khác nhau trên cùng máy và tạo hai nhân vật. Nhân vật thứ nhất vào **G → Ký gửi**, chọn một món và đặt giá bằng đồng, linh thạch hoặc hàng khác. Nhân vật thứ hai vào **G → Chợ người chơi** để đổi. Dùng **Xem lại sổ chợ** nếu bảng đã mở từ trước. Bên bán nhận tiền hoặc hàng vào túi kể cả khi đã thoát game. Có thể rút món chưa bán ở **Ký gửi**. Vật phẩm nhiệm vụ và bằng chứng bị loại khỏi danh sách giao dịch.

Đây là chợ thử giữa các nhân vật cùng máy chủ local. Mỗi tin là một món, mỗi người tối đa 12 tin đang mở, giá từ 1 đến 999. Giá cố định tạm thời, hàng NPC chưa giới hạn tồn kho. Hệ thống chưa có nguồn thu lặp lại, lịch chợ, phí hoặc công thức giá động.

## Kiểm tra

| Lệnh | Phạm vi |
| --- | --- |
| `npm run check` | TypeScript, JSON Schema, đường tới các điểm tương tác |
| `npm test` | Chạy .NET với save tạm cho cả bốn xuất thân, kiểm tra va chạm, quyền truy cập, tiến trình và thưởng |
| `npm run test:browser` | Playwright dùng cổng 5174/5081, save riêng và lưu ảnh trong `test-results/` |
| `npm run build` | Kiểm tra web và đóng gói client thử nghiệm tại `dist/web` |

Playwright tự tìm Chrome trên macOS. Có thể đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE` trỏ đến Chrome hoặc cài Chromium bằng `npx playwright install chromium`. Gói Phaser khoảng 1,48 MB sau minify, 340 KB gzip, vượt ngưỡng cảnh báo chunk mặc định của Vite.

## Mã nguồn và dữ liệu

- [Client Phaser và UI](apps/web-game/src/main.ts) đọc trạng thái từ server. [Bản đồ](apps/web-game/src/world.ts) tìm đường và gửi hướng di chuyển. Server xử lý va chạm ở 20 Hz, trả tọa độ ở 10 Hz.
- [Kiểm thử nhiều người chơi](tests/browser/console.spec.ts) chạy 8 kết nối WebSocket trên máy chủ riêng, thử di chuyển, vào cùng nhà, cách ly nội thất và kết nối lại. Chạy riêng bằng `npm run test:browser -- console.spec.ts`. Cổng thử 5174 và 5081 sử dụng bản lưu tách khỏi game.
- Máy chủ mô phỏng ở 20 nhịp/giây và gửi trạng thái 10 lần/giây. Khi bật `compact=1`, mỗi kết nối nhận đủ hồ sơ ở gói ngoài quê đầu tiên, khi đổi khu, đổi phòng, thay phiên bản nhân vật hoặc giao dịch. Các gói giữa hai lần đồng bộ vẫn có tọa độ, sinh lực, nội năng, trạng thái giao đấu, người chơi cùng khu và yêu thú. Khi vào lại, kết nối mới nhận lại hồ sơ. Biên nhận lệnh chỉ giữ dấu nhận dạng và nội dung phản hồi. Gửi lại cùng lệnh luôn nhận trạng thái hiện hành.
- [API](apps/game-server/Program.cs) cấp vé WebSocket dùng một lần trong 30 giây. [GameStore](apps/game-server/GameStore.cs) kiểm tra khoảng cách, trạng thái nhiệm vụ, nguồn tri thức và phần thưởng.
- [Dữ liệu Q0001](content/onboarding.json) dùng chung quest ID. Các biến thể chi tiết, hội thoại bổ sung và vị trí trên bản đồ là bản nháp. Mỗi xuất thân có một bản đồ, người giao việc, vật thể, điểm xuất phát và vùng va chạm riêng.
- [Tám tạo hình](art/generated/intro/heroes.png) có [bộ chuyển động riêng](apps/web-game/src/actors/hero-frames.ts). Mỗi bộ có 6 bước nhìn từ trước, 6 bước nhìn từ sau, 6 tư thế tương tác và 6 tư thế chiến đấu. Game tải từng bộ khi xem trước hoặc gặp nhân vật trên bản đồ. 32 y phục mua trong thư viện vẫn dùng mẫu mặc thử theo giới tính khi đứng và lớp áo trên hình động khi di chuyển. Lương Tế An giữ [ảnh gốc](art/generated/intro/people.png). Các NPC khác có [ảnh riêng](art/generated/creek). [Bộ khớp](apps/web-game/src/actors/motion.ts) tính nhịp bước theo quãng đường hiển thị, hướng nhìn và tư thế tương tác. [Phần vẽ](apps/web-game/src/actors/paint.ts) dùng chung cho bản đồ và chân dung hội thoại. Năm người đi đường chỉ xuất hiện ở phía máy khách, không nhận nhiệm vụ hoặc chặn đường. Khi bật giảm chuyển động trên hệ điều hành, họ đứng yên và một số cử động phụ được lược bỏ.
- [Manifest](art/manifest.json) ghi nguồn ảnh, mã kiểm tra và ảnh tham chiếu. Prompt nằm cạnh [ảnh gốc](art/generated/intro) và [các khung chuyển động](art/generated/motion). Các hình này chưa được duyệt phát hành.

## Giới hạn

Mặc định máy chủ chỉ nghe trên loopback. Chế độ `dev:lan` bật thêm cổng thử điện thoại. Dữ liệu nhân vật và token thử nghiệm nằm trong `.local/game-state.json`. Với nhân vật khách, xóa localStorage có thể làm mất quyền truy cập. Tài khoản dùng phiên riêng có thời hạn tối đa 3 ngày. Khi máy chủ khởi động lại, cần đăng nhập lại. Chỉ mở một tab cho mỗi nhân vật. Khi mất kết nối, client xin vé mới và đọc lại trạng thái. Nếu phản hồi lệnh bị mất, mở sổ tay và xác nhận lại lệnh đang chờ.

Chưa có tài khoản phát hành, PostgreSQL, tổ đội Khe Cạn hay tuyến tu luyện theo chính truyện. Các mốc đột phá của đồ giám đang dùng để thử cơ chế. Hai quyết định về linh căn và mốc Q0010 vẫn chờ duyệt. Không đưa bản local lên mạng công cộng.
