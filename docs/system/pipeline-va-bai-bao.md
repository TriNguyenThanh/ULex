# Pipeline ULex và bài báo nguồn

ULex là InstructRAG có kiểm chứng: Qwen3-8B viết, Qwen3-1.7B đã train chấm từng điều và từng câu, code quyết định trả lời hay từ chối.

Tài liệu này ghép [thiet-ke.md](thiet-ke.md), [module.md](module.md) và mục 7 của các bản phân tích trong [docs/paper/phan-tich/](../paper/phan-tich/).

![Pipeline ULex và bài báo nguồn](diagram/pipeline-va-bai-bao.svg)

Bản HTML: [diagram/pipeline-va-bai-bao.html](diagram/pipeline-va-bai-bao.html).

## 1. Pipeline bằng lời

Ví dụ: người dùng đã tải Bộ luật Lao động vào sổ và hỏi "Công ty có được đuổi việc nhân viên đang mang thai không?".

**Trước khi hỏi: nạp tài liệu.** Hệ thống đọc file, cắt thành từng "Điều", rồi biến mỗi điều thành một dãy số (vector) để sau này tìm theo nghĩa. Việc này làm một lần khi tải file.

**Khi hỏi, hệ thống đi 7 bước:**

1. **Tách câu hỏi.** Qwen3-8B xem câu hỏi có gồm nhiều ý không. Câu ví dụ chỉ có một ý. Câu hỏi gốc luôn được giữ lại để tìm.
2. **Tìm.** Lấy 8 điều có nghĩa gần câu hỏi nhất. Trong đó có thể có điều đúng (cấm chấm dứt hợp đồng vì lý do mang thai), nhưng cũng có điều chỉ na ná, như điều về nghỉ thai sản.
3. **Lọc (`ISREL`).** Qwen đọc từng cặp "câu hỏi + một điều" và trả lời: điều này có giúp trả lời câu hỏi không? Có hoặc Không. Giữ tối đa 4 điều được chấm Có.
4. **Viết.** Qwen3-8B viết câu trả lời chỉ dựa trên các điều còn lại, mỗi câu ghi rõ dựa vào điều nào. Ví dụ: "Công ty không được đơn phương chấm dứt hợp đồng với người lao động vì lý do mang thai [Điều 137]."
5. **Kiểm (`ISSUP`).** Qwen3-1.7B đọc từng cặp "một câu Qwen3-8B viết + đúng điều câu đó trích" và trả lời: điều luật này có thật sự nói như câu kia không? Câu bị chấm Không thì bị xoá. Bước này chặn việc mô hình viết nói thêm điều luật không có.
6. **Tìm lại.** Nếu không còn điều nào, hoặc có câu bị xoá, Qwen3-8B viết lại câu tìm kiếm theo cách khác rồi làm lại bước 2-5. Chỉ làm đúng một lần.
7. **Quyết định.** Code, không phải mô hình, chọn lần làm tốt hơn rồi kết luận theo luật cố định:
   - **Trả lời đủ**: mọi ý đều có căn cứ.
   - **Trả lời một phần**: có ý có căn cứ, có ý không.
   - **Từ chối**: không có căn cứ nào.

Nguyên văn điều luật hiện cho người dùng luôn lấy từ database, không để mô hình chép lại.

**Vì sao phải train Qwen.** Qwen chỉ làm hai việc chấm Có/Không ở bước 3 và 5. Qwen gốc chấm luật tiếng Việt chưa giỏi, nên cần dạy thêm bằng ví dụ có sẵn đáp án:

| Việc | Một mẫu dạy |
| --- | --- |
| `ISREL` (bước 3) | điều luật + câu hỏi -> Có/Không |
| `ISSUP` (bước 5) | điều luật + một câu khẳng định -> Có/Không |

Đây là đóng góp chính của đề tài: một mô hình nhỏ chấm đúng hơn, để hệ thống biết từ chối thay vì trả lời bừa.

## 2. Ba luồng

**Train (Kaggle, offline)**

1. Lấy khoảng 2.000 mẫu Có/Không: VLSP 2025 NLI (điều + câu hỏi) cho `ISREL`, ViLegalNLI (điều + phát biểu) cho `ISSUP`.
2. QLoRA trên Qwen3-1.7B, 3 seed.
3. Gộp LoRA, xuất GGUF Q8, chạy bằng `llama-server`.

**Nạp tài liệu (`ingest`, worker nền)**

1. Đọc PDF có chữ (`pdftotext`) hoặc DOCX.
2. Tách theo dòng "Điều N.".
3. bge-m3 tạo vector cho từng điều, ghi vào pgvector trong một transaction.

**Hỏi đáp (`qa`, `/ask`)**

| Bước | Việc | Ai làm | Sự kiện `/ask` |
| --- | --- | --- | --- |
| 1. Tách câu hỏi | Tách thành 1-3 ý, luôn giữ câu gốc | Qwen3-8B | `split` |
| 2. Tìm | Tìm 8 điều gần nhất trong sổ | bge-m3 | `search` |
| 3. Lọc | Chấm `ISREL`, giữ tối đa 4 điều | Qwen | `filter` |
| 4. Viết | Viết danh sách câu, mỗi câu gắn ID điều | Qwen3-8B | `write` |
| 5. Kiểm | Chấm `ISSUP` từng câu với đúng điều được gắn, bỏ câu không đạt | Qwen | `verify` |
| 6. Tìm lại | Không còn điều nào hoặc có câu bị bỏ: Qwen3-8B viết lại truy vấn, chạy lại 2-5 đúng một lần | Qwen3-8B, code | các bước 2-5 với `attempt: 2` |
| 7. Quyết định | Chọn lượt tốt hơn, trả `answered`, `partial` hoặc `refused` | Code | `result` |

