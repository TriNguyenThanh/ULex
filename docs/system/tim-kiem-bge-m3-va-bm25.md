# Tìm kiếm điều luật: bge-m3 và BM25

BM25 so khớp từ, bge-m3 so khớp nghĩa.

## So sánh

| | BM25 | bge-m3 (vector dense) |
| --- | --- | --- |
| Cách làm | Đếm từ trùng, từ hiếm được điểm cao | Đổi văn bản thành vector 1024 chiều, so độ gần |
| Mạnh | Từ khoá chính xác: số hiệu luật, thuật ngữ | Hỏi bằng lời thường, khác chữ trong luật |
| Yếu | Dùng từ đồng nghĩa thì trượt | Dễ lẫn các điều gần giống nhau, kém với số hiệu |
| Chi phí | Nhẹ, không cần mô hình | Phải chạy mô hình để tạo vector |

Ví dụ minh hoạ (chưa đo): người dùng hỏi "đuổi việc", luật viết "đơn phương chấm dứt hợp đồng lao động". BM25 khó tìm ra, bge-m3 có khả năng tìm được.

## Lựa chọn của ULex

- bge-m3 là cách tìm chính: cosine trên pgvector, quét toàn bộ điều trong sổ.
- BM25 (`pg_textsearch`) để ở bước cuối, chỉ làm nếu còn thời gian, và cắt đầu tiên nếu trễ.
- Nếu làm, ghép kết quả hai cách (hybrid) để bù điểm yếu cho nhau.

## Lưu ý khi làm BM25

- bge-m3 gốc còn xuất được trọng số từ (sparse), gần với BM25. Cách chạy `llama-server` hiện tại chỉ lấy vector dense.
- PostgreSQL không có sẵn cấu hình tách từ tiếng Việt. Dùng cấu hình `simple` thì chỉ tách theo âm tiết.
- Image `pgvector/pgvector` không kèm `pg_textsearch`, phải cài thêm.

Bài báo: [bge-m3.pdf](../paper/bge-m3.pdf). Thiết kế chung: [thiet-ke.md](thiet-ke.md).
