# Đặt tên

| Thứ | Quy ước | Ví dụ |
| --- | --- | --- |
| Code, tên bảng, cột, route, khoá JSON | tiếng Anh | `notebooks`, `law_number`, `article_ids` |
| Chú thích, chuỗi giao diện, tài liệu | tiếng Việt có dấu | |
| Bảng | `snake_case`, số nhiều | `qa_logs` |
| Cột | `snake_case` | `created_at`, `notebook_id` |
| Khoá JSON | `snake_case` | `article_ids` |
| Migration | `<số>_<ten>.sql` trong `backend/migrations/` | `00001_init.sql` |
| Gói Go | một từ, chữ thường | `retrieval` |
| File Go | chữ thường, nối `_`; test là `_test.go` | `split_articles.go` |
| Interface | khai ở gói sử dụng, đặt theo việc | `Searcher`, `Judge`, `Writer` |
| Component React | PascalCase `.tsx` | `ArticlePanel.tsx` |
| Module TypeScript khác | camelCase `.ts` | `api.ts` |
| Đường dẫn API | `/api/<tài-nguyên>`, số nhiều | `/api/notebooks/{id}/ask` |
| Biến môi trường | `UPPER_SNAKE_CASE`, khai trong `.env.example` | `JUDGE_URL` |
