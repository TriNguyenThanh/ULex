# Giao diện

Dự án chưa có bộ màu / font riêng; đừng tự đặt thành chuẩn. Ưu tiên đơn giản, chạy được.

## Trang (thiết kế mục 11)

| Đường dẫn | Nội dung |
| --- | --- |
| `/login`, `/register` | Tài khoản |
| `/notebooks` | Danh sách sổ |
| `/notebooks/:id` | Tài liệu, chat, xem điều luật |

## Hành vi

1. Danh sách nào cũng có đủ: đang tải, lỗi kèm Thử lại, rỗng, có dữ liệu.
2. Trạng thái tài liệu hỏi lại mỗi 2 giây đến khi `ready` hoặc `failed`.
3. Hỏi đáp hiện từng bước, bấm xem được chi tiết, có nút "Dừng".
4. `refused` và `partial` hiện rõ là thiếu căn cứ, khác hẳn với lỗi kỹ thuật.
5. Ghi rõ "Trả lời theo tài liệu bạn tải lên" và "Chỉ tải văn bản luật công khai".
6. Nút gửi khoá khi đang chờ; xoá tài liệu thì hỏi lại.
7. Chữ giao diện tiếng Việt có dấu, câu ngắn, không emoji.
