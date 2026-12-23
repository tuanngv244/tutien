# Kế hoạch chơi trên điện thoại · Lần theo chín bến

Mạch thử từ cấp 6 đến 60 bám theo chiếc bát sứt và dòng nước đắng của chương mở. Ở Bến Lê, bà con chỉ còn đủ nước cho một cửa guồng. Dưới thác, một người mẹ nhận ra cây sáo của con. Trong động, một cô bé chờ cha về khi đèn sắp cạn dầu. Khi trở lại cùng bản đồ, người chơi gặp lại những người từng nhờ mình.

| Nhịp chơi | Thực hiện | Điều kiện kiểm tra |
|---|---|---|
| Nhận lời | Lời nhờ riêng cho từng chặng. Để dành phát hiện cho lúc điều tra xong. | Đọc được mục tiêu, địa danh và nút đi ngay ở khung ngang 568 × 320. |
| Tìm dấu | Đặt vật chứng gần các trạm của năm ngoại vực. Cho chọn điều tra hoặc hoàn thành cách cũ. | Chạm vật trên tranh hoặc dùng dẫn đường. Không cần tiêu nội năng khi giải dấu. |
| Suy đoán | Chọn dấu thật, ghép đôi hoặc xếp thứ tự theo lời kể. | Không đếm giờ. Được sửa khi sai. Máy chủ kiểm tra chặng, vùng, khoảng cách và lời giải. |
| Trả lời | Năm lần chọn cách giúp một người. Chặng liền sau đổi vị trí, lời dẫn và cách giải. Người cũ nhắc lại chuyện đó về sau. | Lựa chọn và bằng chứng còn nguyên khi tải lại. Mỗi chặng chỉ nhận công một lần. |
| Tiếp bước | Trên màn chơi, tách nút mở lời nhờ và thao tác đi tiếp. Tự cập nhật sau mỗi lần giao. | Không tự nhận hợp đồng, tự đánh, tự di chuyển sang vùng PvP hoặc mở hộp thoại giữa trận. |

Nội dung thử theo [quyết định hiện có](canon/DECISIONS.md). Giữ mốc nhiệm vụ, phần công, luật vùng chung và các điều kiện thử luyện. Điều tra không cộng lượt hạ thú hoặc dùng chiêu vào chỉ số chiến đấu.

## Đường chơi

Chạm tên chặng để đọc lời nhắn. Chạm **Tìm dấu** để đến vật chứng, hoặc chạm thẳng vào vật trên đường. Khi đến gần, chọn **Xem dấu**. Chạm lại một lựa chọn để gỡ, sau đó bấm **Đối chiếu**. Nếu rời game sau khi giải đúng, mở lại nhiệm vụ để xem phát hiện và về trạm nhận công. Các lựa chọn chưa đối chiếu chỉ nằm trên màn hình hiện tại.

| Vùng | Cấp có thể điều tra | Vật chứng |
|---|---|---|
| Ngoại ô Vọng Khê | 8, 9 | Mái rạ ven bến, trục guồng |
| Liên Thác Ngọc Khê | 11, 24, 33 | Ống trúc, vũng nước đỏ, hồ dưới thác |
| Động Hàn Tinh | 16, 31, 38, 51 | Tời kéo tro, xe quặng, đèn thạch anh, tời bên mắt lò |
| Sa mạc Lưu Kim | 21, 40, 41 | Bia đo bóng, chum soi trăng, lều cát |
| Cấm địa Xích Phong | 27, 45, 57, 58 | Lư đồng, bệ đá, cây phong, then đàn |

![Chọn cách chia nước tại Bến Lê](art/mobile/ben-le.png)

Tại Bến Lê, nếu ngươi giữ nước cho đò thì phải đón trẻ qua bến trước khi động vào trục guồng. Nếu cứu ruộng mạ, người thợ lại chỉ cách tháo nước vào đồng. Về sau, chính những người được giúp sẽ gặp lại ngươi bên chân cầu.

![Điều tra ở Lò Cũ trên khung ngang 568 × 320](art/mobile/lo-cu.png)

## Đối chiếu khi phát triển

- Năm cặp chặng lựa chọn và hồi âm lần lượt là 8 → 36, 10 → 47, 15 → 38, 20 → 42 và 26 → 45. Ở mỗi cặp, chặng ngay sau lựa chọn có hai phiên bản. Các nhánh nhập lại tuyến chung sau điều tra. Bản lưu đã qua lựa chọn trước khi cập nhật dùng lời kể trung tính khi hồi tưởng.
- [Lời nhờ, nhánh và vật chứng](../apps/game-server/FieldNotes.cs) dùng chỉ số chặng của [tuyến hiện có](../apps/game-server/Trail.cs). Máy chủ chỉ nhận đáp án tại vật chứng của đúng chặng, trong phạm vi 100 đơn vị. Giải đúng chưa phát phần công. Trả nhiệm vụ ở trạm mới ghi vào Sổ tay và nhận thưởng.
- Tranh lấy từ bản đồ và bảng vật thể vùng đã có. Dấu điều tra thuộc riêng từng nhân vật. Khi mở sổ, thế giới chung và PvP vẫn chạy.
- Chạy `npm test` để kiểm tra cả hai đường chơi và thử gửi lặp. Chạy `npm run test:browser -- chapter.spec.ts` để đi từ chương mở đến Guồng Nước, kiểm tra lựa chọn và tải lại trên trình duyệt cảm ứng mô phỏng.
