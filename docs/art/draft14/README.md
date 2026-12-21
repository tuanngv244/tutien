# Cửu Khê Giới · Bản chơi thử 14

Ảnh chụp từ Chrome với dữ liệu thử. Bấm vào tên màn hình để xem ảnh gốc.

| Màn hình | Điểm kiểm tra |
| --- | --- |
| [Khung chơi](town-hud.png) | Hai thanh trạng thái, bộ chiêu, phím tắt và nút Truyền âm |
| [Thư viện](robe14.png) | Cuộn danh sách, chọn Lam Khói và đối chiếu y phục |
| [Sân luyện 568 × 320](practice-phone-compact.png) | Lọc phẩm cấp, loại cổ vật và điều khiển cảnh xem thử |
| [Truyền âm trên màn hình ngang](town-phone.png) | Chuyển kênh, chọn người nhận và nhập tin |
| [Bản đồ thành](town-map.png) | Bốn khu phố cùng 11 địa điểm |
| [Bên trong Sơn Môn Đài](interior.png) | Di chuyển tới NPC, bản đồ nhỏ và lối trở ra |
| [Kim Nha Vương](boss.png) | Vòng cảnh báo, vị trí người chơi và tầm đánh |
| [Đăng nhập quản trị](admin-login.png) | Lối vào dành cho người vận hành |
| [Sổ quản thành](admin.png) | Nhân vật, cáo thị, quản lý truyền âm và nhật ký |

## Kiểm tra bản 14

- `npm run build` và `npm test` hoàn thành. Kiểm tra 195 chiêu có thể dùng, nhịp chạm đòn của yêu thú, cô lập nội thất và các luồng lưu, nạp lại.
- `npm run test:browser` qua 40/40 bài trong 5,6 phút. Khách thử dùng bản lưu riêng trên cùng một máy.
- Với 8 kết nối WebSocket trong cùng nội thất, mẫu bản tin đầy đủ dài 5.254 ký tự và bản cập nhật ngắn dài 3.634 ký tự. Đây là độ dài JSON của mẫu thử, chưa tính chi phí truyền mạng. Thử tách phòng và kết nối lại thành công.
- Trang đăng nhập quản trị trả về 200 trên localhost. API chưa đăng nhập trả về 401. Cả trang quản trị và API trả về 404 qua cổng chơi 5175. Chưa kiểm tra với nhiều điện thoại thật.
