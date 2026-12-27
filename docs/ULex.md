# ULex: Xây dựng hệ thống hỏi đáp pháp luật Việt Nam có khả năng tự kiểm chứng thông tin dựa trên kiến trúc Self-RAG cải tiến

## Mục tiêu nghiên cứu

Cải tiến phương pháp **Self-RAG (ICLR 2024)** cho đặc thù ngữ liệu pháp luật Việt Nam trên nền tảng GPU tiêu chuẩn (16GB–24GB+ VRAM, bỏ qua giới hạn nén 4GB VRAM). Hệ thống sử dụng **mô hình tạo sinh (Generative)** cỡ vừa (`7B–14B`) để tổng hợp câu trả lời đa điều luật kèm **trích dẫn nguyên văn điều luật gốc**, đồng thời dùng xác suất (`logprobs`) của bộ ký hiệu đánh giá chuẩn hóa để kiểm soát chất lượng:

- **Quyết định tìm kiếm (`Retrieve`):** `[Retrieval]`, `[No Retrieval]`, `[Retrieve_More]`. Tự xác định có cần tra cứu hay không, hoặc có cần tra cứu bổ sung thêm vòng lặp khi phát hiện điều luật dẫn chiếu còn thiếu.
- **Đánh giá độ liên quan (`ISREL`):** `[Relevant]`, `[Irrelevant]`. Tự chấm điểm từng điều luật tìm được xem có thực sự liên quan đến câu hỏi hay là thông tin nhiễu.
- **Kiểm tra tính xác thực (`ISSUP`):** `[Fully supported]`, `[Partially supported]`, `[No support]`. Đối chiếu ngược câu trả lời nháp với toàn bộ các điều luật gốc để đánh giá mức độ chứng minh đầy đủ.
- **Đánh giá độ hữu ích (`ISUSE`):** `[Utility:1]` đến `[Utility:5]`. Chấm điểm mức độ rõ ràng, đầy đủ và bám sát trọng tâm câu hỏi.
