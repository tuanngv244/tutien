# Giao diện điện thoại · Cửu Khê Giới

Ưu tiên ba việc khi chơi ngang bằng hai tay. Người chơi cần thấy đường dưới chân, biết lúc nào phải né và dùng được chiêu ngay cả khi đang di chuyển. Bảng tra cứu và nhập chữ chỉ chiếm màn hình khi được mở.

## 1. Khám phá và tìm đường

![Đường làng Vụ Sơn hạ, khung ngang 844 × 390](art/mobile/explore.png)

- Góc trái hiển thị máu, nội năng và nhiệm vụ. Có thể thu gọn phần mô tả nhiệm vụ bằng mũi tên cạnh **Truyền âm**.
- Góc phải dành cho trạm, bản đồ và nút bốn ô. Dấu son mở cáo thị. Các chức năng ít dùng hơn như thiết lập và hướng dẫn nằm trong menu có nhãn.
- Cần đi và hai bình thuốc nằm dưới tay trái. Tay phải dùng tám ô chiêu, sở trường, đánh thường, né và đỡ. Vị trí các nút giữ nguyên khi vào trận.
- Bản đồ khu vực ở quê mở trên hai phần tranh nối tiếp. **Phóng to** đưa vị trí người chơi vào khung nhìn. Kéo để xem đường qua hai bờ. Trên bảng truyền tống, **Đi tới trạm gần nhất** nằm cạnh tiêu đề để các mốc trên tranh vẫn bấm được.

![Bản đồ khu vực đã phóng to quanh người chơi](art/mobile/near.png)

## 2. Giao đấu

![Kim Nha Vương đang lao tới, bảng nhiệm vụ đã thu gọn](art/mobile/boss.png)

Khi tới gần đại yêu, camera chừa khoảng trống phía trên để thấy tư thế lấy đà. Tên, lượng máu và tầm đánh của mục tiêu nằm ở mép trên. Vòng dưới đất báo phạm vi đòn. Hoạt ảnh tiếp đất theo xác nhận của máy chủ. Khi bật giảm chuyển động, vòng cảnh báo vẫn hiện.

Âm thanh ưu tiên đòn của người chơi và cảnh báo từ quái gần nhất đang lấy đà. Nhạc nền hạ âm lượng khi ra đòn. Nhịp chân theo quãng đường đã đi.

## 3. Nhập chữ và xoay máy

Ô nhập dùng cỡ chữ tối thiểu 16 px. Khi bàn phím thu hẹp vùng nhìn, bảng nhập bám theo vùng còn thấy được. Chỉ cuộn khi ô đang gõ bị che. Sau khi gửi truyền âm, game không tự gọi lại bàn phím đã đóng. Xoay máy vẫn giữ phiên nhân vật.

## Kiểm tra khi thay đổi giao diện

Cần di chuyển gửi đổi hướng trong tối đa 40 ms và nhắc lại lệnh đang giữ mỗi 100 ms. Nhân vật phản hồi ngay trên máy bằng một đoạn di chuyển dự đoán có kiểm tra va chạm. Máy chủ gửi tốc độ hiện tại để khớp thú cưỡi, vận tiêu và hiệu ứng chậm. Vị trí dùng để đánh, tương tác và nhận nhiệm vụ vẫn do máy chủ xác nhận. Khi mất gói vị trí quá 300 ms, phần dự đoán ngừng đi thêm. Chạm cần sẽ hủy đường đi tự động, giữ mục tiêu chiến đấu cho ngón còn lại thao tác.

Kiểm thử `joystick.spec.ts` thêm độ trễ hai chiều 130–170 ms vào kết nối WebSocket, đo phản hồi trước gói máy chủ đầu tiên, đảo hướng, thả tay, giới hạn số lệnh và thao tác hai ngón. Các phép đo này chạy trên Chrome mô phỏng điện thoại.

- Chạy `npm run build` và `npm run test:browser`. Xem các ảnh `test-results/phone-*.png` ở kích thước thật. Đối chiếu các khung ngang 568 × 320, 667 × 375, 844 × 390, 852 × 393 và 932 × 430.
- Trên màn hình mật độ cao, so vị trí chạm với chân NPC và kiểm tra cả tám ô chiêu. Độ phân giải vẽ tối đa 2× với ngân sách khoảng 1,45 triệu điểm ảnh, luôn giữ ít nhất 1×. Trình duyệt hỗ trợ xử lý nền sẽ vẽ chi tiết địa hình trong Web Worker.
- **Cần xác nhận trên thiết bị thật** với Safari iOS và Chrome Android. Thử bàn phím tiếng Việt ở đăng nhập, đặt tên, tìm đồ và truyền âm. Kiểm tra hai hướng tai thỏ, kéo cần đồng thời bấm né, nghe tiếng chân và cảnh báo bằng loa máy, rồi đi qua nhiều vùng để theo dõi giật hình khi máy nóng. Kiểm thử tự động dùng Chrome với vùng nhìn và bàn phím mô phỏng.
