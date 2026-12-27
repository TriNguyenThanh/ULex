# Giao diện

Kiểu chatbot (Claude, Gemini): menu trái, khung chat ở giữa, ô nhập ghim đáy. Phẳng, rộng rãi, ít đường kẻ. CSS thuần, không framework CSS, không thư viện giao diện hay icon. Có chế độ sáng và tối.

## Trang (thiết kế mục 11)

| Đường dẫn | Nội dung |
| --- | --- |
| `/login`, `/register` | Một thẻ giữa màn hình, rộng tối đa 400px |
| `/notebooks` | Khung chung; vùng giữa là danh sách sổ, rỗng thì mời tạo sổ đầu tiên |
| `/notebooks/:id` | Khung chung: tài liệu ở menu trái, chat ở giữa, điều luật ở ngăn phải |

## Bố cục

Ba cột cao bằng màn hình, mỗi cột tự cuộn, trang không cuộn ngang. Không có thanh header ngang.

- **Menu trái, 260px, nền `surface`:** nút "Sổ mới", danh sách sổ; sổ đang mở xổ ra tài liệu, trạng thái và nút "Thêm tài liệu". Chân menu: "Chỉ tải văn bản luật công khai", nút sáng / tối, "Đăng xuất". Thu gọn được.
- **Khung chat, nền `bg`:** nội dung canh giữa, rộng tối đa 768px. Chưa hỏi gì thì lời chào và ô nhập nằm giữa màn hình.
- **Ngăn điều luật, 420px:** chỉ mở khi bấm trích dẫn, đóng bằng nút hoặc Esc.
- Dưới 900px: menu ẩn sau một nút, ngăn điều luật phủ toàn màn hình.

## Khung chat

- Câu hỏi: bong bóng canh phải, `primary` + `on-primary`.
- Trả lời: không bong bóng, chiếm hết bề rộng cột.
- Tiến trình: một dòng gấp được phía trên câu trả lời, giống phần suy nghĩ của chatbot. Đang chạy thì hiện tên bước; bấm để xem chi tiết từng bước.
- Trích dẫn: chip "Điều N" ngay sau mỗi câu (số điều lấy từ `GET /api/articles/{id}`). Bấm thì mở ngăn phải, nguyên văn điều luật trên nền `highlight`.
- Trạng thái: nhãn nền nhạt có biểu tượng và chữ. `partial` liệt kê phần chưa trả lời được. `refused` ghi rõ tài liệu chưa đủ căn cứ.
- Ô nhập: `textarea` tự cao dần, bo 16. Enter gửi, Shift+Enter xuống dòng. Đang chạy thì nút gửi thành "Dừng".
- Dưới ô nhập: "Trả lời theo tài liệu bạn tải lên".
- Chưa có tài liệu `ready` thì khoá ô nhập và nói lý do.

### Khác chatbot thường, không tự thêm

- Không chạy chữ, không giả hiệu ứng gõ: câu trả lời chỉ hiện sau khi qua `ISSUP`.
- Không có lịch sử chat: tải lại trang là mất. API chưa có route đọc `qa_logs`.
- Mỗi câu hỏi độc lập, không gợi ý rằng hệ thống nhớ câu trước.
- Không có nút tạo lại, thích, chia sẻ, chọn mô hình.

## Hành vi

1. Danh sách nào cũng có đủ: đang tải, lỗi kèm "Thử lại", rỗng, có dữ liệu. Đang tải hoặc lỗi thì không hiện "Chưa có".
2. Trạng thái tài liệu hỏi lại mỗi 2 giây đến khi `ready` hoặc `failed`.
3. Lỗi kỹ thuật dùng màu `danger` kèm "Thử lại", khác hẳn `refused` và `partial`.
4. Gửi lỗi thì giữ nguyên chữ trong ô nhập.
5. Không gửi hai lần: chặn bằng `useRef`, đồng thời khoá nút.
6. Xoá tài liệu thì hỏi lại bằng hộp thoại của app, nêu tên file và hậu quả. Không dùng `window.confirm / alert / prompt`.
7. Thứ bấm được là `button`, `a`, `input` thật. Focus thấy rõ, Esc đóng lớp trên cùng. Nút chỉ có icon phải có `aria-label`.

## Chữ và hình khối

- Font Montserrat 400 / 500 / 700, dự phòng `system-ui`. Chữ giao diện 14px; câu trả lời và điều luật 15px, giãn dòng 1.6.
- Bo góc: nút và ô nhập 8, thẻ 14, hộp thoại 16, chip 999. Nút cao 36.
- Tiêu đề khối nằm trong thẻ. Bóng chỉ cho lớp nổi.
- Icon SVG viết tại chỗ, 24x24, nét 2, `currentColor`.
- Tiếng Việt có dấu, câu ngắn, không emoji, không thuật ngữ lập trình. Nút là động từ, đang gửi thì đổi chữ ("Đang tạo…").

## Màu

Chỉ dùng biến, không viết mã màu trong component. Chép hai khối này vào file CSS chính.

```css
:root {
  color-scheme: light;
  --color-bg: #F8FAF7;
  --color-surface: #FFFFFF;
  --color-line: #DEE3DB;
  --color-control: #838B80;
  --color-ink: #1C231D;
  --color-muted: #5A645A;

  --color-primary: #24693D;
  --color-primary-hover: #1A5030;
  --color-primary-soft: #E7F3E9;
  --color-on-primary: #FFFFFF;
  --color-primary-text: #24693D;

  --color-supported: #24693D;
  --color-supported-soft: #E7F3E9;
  --color-partial: #8F4E00;
  --color-partial-soft: #FDF0DF;
  --color-refused: #525A52;
  --color-refused-soft: #EDF0EC;
  --color-danger: #B3261E;
  --color-danger-soft: #FCEBEA;

  --color-highlight: #FFF1B8;
}

html[data-theme="dark"] {
  color-scheme: dark;
  --color-bg: #121612;
  --color-surface: #1A1F1B;
  --color-line: #2D342E;
  --color-control: #6E776C;
  --color-ink: #E6EBE5;
  --color-muted: #A1AAA0;

  --color-primary: #2B7345;
  --color-primary-hover: #24633B;
  --color-primary-soft: #1C3123;
  --color-on-primary: #FFFFFF;
  --color-primary-text: #82CD9B;

  --color-supported: #82CD9B;
  --color-supported-soft: #1C3123;
  --color-partial: #EBAC63;
  --color-partial-soft: #35281A;
  --color-refused: #B5BDB4;
  --color-refused-soft: #282E29;
  --color-danger: #F38A82;
  --color-danger-soft: #3B2220;

  --color-highlight: #463F14;
}
```

- `control` là viền ô nhập và nút; `line` chỉ là đường kẻ trang trí.
- `primary` là nền nút; chữ và liên kết màu xanh dùng `primary-text`.
- `primary` trùng tông `supported`: nút bấm luôn nền đậm, nhãn trạng thái luôn nền `-soft` kèm biểu tượng.
- Mỗi trạng thái có biểu tượng và chữ riêng, không phân biệt chỉ bằng màu.
- Chế độ mặc định theo hệ điều hành; người dùng đổi thì nhớ trong `localStorage`.

## Kiểm trước khi báo xong

- Sáng và tối đều đọc được.
- Xem ở 1920px, 1366px và 375px.
- Đã mở thật bằng trình duyệt; chưa mở được thì nói rõ.
