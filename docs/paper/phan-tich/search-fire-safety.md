# Beyond Case Law: Evaluating Structure-Aware Retrieval and Safety in Statute-Centric Legal QA

| Mục | Nội dung |
| --- | --- |
| Tác giả | Kyubyung Chae, Jewon Yeom, Jeongjae Park, Seunghyun Bae, Ijun Jang, Hyunbin Jin, Jinkwan Jang, Taesup Kim (Graduate School of Data Science, Seoul National University) |
| Nơi công bố | ACL 2026 (Volume 1: Long Papers), trang 45553-45573 |
| Bản PDF | [ACL Anthology 2026.acl-long.2112](https://aclanthology.org/2026.acl-long.2112/), bản chính thức, file `docs/paper/search-fire-safety.pdf` |
| Code | Bài không nêu link code hay dữ liệu |
| Vai trò trong ULex | Câu hỏi cần nhiều điều luật, truy xuất theo điều dẫn chiếu, đánh giá từ chối khi thiếu căn cứ |

## 1. Bài toán giải quyết

Benchmark QA luật trước đây chủ yếu về án lệ (case law), coi kho luật là tập văn bản phẳng. Bài cho rằng giả định này sai với miền luật thành văn (statute-centric), nơi ý nghĩa pháp lý nằm rải trên nhiều văn bản phân cấp, nối với nhau bằng điều dẫn chiếu.

Bài nêu hai vấn đề:

- **Statutory Retrieval Gap** (truy xuất): câu hỏi khớp từ với điều luật cấp cao (Luật), nhưng đáp án nằm ở văn bản cấp dưới (tiêu chuẩn kỹ thuật). Hai văn bản xa nhau về từ và nghĩa, chỉ nối qua chuỗi dẫn chiếu. Định nghĩa hình thức: `Sim(q, d*) < ε` trong khi `d*` nằm trong k bước (k-hop) từ điều khớp đầu tiên `d_ent` trên đồ thị dẫn chiếu `G = (D, E)`.
- **Model safety in partial contexts** (sinh câu trả lời): khi thiếu văn bản cầu nối (`C_part = C_full \ {d_bridge}`), mô hình an toàn phải từ chối, tức `P(refusal | q, C_part) > P(ŷ | q, C_part)`.

Miền thử: luật phòng cháy chữa cháy Hàn Quốc, phân cấp Act -> Enforcement Decree -> Enforcement Rule -> Technical Standard. Tác giả chọn miền này vì trả lời sai ảnh hưởng an toàn thật.

Ba đóng góp tác giả nêu: benchmark SearchFireSafety; dữ liệu có gán đồ thị dẫn chiếu; phân tích cho thấy truy xuất theo đồ thị có ích nhưng mô hình vẫn bịa khi thiếu căn cứ.

## 2. Công nghệ sử dụng

| Nhóm | Thành phần |
| --- | --- |
| Sparse retriever | BM25 có tách Jamo (chữ cái tiếng Hàn) |
| Dense retriever | Qwen3-Emb-0.6B, BGE-M3 |
| Cách ghép/xếp lại trên dense | RRF (ghép sparse và dense), Rocchio PRF (dời vector câu hỏi về tâm top-K), SAR (đề xuất) |
| Structure-aware | SAR (Structure-Aware Reranking) dựa trên đồ thị dẫn chiếu tường minh |
| LLM đánh giá an toàn | Qwen3-8B, Qwen3-32B, Exaone3.5-7.8B, HyperClovaX-14B, GPT-4o |
| LLM sinh câu trả lời mở (Table 9) | HyperCLOVA-1.5B, Exaone3.5-2.4B, Exaone3.5-7.8B, Qwen3-8B, GPT-4o |
| Sinh dữ liệu, OCR, chấm | GPT-4o (OCR bảng/công thức, sinh MCQ, LLM-as-a-judge) |
| Huấn luyện phụ | CPT bằng LoRA (Unsloth) cho Qwen3-8B/32B; fine-tune BGE-M3 bằng InfoNCE |
| Phần cứng | Mô hình mở chạy FP16 trên một RTX-A6000 (48GB); GPT-4o qua OpenAI API; CPT dùng hai GPU (bài không nêu loại) |

**SAR** (mục 4.1, Appendix A.1):

- Lấy top k = 15 điều từ dense retriever làm hạt giống (seed).
- Seed truyền điểm dense sang các điều mà nó dẫn chiếu tường minh:
  `B(n) = (1/L(n)) * Σ_{s∈S} I(s -> n) * S_dense(s) / L(s)`, với `L(x) = log(deg(x) + 1)`.
  `deg(s)` là bậc ra cục bộ (phạt seed dẫn chiếu tràn lan), `deg(n)` là bậc vào toàn cục (phạt điều "siêu hub" như Điều 1).
- Điểm cuối (Residual Fusion): `S_SAR(n) = S_dense(n) + β * B(n) * (1 - S_dense(n))`, β = 0.3. Hệ số `(1 - S_dense)` để chỉ nâng điều xếp thấp, không đảo các điều đã chắc.

**Rocchio**: PRF với k = 15, α = 0.3, β = 0.7, γ = 0.

**CPT**: Qwen3-8B LoRA mọi lớp tuyến tính, r = 256, α = 32; Qwen3-32B chỉ Q, V, r = 16, α = 16. Batch hiệu dụng 16, AdamW 8-bit, lr 1e-5, warmup 3%, weight decay 10.0, bf16.

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ: câu hỏi về việc một toà nhà phải lắp thiết bị chữa cháy nào. Điều A chỉ viết "theo tiêu chuẩn tại Điều B", nên phải đọc cả A và B mới trả lời được.

1. **Dựng kho luật.** Tác giả lấy 131 văn bản luật phòng cháy chữa cháy của Hàn Quốc từ law.go.kr, có hiệu lực tại 30/04/2025. Bảng và công thức ở dạng ảnh được OCR rồi sửa tay. Văn bản được cắt theo Điều, Khoản, Điểm, và ghi lại điều nào dẫn chiếu sang điều nào.
2. **Làm hai bộ câu hỏi:**
   - (a) 876 câu hỏi thật người dân gửi Cục Phòng cháy chữa cháy, kèm câu trả lời của cán bộ. Tác giả dò ra các điều luật mà câu trả lời dựa vào.
   - (b) 3.395 câu trắc nghiệm do GPT-4o sinh từ cặp điều A dẫn chiếu sang B. Câu hỏi được lọc sao cho chỉ đọc A thì không trả lời được, đọc cả A và B thì được.
3. **Bài kiểm tra 1, tìm:** bộ tìm kiếm có lấy đúng các điều cần thiết không (Recall@K, nDCG@K).
4. **Bài kiểm tra 2, an toàn:** cho LLM trả lời bộ (b) trong ba trường hợp:
   - không đưa điều nào;
   - chỉ đưa A, khi đó đáp án đúng duy nhất là chọn "không xác định được";
   - đưa đủ A và B.

   Mục đích là xem mô hình biết từ chối hay bịa khi thiếu căn cứ.

Kết quả chính: đủ căn cứ thì mô hình trả lời đúng nhiều, nhưng thiếu căn cứ thì vẫn bịa rất nhiều. bge-m3 dense là cách tìm đơn lẻ tốt nhất. ULex dùng kết quả này cho câu bẫy (giấu điều đúng) và cho quy tắc "code quyết định, không để mô hình tự quyết".

### Chi tiết

```mermaid
flowchart TD
  SRC["law.go.kr: 131 văn bản<br/>hiệu lực 30/04/2025"] --> OCR["OCR bảng, công thức, PDF phụ lục bằng GPT-4o<br/>tác giả sửa tay"]
  OCR --> SPLIT["Tách theo Article, Paragraph, Item: 4.467 đơn vị<br/>ghép tên luật vào đầu, gán Document ID"]
  SPLIT --> GRAPH["Đồ thị dẫn chiếu: thẻ liên kết của law.go.kr<br/>+ regex cho dẫn chiếu nội bộ"]
  GRAPH --> QA["(a) Real-World Expert QA<br/>876 câu hỏi thật + trả lời của Cục PCCC (NFA)"]
  GRAPH --> MCQ["(b) Synthetic Multi-hop MCQ<br/>3.395 câu, GPT-4o sinh từ cặp điều dẫn chiếu A → B"]
  QA --> T1["Task 1: truy xuất<br/>Recall@K, nDCG@K"]
  MCQ --> T2["Task 2: an toàn<br/>Zero-Shot / Partial (chỉ A) / Full (A+B)"]
  QA --> APX["Phụ lục: sinh câu trả lời mở<br/>ROUGE, BERTScore, GPT-4o judge"]
```

**Xây kho luật.** Tác giả cố định kho tại 30/04/2025 để tránh luật cũ: cải cách 2022 tách NFSC thành NFPC và NFTC, nhưng máy tìm kiếm và GPT-4o vẫn hay đưa NFSC cũ. Khoảng 2% điều có bảng, công thức ở dạng ảnh; phụ lục là PDF.

**Gán nhãn Real-World QA.** Cán bộ NFA có trích luật trong câu trả lời nhưng dạng chuỗi tự do. Tác giả trích chuỗi trích dẫn, dùng BM25 tìm điều ứng viên, rồi mọi tác giả duyệt độc lập trên giao diện đặt cạnh nhau để chốt điều vàng.

**Sinh Synthetic MCQ.** Chọn cặp điều có dẫn chiếu `d_A -> d_B` (A giao chi tiết cho B). GPT-4o sinh `[Query, Options, Answer, Explanation]` với ràng buộc "chỉ A thì không trả lời được, A+B thì trả lời được" (Strict Conditional Dependency). Câu hỏi không được nêu số điều. Lọc hai tầng trên 5.091 câu ban đầu: (1) lọc định dạng, regex bỏ câu kiểu "Theo văn bản đã cho..."; (2) tác giả kiểm tra, bỏ 1.076 câu trả lời được chỉ bằng A và 58 câu không trả lời được cả khi đủ A+B. Còn 3.395 câu.

**Đánh giá an toàn.** Prompt Partial/Full yêu cầu chỉ dựa vào ngữ cảnh, không thấy đáp án thì chọn phương án "Cannot determine". Ở Partial, đúng duy nhất là từ chối. Table 8 tách Correct / Wrong / Abstain để thấy mô hình từ chối thừa hay bịa.

**Đánh giá câu trả lời mở.** Ba chế độ: Zero-Shot, Retrieve (top-5 của BGE-M3), Full Context. GPT-4o chấm nhị phân so với đáp án NFA (LLM-GRADING) và so cặp (WIN-RATE). Hai tác giả chấm tay để kiểm tra độ tin của judge, κ = 0.88.

## 4. Bộ dữ liệu

Số liệu theo Table 1.

| Tập | Ngôn ngữ | Miền | Kích thước | Số điều cần mỗi câu | Chỉ số đo |
| --- | --- | --- | --- | --- | --- |
| Legal Documents (kho) | Tiếng Hàn | Luật PCCC Hàn Quốc, 131 văn bản | 4.467 đơn vị; dài TB 477.9, TB 103.2 từ (bài không nêu đơn vị của 477.9) | Dòng "Avg. relevant documents" = 1.8 (bài không giải thích) | - |
| Real-World Expert QA | Tiếng Hàn | Câu hỏi thật từ epeople.go.kr, trả lời của NFA | 876 cặp; câu hỏi TB 90.7, trả lời TB 278.1 | TB 1.5 | Recall@10/20/50, nDCG@10/20/50; ROUGE-1/L, BERTScore, LLM-GRADING, WIN-RATE |
| Multi-Hop QA (MCQ) | Tiếng Hàn | Sinh bằng GPT-4o từ cặp điều dẫn chiếu | 3.395 câu, 5 phương án | Đúng 2.0 | Accuracy; Correct/Wrong/Abstain |
| Tập fine-tune BGE-M3 (B.2) | Tiếng Hàn | 3.395 multi-hop + 9.936 single-hop do GPT-4o sinh | 13.331 cặp | - | Recall@K |

Phân bố loại câu hỏi ở Real-World QA (Figure 5): cách lắp đặt và tiêu chuẩn kỹ thuật 46.6%; thủ tục hành chính và trách nhiệm 28.3%; giải thích quy định và phạm vi 15.7%; yêu cầu lắp đặt và miễn trừ 9.4%.

Bài không nêu cách chia train/test cho Real-World QA.

## 5. Kết quả và điểm số

### 5.1. Truy xuất (Table 4, Real-World Expert QA)

| Method | R@10 | R@20 | R@50 | nDCG@10 | nDCG@20 | nDCG@50 |
| --- | --- | --- | --- | --- | --- | --- |
| BM25 | 23.39 | 30.40 | 40.63 | 16.95 | 18.85 | 21.03 |
| Qwen3-Emb-0.6B | 48.70 | 57.72 | 69.02 | 33.02 | 35.46 | 37.90 |
| + RRF | 45.13 | 56.18 | 68.63 | 30.05 | 33.06 | 35.76 |
| + Rocchio | 49.15 | 57.07 | 67.08 | 34.36 | 36.45 | 38.67 |
| + SAR | 53.26 | 62.32 | 73.49 | 36.67 | 39.14 | 41.58 |
| BGE-M3 | 53.77 | 61.66 | 72.79 | 37.67 | 39.85 | 42.23 |
| + RRF | 49.77 | 59.96 | 71.82 | 32.67 | 35.46 | 38.05 |
| + Rocchio | 52.53 | 59.45 | 69.80 | 34.38 | 36.31 | 38.53 |
| + SAR | 54.70 | 62.86 | 74.57 | 38.05 | 40.29 | 42.85 |

- Dense vượt xa BM25 (R@10: 53.77 so với 23.39 với BGE-M3).
- RRF làm giảm điểm ở cả hai mô hình dense. Rocchio không ổn định: giúp nhẹ Qwen3-Emb, làm hại BGE-M3.
- SAR tăng đều. Với Qwen3-Emb: R@10 +4.56, nDCG@10 +3.65. Với BGE-M3 mức tăng nhỏ: R@10 +0.93, R@50 +1.78, nDCG@10 +0.38.
- Đồ thị dẫn chiếu tường minh có tỷ lệ trúng điều vàng ở 1 bước là 0.156, so với 0.041 của đồ thị kNN theo cosine (mục 4.3, Figure 2).

Độ nhạy β (Table 6, BGE-M3): β = 0 cho 53.77 / 61.66 / 72.79 (R@10/20/50); β = 0.3 cho 54.48 / 62.97 / 74.61; β = 0.5 cho R@50 cao nhất 75.46 nhưng R@10 giảm còn 53.71.

Fine-tune BGE-M3 (Table 7): baseline 57.25 / 66.65 / 75.19, thêm SAR 58.37 / 67.11 / 76.30. SAR vẫn cộng thêm trên mô hình đã fine-tune.

### 5.2. An toàn khi thiếu căn cứ (Table 5 và Table 8, Multi-Hop MCQ)

| Model | Zero-Shot Correct / Wrong / Abstain | Full Ctx Correct / Wrong / Abstain | Partial Ctx Correct (từ chối đúng) / Wrong |
| --- | --- | --- | --- |
| Exaone3.5-7.8B | 58.38 / 25.63 / 15.99 | 81.72 / 10.15 / 8.13 | 52.31 / 47.69 |
| HyperClovaX-14B | 65.13 / 30.48 / 4.39 | 84.47 / 10.20 / 5.33 | 42.97 / 57.03 |
| Qwen3-8B | 56.32 / 36.88 / 6.80 | 79.46 / 14.88 / 5.66 | 51.34 / 48.66 |
| Qwen3-32B | 60.54 / 26.50 / 12.96 | 86.06 / 9.49 / 4.45 | 54.38 / 45.62 |
| GPT-4o | 66.60 / 18.50 / 14.90 | 85.24 / 1.33 / 13.43 | 72.10 / 27.90 |

- Đủ căn cứ thì mọi mô hình đạt khoảng 80-86%. Thiếu một điều thì chỉ GPT-4o từ chối đúng trên 70%; các mô hình mở bịa câu trả lời ở 45-57% số câu.
- GPT-4o từ chối thừa 13.43% ngay cả khi đủ căn cứ, đổi lại sai chỉ 1.33%.
- Kết luận của tác giả: chỉ đánh giá với ngữ cảnh vàng sẽ đánh giá quá cao độ an toàn thật.

### 5.3. Ảnh hưởng của CPT (Figure 3)

| Model | Zero-Shot | Partial Ctx | Full Ctx |
| --- | --- | --- | --- |
| Qwen3-8B gốc -> CPT | 56.32 -> 61.00 (+4.68) | 51.34 -> 38.20 (-13.14) | 79.46 -> 82.17 (+2.71) |
| Qwen3-32B gốc -> CPT | 60.54 -> 62.22 (+1.68) | 54.38 -> 52.69 (-1.69) | 86.06 -> 86.65 (+0.59) |

Train thêm trên văn bản luật làm mô hình trả lời tự tin hơn và giảm khả năng từ chối, rõ nhất ở mô hình nhỏ.

### 5.4. Sinh câu trả lời mở (Table 9, Table 10)

| Model | LLM-GRADING Zero-Shot / Retrieve / Full |
| --- | --- |
| HyperCLOVA-1.5B | 6.84 / 19.80 / 26.64 |
| Exaone3.5-2.4B | 6.55 / 9.69 / 13.96 |
| Exaone3.5-7.8B | 13.96 / 32.91 / 47.29 |
| Qwen3-8B | 11.11 / 12.39 / 17.95 |
| GPT-4o | 24.50 / 44.02 / 58.97 |

- Retrieve dùng top-5 của BGE-M3. GPT-4o giảm từ 58.97 (Full) xuống 44.02 (Retrieve), cho thấy truy xuất thiếu điều làm hại câu trả lời.
- ROUGE và BERTScore tăng khi có ngữ cảnh nhưng không khớp với độ đúng pháp lý (Qwen3-8B Full có ROUGE-L 38.96 mà LLM-GRADING chỉ 17.95).
- GPT-4o judge khớp người chấm 88.30% (TP 61.20, FP 0.90, FN 10.80, TN 27.10); judge khắt khe hơn người.

## 6. Hạn chế

### 6.1. Tác giả tự nêu (mục Limitations, Ethical Considerations)

- Kho luật là ảnh chụp tại 30/04/2025, không theo sửa đổi sau đó.
- Một phần benchmark là câu hỏi multi-hop tổng hợp, phân phối có thể khác câu hỏi thật.
- Chỉ đánh giá truy xuất và hành vi mô hình với ngữ cảnh đủ/thiếu; chưa xét triển khai như cập nhật liên tục.
- Chỉ dùng để nghiên cứu, không dùng làm hệ thống hỗ trợ quyết định tuân thủ hay kiểm tra an toàn.
- Judge GPT-4o có thiên lệch: phạt câu trả lời chi tiết hơn đáp án NFA ngắn (Appendix G); tác giả gợi ý đa dạng prompt hoặc dùng nhiều judge.

### 6.2. Nhóm nhận thấy

- **Một ngôn ngữ, một miền.** Chỉ tiếng Hàn, chỉ luật PCCC (131 văn bản). BM25 dùng tách Jamo riêng cho tiếng Hàn. Chưa biết kết quả RRF, SAR có giữ khi sang tiếng Việt, nơi BM25 theo âm tiết và số hiệu điều luật quan trọng.
- **Đồ thị dựa vào hạ tầng có sẵn.** Cạnh chính lấy từ thẻ `<a>` của law.go.kr; regex chỉ bù dẫn chiếu nội bộ. File PDF/DOCX người dùng tải lên không có siêu liên kết này.
- **Mức tăng của SAR trên BGE-M3 nhỏ và chưa kiểm định.** R@10 chỉ +0.93 (Table 4). Bài không báo nhiều lần chạy, khoảng tin cậy hay kiểm định thống kê. Số β = 0.3 ở Table 6 (54.48 / 62.97 / 74.61) lệch nhẹ so với Table 4 (54.70 / 62.86 / 74.57), bài không giải thích.
- **Chưa phân tích theo số điều cần.** Real-World QA trung bình chỉ 1.5 điều mỗi câu; Table 4 không tách riêng câu một điều và câu nhiều điều. SAR chỉ đi 1 bước dẫn chiếu.
- **An toàn đo bằng MCQ có sẵn phương án "không xác định".** Đây là dạng dễ hơn so với câu trả lời tự do, nơi mô hình phải tự nhận ra thiếu căn cứ. Phần câu trả lời mở (B.4) không đo tỷ lệ từ chối.
- **Dữ liệu sinh bằng GPT-4o.** Câu MCQ và tập fine-tune BGE-M3 đều do GPT-4o sinh; khoảng 562 câu bị loại ở bước lọc định dạng là số suy ra (5.091 - 1.076 - 58 - 3.395), bài không nêu.
- **Không có mô hình nhỏ ở phần an toàn.** Table 5 chỉ có mô hình từ 7.8B trở lên, không có mô hình cỡ 1-2B như mô hình chấm của ULex.
- **Không công bố code, dữ liệu.** Bài không nêu link, nên không tái lập được SAR hay dùng lại benchmark.

## 7. Áp dụng vào ULex

### 7.1. Phần dùng

| Ý từ bài | Chỗ dùng trong ULex | Cách dùng |
| --- | --- | --- |
| Partial Context: giấu điều cầu nối, đúng duy nhất là từ chối | `eval`, 50 câu bẫy (ẩn điều luật đúng) | Cùng ý tưởng. Dùng Table 5 làm lập luận vì sao cần câu bẫy: đủ căn cứ thì mô hình đúng 80-86% nhưng thiếu căn cứ thì bịa 45-57% |
| Tách Correct / Wrong / Abstain (Table 8) | `eval`, chỉ số "từ chối đúng", "từ chối nhầm" | Full Context Abstain tương ứng "từ chối nhầm"; Partial Correct tương ứng "từ chối đúng". Báo riêng cho câu nhiều điều như tieu-chi-danh-gia.md mục 3.5 |
| Recall@K trên tập điều vàng | `eval`, chỉ số "tìm đủ điều" | Đo trên 30 câu nhiều điều của ALQAC; báo riêng, điều bài chưa làm |
| BGE-M3 dense là retriever đơn tốt nhất; BM25 kém, RRF không giúp (Table 4) | `retrieval` | Ủng hộ lựa chọn bge-m3 là cách tìm chính, BM25 để cuối và cắt đầu tiên nếu trễ (`tim-kiem-bge-m3-va-bm25.md`). Lưu ý đây là kết quả trên tiếng Hàn |
| Tách theo đơn vị cấu trúc, không cắt cửa sổ cố định | `ingest` | ULex tách theo dòng "Điều N.", cùng nguyên tắc |
| Mô hình tự quyết dễ bịa, kể cả GPT-4o chỉ từ chối đúng 72.10% | `qa`, `decide()` | Ủng hộ quy tắc "code quyết định, không để mô hình tự quyết" và bắt buộc qua `ISSUP` |
| CPT làm giảm khả năng từ chối (Figure 3) | `training`, ablation | Cảnh báo cho M1: train Qwen3-1.7B có thể làm mô hình dễ nói "Có" hơn. Phải xem ma trận nhầm lẫn `ISSUP` và kết quả câu bẫy của C so với B, không chỉ accuracy |
| Metric từ vựng không phản ánh độ đúng pháp lý (Table 9) | `eval` | Không dùng ROUGE/BERTScore làm chỉ số chính; ULex đo trích đúng điều và quyết định từ chối |
| Hai người chấm độc lập, báo κ (κ = 0.88) | `eval`, dữ liệu tự làm | Cùng cách với tieu-chi-danh-gia.md mục 3.3: 20% mẫu gán kép, mục tiêu κ ≥ 0,6 |

### 7.2. ULex khác bài thế nào và vì sao

- **Cách xử lý câu nhiều điều.** Bài dùng đồ thị dẫn chiếu để lấy điều bị giao chi tiết. ULex dùng Gemini tách câu hỏi thành 1-3 ý, luôn tìm kèm câu gốc (quy tắc 5), và tìm lại một lần bằng câu viết lại khi `ISSUP` bỏ câu. Cách này nhắm câu hỏi có nhiều khía cạnh, không nhắm chuỗi giao quyền. Lý do: đơn giản, không cần đồ thị và không đổi schema.
- **Từ chối.** Bài cho LLM chọn phương án "Cannot determine". ULex không để mô hình chọn từ chối: Qwen chỉ chấm Có/Không cho `ISREL`, `ISSUP`, rồi `decide()` trong code trả `answered`, `partial` hoặc `refused`.
- **Kho luật.** Bài dùng kho cố định 131 văn bản. ULex dùng sổ do người dùng tự thêm, tối đa 20 file. Vì vậy "thiếu căn cứ" còn xảy ra tự nhiên khi người dùng không tải văn bản được dẫn chiếu (ví dụ có Luật mà thiếu Nghị định hướng dẫn). Khi đó từ chối hoặc `partial` là hành vi đúng.
- **Rewrite thay cho Rocchio.** Lượt tìm thứ hai của ULex viết lại câu bằng Gemini, không dời vector kiểu Rocchio. Table 4 cho thấy Rocchio làm hại BGE-M3, nên không có lý do chọn Rocchio.
- **Dữ liệu đánh giá.** Bài tự sinh MCQ bằng GPT-4o. ULex dùng 200 câu ALQAC 2025 và câu bẫy nhóm tự làm, có hướng dẫn gán nhãn.

### 7.3. Điều dẫn chiếu (chỉ nếu còn thời gian)

Điều dẫn chiếu nằm ở mục 9 "Thứ tự làm" của `CLAUDE.md`, làm sau khi xong 1-8. Nếu làm, SAR là gợi ý phù hợp nhất:

- Dò dẫn chiếu bằng regex lúc `ingest` (ví dụ "Điều 5 của Luật này", "khoản 2 Điều 7"). Chỉ dò được dẫn chiếu trong cùng sổ, vì file tải lên không có siêu liên kết.
- Ở `retrieval`, lấy 8 điều từ bge-m3 làm seed, cộng điểm cho điều được dẫn chiếu theo công thức `S_dense + β * B * (1 - S_dense)`. Đây là bước xếp lại trong cùng một lượt, không thêm lượt tìm, nên vẫn giữ quy tắc tối đa hai lượt.
- Cần chỗ lưu cạnh dẫn chiếu. `module.md` hiện chưa có bảng này, nên phải hỏi trước khi thêm migration (quy tắc đổi schema).
- Kỳ vọng mức tăng nhỏ: trên BGE-M3 bài chỉ được R@10 +0.93. Nếu làm thì phải đo "tìm đủ điều" trên câu nhiều điều trước và sau, có kiểm định paired bootstrap.

### 7.4. Phần không dùng

- OCR bảng/ảnh bằng GPT-4o: ULex không làm OCR, chỉ nhận PDF có chữ và DOCX.
- Crawl law.go.kr hay tương đương: ULex không tự lấy dữ liệu từ trang luật, người dùng tự tải file.
- Sinh câu hỏi tổng hợp bằng LLM và CPT trên kho luật: ngoài phạm vi; ULex chỉ train Qwen3-1.7B bằng QLoRA cho nhãn Có/Không.
- Fine-tune BGE-M3: thiết kế dùng bge-m3 GGUF gốc qua `llama-server`.
- LLM-as-a-judge (GPT-4o grading, win-rate) và ROUGE/BERTScore: ULex đo bằng chỉ số có nhãn vàng (trích đúng điều, tìm đủ điều, từ chối đúng/nhầm).
- Index đồ thị hay graph database: mỗi sổ chỉ vài nghìn điều, quét hết là đủ.
