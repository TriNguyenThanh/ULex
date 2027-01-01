# Mô tả giao diện ULex

Tài liệu này mô tả nội dung và bố cục từng màn. Màu, chữ, component và hành vi chung theo `.claude/rules/design/ui-rules.md`.

## 1. Danh sách màn

| Đường dẫn         | Màn               | Ai dùng       | Ghi chú           |
| ----------------- | ----------------- | ------------- | ----------------- |
| `/login`          | Đăng nhập         | Khách         |                   |
| `/register`       | Đăng ký           | Khách         |                   |
| `/reset-password` | Đặt lại mật khẩu  | Khách         | Chỉ hướng dẫn     |
| `/notebooks`      | Bảng điều khiển   | Người dùng    |                   |
| `/notebooks/:id`  | Hỏi đáp           | Chủ sổ        |                   |
| `/settings`       | Cài đặt           | Người dùng    |                   |
| `/admin`          | Quản trị          | Quản trị viên |                   |

Chưa đăng nhập mà vào màn trong thì chuyển về `/login`. Đăng nhập xong vào `/notebooks`.

Các màn trong có chung thanh trên cùng: tên ULex (bấm về `/notebooks`), liên kết "Cài đặt", nút "Đăng xuất". Quản trị viên thấy thêm liên kết "Quản trị".

## 2. Đăng nhập, đăng ký, đặt lại mật khẩu

Một thẻ nằm giữa màn hình.

| Màn              | Ô nhập                               | Nút chính      | Liên kết                |
| ---------------- | ------------------------------------ | -------------- | ----------------------- |
| Đăng nhập        | Email, mật khẩu                      | Đăng nhập      | Đăng ký, quên mật khẩu  |
| Đăng ký          | Email, mật khẩu, nhập lại mật khẩu   | Tạo tài khoản  | Đăng nhập               |
| Đặt lại mật khẩu | Không có                             | Không có       | Đăng nhập               |

- Lỗi hiện ngay dưới ô nhập hoặc trên nút, giữ nguyên chữ đã nhập.
- Sai email hay sai mật khẩu đều báo chung "Email hoặc mật khẩu không đúng".
- Đặt lại mật khẩu không gửi email. Trang chỉ ghi: "Liên hệ quản trị viên để nhận mật khẩu tạm. Đăng nhập xong, đổi mật khẩu trong Cài đặt."

## 3. Bảng điều khiển `/notebooks`

- Tiêu đề "Sổ tay của bạn" và nút chính "Tạo sổ".
- Lưới thẻ, mỗi thẻ một sổ: tên, ngày tạo, số tài liệu. Bấm thẻ để vào màn hỏi đáp.
- Menu trên thẻ: "Xoá sổ". Hộp thoại nêu tên sổ và báo tài liệu trong sổ sẽ mất.
- "Tạo sổ" mở hộp thoại có một ô tên.
- Rỗng: "Chưa có sổ tay nào" kèm nút "Tạo sổ".

## 4. Hỏi đáp `/notebooks/:id`

```
+------------------------------------------------------------+
| ULex    Tên sổ                        Cài đặt   Đăng xuất  |
+----------------+-------------------------------------------+
| Tài liệu (2/20)|  Câu hỏi của người dùng                   |
| [Tải tệp lên]  |                                           |
|                |  [Có căn cứ]                              |
| luat-a.pdf     |  Câu trả lời ...  [Điều 5] [Điều 12]      |
|   Sẵn sàng     |                                           |
| luat-b.docx    |                                           |
|   Đang xử lý   |                                           |
|                +-------------------------------------------+
|                | [ Nhập câu hỏi ...              ] [Gửi]   |
+----------------+-------------------------------------------+
```

### Cột trái: tài liệu

- Nút "Tải tệp lên" nhận PDF có chữ và DOCX, tối đa 20 tệp mỗi sổ. Đủ 20 thì khoá nút.
- Ghi chú dưới nút: "Chỉ tải văn bản luật công khai".
- Mỗi tệp: tên, trạng thái (Chờ xử lý, Đang xử lý, Sẵn sàng, Lỗi), nút xoá.
- Đang xử lý: hiện tiến độ, hỏi lại mỗi 2 giây. Lỗi: hiện lý do (ví dụ tệp là bản scan).
- Văn bản "sửa đổi, bổ sung": cảnh báo, khuyên dùng văn bản hợp nhất.

### Khung chat

- Dòng ghi chú: "Trả lời theo tài liệu bạn tải lên".
- Chưa có tệp "Sẵn sàng" thì khoá ô hỏi và nói rõ lý do.
- Enter để gửi, Shift+Enter xuống dòng.
- Khi đang trả lời: hiện các bước (tách câu hỏi, tìm, lọc, viết, kiểm tra), bấm vào xem chi tiết; lượt tìm lại hiện thành lượt 2. Nút "Gửi" đổi thành "Dừng".
- Không lưu lịch sử: tin nhắn chỉ còn trên màn đến khi tải lại hoặc rời trang. Mỗi câu hỏi độc lập, không nối ngữ cảnh câu trước.

### Kết quả

| Trạng thái     | Hiển thị                                                |
| -------------- | ------------------------------------------------------- |
| Có căn cứ      | Các câu trả lời, mỗi câu kèm chip điều luật             |
| Một phần       | Như trên, thêm mục nêu ý chưa đủ căn cứ                 |
| Từ chối        | "Không đủ căn cứ trong tài liệu của sổ này"             |
| Lỗi kỹ thuật   | Báo lỗi màu `danger`, kèm "Thử lại", không coi là từ chối |

### Xem điều luật

Bấm chip thì mở khung bên phải: tên tệp, số điều, tiêu đề, nguyên văn lấy từ database. Đóng bằng nút hoặc Esc.

### Màn hẹp (375px)

Cột tài liệu thu vào ngăn trượt, mở bằng nút "Tài liệu". Khung điều luật phủ toàn màn.

## 5. Cài đặt `/settings`

Ba thẻ xếp dọc:

| Thẻ       | Nội dung                                                 |
| --------- | -------------------------------------------------------- |
| Tài khoản | Email (chỉ xem), ngày tạo                                |
| Mật khẩu  | Mật khẩu cũ, mật khẩu mới, nhập lại; nút "Đổi mật khẩu"  |
| Giao diện | Theo hệ điều hành, sáng, tối                             |

## 6. Quản trị `/admin`

- Chỉ tài khoản quản trị vào được, kiểm ở backend.
- Bảng người dùng: email, ngày tạo, số sổ.
- Thao tác: đặt mật khẩu tạm, xoá tài khoản (có hộp thoại xác nhận). Không tự xoá tài khoản của mình.
- Đặt mật khẩu tạm: hỏi lại trước khi đặt; hệ thống sinh ngẫu nhiên, hiện một lần cho quản trị viên, và đăng xuất mọi phiên của người dùng đó.
- Tài khoản quản trị đầu tiên được gán bằng một lệnh SQL, không có màn đăng ký riêng.
- Không xem tài liệu hay câu hỏi của người dùng.
