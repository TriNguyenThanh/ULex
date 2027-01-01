# Giao diện

Quy định chung cho mọi màn. Bố cục và nội dung từng trang nằm ở tài liệu thiết kế.

Phẳng, rộng rãi, ít đường kẻ. CSS thuần, không framework CSS, không thư viện giao diện hay icon. Có chế độ sáng và tối.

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

## Chữ và hình khối

- Font Montserrat 400 / 500 / 700, dự phòng `system-ui`. Chữ giao diện 14px; đoạn văn dài 15px, giãn dòng 1.6.
- Bo góc: nút và ô nhập 8, thẻ con 10, thẻ 14, hộp thoại 16, chip và nhãn 999.
- Khoảng cách theo bội 2: 6, 8, 10, 12, 14, 16. Các thẻ cách nhau 16.
- Icon SVG viết tại chỗ, 24x24, nét 2, `currentColor`.
- Tiếng Việt có dấu, câu ngắn, không emoji, không thuật ngữ lập trình.

## Component

| Component | Quy định |
| --- | --- |
| Nút thường | Cao 36, viền `control`, nền `surface` |
| Nút chính | Nền `primary`, chữ `on-primary`; mỗi vùng một nút |
| Nút xoá | Chữ và viền `danger` |
| Nút đang khoá | Mờ (opacity .45), không bấm được |
| Ô nhập | Cao 36, viền `control`; focus đổi viền `primary` |
| Thẻ | Nền `surface`, viền `line`, đệm 22x24; tiêu đề nằm trong thẻ |
| Hộp thoại | Rộng 520, nền mờ phía sau, đóng bằng Esc |
| Nhãn trạng thái | Nền `-soft`, chữ cùng tông, có biểu tượng |

Bóng chỉ cho lớp nổi (hộp thoại, menu thả, thông báo).

## Hành vi của component

1. Danh sách nào cũng có đủ: đang tải, lỗi kèm "Thử lại", rỗng, có dữ liệu. Đang tải hoặc lỗi thì không hiện "Chưa có".
2. Nút là động từ; đang gửi thì khoá và đổi chữ ("Đang tạo…"). Chặn gửi hai lần bằng `useRef`.
3. Gửi lỗi thì giữ nguyên chữ người dùng đã nhập.
4. Xoá thì hỏi lại bằng hộp thoại của app, nêu tên đối tượng và hậu quả. Không dùng `window.confirm / alert / prompt`.
5. Thiếu căn cứ (`partial`, `refused`) khác hẳn lỗi kỹ thuật (`danger`).
6. Thứ bấm được là `button`, `a`, `input` thật. Focus thấy rõ. Nút chỉ có icon phải có `aria-label`.

## Kiểm trước khi báo xong

- Sáng và tối đều đọc được.
- Xem ở 1920px, 1366px và 375px.
- Đã mở thật bằng trình duyệt; chưa mở được thì nói rõ.
