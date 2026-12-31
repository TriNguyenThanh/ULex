# Danh sách kiểm schema (ULex)

- [ ] Đã tìm bảng / cột có sẵn trong `backend/migrations/`
- [ ] Viết được mục đích bảng trong một câu, biết module sở hữu
- [ ] `NOT NULL` cho cột bắt buộc; cho null thì có lý do
- [ ] `CHECK` cho trạng thái; `UNIQUE` cho cái phải duy nhất
- [ ] Khoá ngoại thật, `ON DELETE` có lý do, có index
- [ ] Truy vấn dữ liệu người dùng lọc được theo sổ / chủ sổ
- [ ] File migration mới kèm file `.rollback.sql`, không sửa file đã commit
- [ ] Đã chạy `yoyo apply` trên database dev, đã sửa SQL trong `repo.py`
- [ ] Không secret, không dữ liệu thật trong migration
- [ ] Đổi khác `thiet-ke.md` thì đã hỏi và cập nhật tài liệu
