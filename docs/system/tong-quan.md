# ULex: Xây dựng hệ thống hỏi đáp pháp luật Việt Nam có khả năng tự kiểm chứng thông tin dựa trên InstructRAG cải tiến

## Mục tiêu nghiên cứu

Đóng góp chính: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt, để hệ thống từ chối thay vì trả lời bừa.

Người dùng tự thêm văn bản luật công khai vào sổ (tương tự NotebookLM). Hệ thống trả lời theo các văn bản đó, kèm **trích dẫn nguyên văn điều luật gốc**, và từ chối khi thiếu căn cứ.

## Phương pháp

Dựa trên **InstructRAG (ICLR 2025)**: thay lý do tự do bằng mô hình chấm riêng, thêm từ chối và một vòng tìm lại. Nhãn chấm mượn từ Self-RAG (ICLR 2024). Mô hình viết và mô hình chấm là hai mô hình riêng:

| Thành phần | Vai trò |
| --- | --- |
| Qwen3-8B | Tách câu hỏi, viết câu trả lời, viết lại câu tìm kiếm |
| Qwen3-1.7B (QLoRA) | Chấm `ISREL` và `ISSUP` |
| bge-m3 | Tạo vector để tìm điều luật |
| Code backend | Quyết định trả lời hay từ chối |

Hai tiêu chí chấm, mỗi tiêu chí trả về Có hoặc Không:

- **Độ liên quan (`ISREL`):** điều luật tìm được có liên quan đến câu hỏi không.
- **Căn cứ (`ISSUP`):** từng câu trong câu trả lời có được điều luật trích dẫn chứng minh không. Câu không đạt bị bỏ.

Khác với InstructRAG gốc: đánh giá tài liệu bằng nhãn Có/Không thay cho lý do tự do, kiểm từng câu trả lời, từ chối khi thiếu căn cứ, mỗi câu hỏi tìm tối đa hai lượt. So với nhãn của Self-RAG: không có `Retrieve` (luôn tìm), không chấm `ISUSE`.

Kết quả trả về là một trong ba trạng thái: trả lời đủ, trả lời một phần, hoặc từ chối.

## Môi trường

Máy phát triển dùng GTX 1650 4GB: Qwen3-1.7B chạy trên GPU, bge-m3 chạy trên CPU, Qwen3-8B chạy CPU hoặc trên máy có GPU ≥ 8 GB. Mọi mô hình chạy tại chỗ. Huấn luyện trên Kaggle với khoảng 2.000 mẫu.

## Đánh giá

200 câu trên ALQAC 2025: 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy (ẩn điều luật đúng).

Các cấu hình ablation:

| Cấu hình | Mô hình chấm | Tìm lại |
| --- | --- | --- |
| Baseline | InstructRAG-ICL (Llama-3-8B) gốc, không chấm riêng | Không |
| Baseline-FT | Llama-3-8B train QLoRA kiểu InstructRAG-FT, cùng ngân sách với bộ chấm, không chấm riêng | Không |
| A | Không chấm | Không |
| B | Qwen gốc | Không |
| B2 | Qwen gốc | Có |
| C | Qwen đã huấn luyện | Không |
| Full | Qwen đã huấn luyện (sản phẩm chính) | Có |
| D | Qwen3-8B (mô hình viết) tự chấm, để tham khảo | Có |

Mọi cấu hình chạy 3 seed. Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm. Ngoài ra so Full với InstructRAG trên tập con PopQA.

Thiết kế chung: [thiet-ke.md](thiet-ke.md). Chi tiết module: [module.md](module.md). Pipeline và bài báo nguồn của từng bước: [pipeline-va-bai-bao.md](pipeline-va-bai-bao.md).
