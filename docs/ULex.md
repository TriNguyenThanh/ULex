# ULex: Xây dựng hệ thống hỏi đáp pháp luật Việt Nam có khả năng tự kiểm chứng thông tin dựa trên kiến trúc Self-RAG cải tiến

## Mục tiêu nghiên cứu

Đóng góp chính: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt, để hệ thống từ chối thay vì trả lời bừa.

Người dùng tự thêm văn bản luật công khai vào sổ (tương tự NotebookLM). Hệ thống trả lời theo các văn bản đó, kèm **trích dẫn nguyên văn điều luật gốc**, và từ chối khi thiếu căn cứ.

## Phương pháp

Dựa trên **Self-RAG (ICLR 2024)**, ở dạng rút gọn và có thêm một vòng tìm lại. Mô hình viết và mô hình chấm là hai mô hình riêng:

| Thành phần | Vai trò |
| --- | --- |
| Gemini API | Tách câu hỏi, viết câu trả lời, viết lại câu tìm kiếm |
| Qwen3-1.7B (QLoRA) | Chấm `ISREL` và `ISSUP` |
| bge-m3 | Tạo vector để tìm điều luật |
| Code backend | Quyết định trả lời hay từ chối |

Hai tiêu chí chấm, mỗi tiêu chí trả về Có hoặc Không:

- **Độ liên quan (`ISREL`):** điều luật tìm được có liên quan đến câu hỏi không.
- **Căn cứ (`ISSUP`):** từng câu trong câu trả lời có được điều luật trích dẫn chứng minh không. Câu không đạt bị bỏ.

Khác với Self-RAG gốc: luôn tìm kiếm (không có `Retrieve`), không chấm độ hữu ích (`ISUSE`), mỗi câu hỏi tìm tối đa hai lượt.

Kết quả trả về là một trong ba trạng thái: trả lời đủ, trả lời một phần, hoặc từ chối.

## Môi trường

Máy phát triển dùng GTX 1650 4GB: Qwen chạy trên GPU, bge-m3 chạy trên CPU. Huấn luyện trên Kaggle với khoảng 2.000 mẫu.

## Đánh giá

200 câu trên ALQAC 2025: 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy (ẩn điều luật đúng).

So sánh bốn bản:

| Bản | Mô hình chấm |
| --- | --- |
| A | Không chấm |
| B | Qwen gốc |
| C | Qwen đã huấn luyện (sản phẩm chính) |
| D | Gemini |

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm.

Thiết kế chung: [system/thiet-ke.md](system/thiet-ke.md). Chi tiết module: [system/module.md](system/module.md).
