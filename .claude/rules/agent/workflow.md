# Quy trình làm việc

Áp dụng cho mọi thay đổi code:

1. Đọc `docs/system/thiet-ke.md` (phần sắp sửa) và module tương tự đã có.
2. Tìm hàm, interface, component đã có trước khi viết mới.
3. Làm đúng phạm vi yêu cầu, theo "Thứ tự làm" trong `CLAUDE.md`; không refactor lan sang chỗ khác.
4. Viết test cho hành vi mới. Giao diện thì mở thử bằng trình duyệt.
5. Chạy `node .claude/hooks/validate.mjs` (nhanh: thêm `--quick`). Chỉ báo "xong" khi các bước đạt; chưa đạt thì
   báo nguyên văn lỗi, nói rõ lỗi nào có sẵn từ trước.
6. Commit khi người dùng yêu cầu; không push nếu chưa được bảo.

Chức năng mới: skill `new-feature`. Kiểm tra: `/check` hoặc skill `validate`. Hook báo lỗi thì sửa code, không sửa hook.