Bước 1 nằm trong danh sách được cắt nếu trễ ([thiet-ke.md](thiet-ke.md#7-nhóm-hạn-nộp-và-lịch)); khi đó chỉ tìm bằng câu gốc.

Nguyên văn điều luật luôn lấy từ database theo ID.

## 3. Phần nào lấy từ bài nào

| Chỗ trong ULex | Bài | Lấy gì | Phân tích |
| --- | --- | --- | --- |
| Toàn bộ khung, Baseline, tái lập | InstructRAG (ICLR 2025), paper gốc | Khử nhiễu tài liệu tường minh; ULex thay lý do tự do bằng nhãn Có/Không. InstructRAG-ICL là Baseline; checkpoint FT để tái lập trên PopQA, TriviaQA | [instructrag.md](../paper/phan-tich/instructrag.md) |
| Bước 3, 5, định nghĩa nhãn | Self-RAG (ICLR 2024) | Định nghĩa `ISREL`, `ISSUP`; chấm theo từng câu; loại câu có `ISSUP` xấu. Bỏ `Retrieve`, `ISUSE` | [self-rag.md](../paper/phan-tich/self-rag.md) |
| Bộ chấm tách khỏi bộ viết, bước 6 | SIM-RAG (SIGIR 2025) | Mô hình chấm nhỏ riêng; thiếu căn cứ thì tìm thêm; tìm quá nhiều lượt thì hại, nên ULex giới hạn 2 lượt | [sim-rag.md](../paper/phan-tich/sim-rag.md) |
| Bước 4, 5, 7 | Trust-Align (ICLR 2025) | Câu trả lời gắn trích dẫn; kiểm câu với đúng điều được trích; chỉ dùng prompt không dạy được từ chối, nên để code quyết định | [trust-align.md](../paper/phan-tich/trust-align.md) |
| Tách điều, bước 2, 7, câu bẫy | SearchFireSafety (ACL 2026) | Tách theo cấu trúc luật; dense bge-m3 tốt nhất, BM25 kém; mô hình tự quyết dễ bịa; giấu điều cần thiết để tạo câu bẫy | [search-fire-safety.md](../paper/phan-tich/search-fire-safety.md) |
| Dữ liệu train `ISSUP` | ViLegalNLI (arXiv 2026) | Cặp premise-hypothesis luật tiếng Việt | [vilegalnli.md](../paper/phan-tich/vilegalnli.md) |
| Nạp tài liệu, bước 2 | bge-m3 (Findings ACL 2024) | Vector dense lấy ở `[CLS]`, cosine, văn bản tới 8.192 token. Không dùng sparse, multi-vector | [bge-m3.md](../paper/phan-tich/bge-m3.md) |
| Train bộ chấm | QLoRA (NeurIPS 2023) | NF4, double quantization, LoRA trên mọi lớp linear, r=64, α=16, lr 2e-4 | [qlora.md](../paper/phan-tich/qlora.md) |
| Mô hình chấm và mô hình viết | Qwen3 Technical Report | Bản 1.7B chấm vì tiếng Việt hơn 0.6B; bản 8B viết; tắt thinking bằng `enable_thinking=false` | [qwen3.md](../paper/phan-tich/qwen3.md) |

## 4. Phần nhóm tự thiết kế

- Bước 1: tách câu hỏi bằng Qwen3-8B, luôn tìm kèm câu gốc.
- Lượt tìm thứ hai dùng câu do Qwen3-8B viết lại.
- Trạng thái `partial`, `better(first, second)` và `decide()` viết bằng code.
- Kiểm bằng code mọi con số trong câu trả lời có trong điều được trích.
- Nguyên văn điều luật lấy từ database, không để mô hình chép lại.
- Ablation hai biến `JUDGE` × `RETRY`: B so với A đo M3, C so với B đo M1, B2 so với B đo M2 ([tieu-chi-danh-gia.md](../topic/tieu-chi-danh-gia.md#36-ma-trận-ablation)).

## 5. Đánh giá

| Phần | Nội dung | Ý lấy từ |
| --- | --- | --- |
| Dữ liệu | 200 câu ALQAC 2025: 120 một điều, 30 nhiều điều, 50 câu bẫy | Câu bẫy: Trust-Align, SearchFireSafety |
| Chỉ số | Trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm | Trust-Align (F1 từ chối), SearchFireSafety (Correct / Wrong / Abstain, Recall@K) |
| Bộ chấm | Ma trận nhầm lẫn riêng cho `ISREL`, `ISSUP` | Self-RAG, SIM-RAG |
| So với paper gốc | Full so với InstructRAG-FT trên tập con PopQA, kèm bộ nhớ GPU và tỷ lệ từ chối | InstructRAG |
| Thống kê | 3 seed QLoRA, McNemar, paired bootstrap | Hướng dẫn đồ án |

## 6. Vấn đề đang treo

Cần chốt trước ngày 5/1, vì lịch train là 5-7/1.

- **Thiếu mẫu dạy `ISSUP`.** ViLegalNLI có đúng dạng "điều luật + câu khẳng định", nhưng tác giả chưa công bố dữ liệu và không ghi giấy phép.
- **Nguồn `ISREL` có thể vướng quy tắc.** Thẻ dữ liệu của VLSP 2025 NLI ghi bộ này do Gemini sinh. CLAUDE.md cấm dùng câu trả lời của Gemini để train Qwen.
- Repo của SIM-RAG và Trust-Align không có giấy phép: chỉ trích ý tưởng, không dùng code.
