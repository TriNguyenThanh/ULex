# Knowing You Don't Know: Learning When to Continue Search in Multi-round RAG through Self-Practicing (SIM-RAG)

| Mục | Nội dung |
| --- | --- |
| Tác giả | Diji Yang, Linda Zeng (đóng góp ngang nhau), Jinmeng Rao, Yi Zhang (UC Santa Cruz, The Harker School, Mineral.ai) |
| Nơi công bố | SIGIR 2025 (Padua, Italy), DOI 10.1145/3726302.3730018 |
| Bản PDF | `docs/paper/sim-rag.pdf`, arXiv 2505.02811v2, 30/06/2025. Bài báo theo giấy phép CC BY 4.0 |
| Code | https://github.com/ucscirkm/SIM-RAG (bài ghi "All code and data are available"; giấy phép code bài không nêu) |
| Vai trò trong ULex | Ý tưởng mô hình chấm riêng (Critic) nhỏ, tách khỏi mô hình viết, quyết định tìm tiếp hay dừng |

## 1. Bài toán giải quyết

RAG nhiều lượt (multi-round RAG) phải biết khi nào thông tin đã đủ. Bài gọi đây là "knowing you don't know" (Mục 1).

Hai lỗi điển hình khi để LLM tự quyết số lượt tìm (Figure 1):

- Over-Confidence: dừng quá sớm, trả lời sai vì thiếu căn cứ.
- Over-Retrieval: tìm quá nhiều, ngữ cảnh dài và nhiễu làm LLM trả lời sai.

Các hướng cũ có hai nhược điểm (Mục 1, 2.2):

- Cần nhiều dữ liệu giám sát từng bước do người gán (IM-RAG cần tài liệu hỗ trợ có nhãn).
- Hoặc cho kết quả kém (Self-RAG phải fine-tune toàn bộ LLM, tốn dữ liệu và tính toán).
- LLM tự phê bình (self-critique) không đáng tin (Mục 2.3, trích [10, 33, 34]).

Mục tiêu: thêm một Critic nhỏ, học từ dữ liệu tự sinh, không sửa LLM hay search engine.

## 2. Công nghệ sử dụng

| Thành phần | Lựa chọn trong bài |
| --- | --- |
| Reasoner (sinh câu trả lời, lý do, câu truy vấn) | Llama3-8B và GPT-4. Cùng một LLM vừa trả lời vừa sinh truy vấn (Mục 3.1) |
| Critic | Flan-T5-2.85B (SIM-RAG_full) và Flan-T5-783M (SIM-RAG_lite) (Mục 4.2) |
| Retriever | BM25 trên Elasticsearch, cho mọi thí nghiệm (Mục 4.2) |
| Kho tìm kiếm | Wikimedia dump do mỗi tập dữ liệu cung cấp (Mục 4.1) |
| Sinh dữ liệu train | Self-Practicing (Algorithm 1): cho hệ thống tự chạy nhiều lượt, gán nhãn theo đáp án đúng |
| Huấn luyện Critic | Instruction fine-tuning, coi phân loại nhị phân là sinh token có điều kiện, tối đa log-likelihood nhãn (Equation 1). Bài không nêu full fine-tune hay PEFT, không nêu siêu tham số |
| Suy luận | Verbal / in-context RL: Critic trả Accept/Reject bằng chữ, không cập nhật trọng số (Mục 3.4) |
| Phần cứng | Tái lập được với hai GPU NVIDIA 3090 hoặc tương đương (Mục 4.2) |

Prompt, ví dụ in-context và số tài liệu tìm mỗi lượt được coi là siêu tham số, chỉ ghi trong code (Mục 4.2).

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ: câu hỏi hai bước "Đạo diễn phim Titanic sinh năm nào?". Phải biết đạo diễn là ai trước, rồi mới tìm năm sinh.

**Khi chạy**, hệ thống lặp:

1. **Trả lời thử.** Mô hình lớn (Reasoner) trả lời bằng thông tin đang có, kèm lý do. Lượt đầu chưa có tài liệu nào.
2. **Hỏi người chấm.** Một mô hình nhỏ riêng (Critic, Flan-T5) xem câu hỏi, tài liệu, câu trả lời thử và lý do, rồi trả lời: đủ thông tin chưa?
   - Đủ (Accept): trả câu trả lời cho người dùng.
   - Chưa đủ (Reject): bỏ câu trả lời thử.
3. **Tìm thêm.** Reasoner viết truy vấn mới (ví dụ "đạo diễn phim Titanic"), BM25 tìm tài liệu, tài liệu được thêm vào ngữ cảnh. Quay lại bước 1, tối đa T lượt.

**Khi train Critic ("tự luyện")**, không cần người gán nhãn tài liệu:

1. Cho hệ thống tự chạy nhiều lượt trên câu hỏi đã có đáp án.
2. Mỗi lượt ghi lại câu trả lời thử: trùng đáp án thì nhãn Accept, sai thì Reject.
3. Dùng các mẫu đó train Critic. Dữ liệu có cả trường hợp thiếu thông tin (lượt sớm) lẫn thừa thông tin (lượt muộn).

ULex lấy ý "người chấm nhỏ riêng" và "thiếu căn cứ thì tìm thêm", nhưng chỉ tìm thêm đúng một lần, và để code quyết định thay cho Critic.

### 3.1. Suy luận (Figure 2, Mục 3.1)

1. Answer Generation. Vào: câu hỏi Q, ngữ cảnh C (rỗng ở lượt 0). Reasoner ra câu trả lời A' và lý do r.
2. Sufficiency Inspection. Vào: (Q, C, A', r). Critic ra Accept hoặc Reject.
   - Accept: trả A' cho người dùng.
   - Reject: bỏ lần thử này, sang bước 3.
3. Information Retrieval. Vào: Q, C. Reasoner sinh truy vấn q; Retriever trả tài liệu d; C = C ∪ {q, d}.
4. Quay lại bước 1. Dừng khi Critic Accept hoặc đạt số lượt tối đa T.

```mermaid
flowchart LR
  Q["Q, C<br/>C rỗng ở lượt 0"] --> ANS["Reasoner: trả lời"]
  ANS -->|"A', r"| CR{"Critic"}
  CR -->|Accept| OUT["A' (kết quả)"]
  CR -->|Reject| QG["Reasoner: sinh truy vấn q"]
  QG -->|q| BM["Retriever BM25"]
  BM -->|d| UPD["C = C ∪ {q, d}"]
  UPD -->|"lặp, tối đa T lượt"| ANS
```

Khi đạt T lượt mà Critic vẫn Reject, hệ thống trả gì: bài không nêu.

### 3.2. Self-Practicing sinh dữ liệu train Critic (Algorithm 1, Mục 3.2)

Vào: tập (Q, A) có sẵn, chỉ cần câu hỏi và đáp án cuối. Không cần tài liệu hỗ trợ gán tay.

Với mỗi cặp (Q, A), lặp t = 0..T-1:

1. Reasoner sinh (A', r) từ (Q, C).
2. Gán nhãn: A' = A thì Accept, ngược lại Reject. Ghi mẫu x = {Q, C, A', r} với nhãn y.
3. Dù nhãn nào cũng đi tiếp: Reasoner sinh q_t, Retriever trả d_t, C = C ∪ {q_t, d_t}.

```mermaid
flowchart TD
  QA["(Q, A) có sẵn"] --> GEN["Lượt t: Reasoner sinh (A', r) từ (Q, C)"]
  GEN --> CMP{"A' = A?"}
  CMP -->|Có| ACC["Mẫu {Q, C, A', r}, nhãn Accept"]
  CMP -->|Không| REJ["Mẫu {Q, C, A', r}, nhãn Reject"]
  ACC --> NEXT["Reasoner sinh q_t, Retriever trả d_t<br/>C = C ∪ {q_t, d_t}"]
  REJ --> NEXT
  NEXT -->|"t + 1, tới T - 1"| GEN
  NEXT -->|"hết T lượt"| DS["D gồm M = N x T mẫu<br/>có cả nhãn dương và âm"]
```

Điểm chính:

- Dữ liệu phản ánh đúng năng lực của Reasoner và Retriever đang dùng (system-specific).
- Có cả mẫu thiếu thông tin (lượt sớm) và mẫu thừa thông tin (lượt muộn, Figure 1).
- Khác distillation thường: mẫu âm cũng được giữ để train.
- Bài không nêu tiêu chí "A' = A" là khớp chính xác hay chuẩn hoá chuỗi.

### 3.3. Huấn luyện Critic (Mục 3.3)

Đầu vào x_i = chỉ dẫn chung + (Q, C, A', r). Đầu ra y_i là token nhãn Accept/Reject. Mục tiêu: θ* = argmax Σ log P(y_i | x_i; θ).

## 4. Bộ dữ liệu

| Tập | Loại tác vụ | Train / test | Retriever, số tài liệu mỗi lượt | Chỉ số |
| --- | --- | --- | --- | --- |
| TriviaQA | QA một bước (single-hop), câu hỏi sự kiện | Bài không nêu | BM25; số tài liệu bài không nêu (ghi trong code) | EM, F1 |
| HotpotQA | QA nhiều bước, tổng hợp nhiều tài liệu | Bài không nêu. Ablation số lượt dùng 500 câu của tập dev, theo benchmark RAGLAB [53] | BM25; bài không nêu | EM, F1 |
| 2WikiMultiHopQA | QA nhiều bước, phân biệt thực thể gần nhau | Bài không nêu | BM25; bài không nêu | EM, F1 |

Kho tìm kiếm: Wikimedia dump đi kèm mỗi tập. Dữ liệu train Critic có kích thước M = N x T, nhưng N và T cụ thể của từng tập bài không nêu.

## 5. Kết quả và điểm số

### 5.1. Kết quả chính (Table 1, EM / F1, %)

| Phương pháp | LLM / Retriever | TriviaQA | HotpotQA | 2Wiki |
| --- | --- | --- | --- | --- |
| NaiveGen | Llama3 | 55.7 / 63.1 | 20.0 / 28.4 | 26.4 / 33.9 |
| StandardRAG | Llama3 / E5 | 58.9 / 68.3 | 25.1 / 35.3 | 8.6 / 21.0 |
| SEAKR | Llama2 / BM25 | 42.6 / 48.6 | 27.9 / 39.7 | 30.2 / 36.0 |
| DRAGIN | Llama2 / BM25 | 54.4 / 62.3 | 23.7 / 34.2 | 22.4 / 30.0 |
| Self-RAG* | Llama3 / E5 | 38.2 / 53.4 | 17.1 / 29.6 | 12.1 / 25.1 |
| Auto-RAG* | Llama3 / E5 | 56.7 / 60.7 | 31.9 / 44.3 | 38.8 / 46.9 |
| NaiveGen | GPT-4 | 59.6 / 70.0 | 27.5 / 37.9 | 23.7 / 31.7 |
| StandardRAG | GPT-4 / BM25 | 60.3 / 65.9 | 35.7 / 45.5 | 28.7 / 33.8 |
| FLARE* | Llama3 / E5 | 55.8 / 63.2 | 19.7 / 28.0 | 25.8 / 33.9 |
| IR-CoT* | Llama3 / BM25 | 56.4 / 68.9 | 28.6 / 39.1 | 23.5 / 31.8 |
| SIM-RAG_lite | Llama3 / BM25 | 69.2 / 74.5 | 27.8 / 37.9 | 32.1 / 38.0 |
| SIM-RAG_lite | GPT-4 / BM25 | 77.3 / 82.8 | 37.0 / 49.7 | 44.5 / 53.3 |
| SIM-RAG_full | Llama3 / BM25 | 70.7 / 75.6 | 32.7 / 43.3 | 34.1 / 40.2 |
| SIM-RAG_full | GPT-4 / BM25 | **77.5 / 82.7** | **39.8 / 52.2** | **46.1 / 54.6** |

Dấu * là kết quả tái lập với mô hình mới hơn (từ FlashRAG [14]), không phải do tác giả chạy lại.

Nhận xét:

- SIM-RAG_full + GPT-4 cao nhất trên cả ba tập.
- Với Llama3, Auto-RAG vẫn hơn SIM-RAG trên 2Wiki (38.8 so với 34.1 EM).
- Trên TriviaQA, SIM-RAG_full + Llama3 hơn StandardRAG 70.7 so với 58.9 EM. Bản GPT-4 hơn StandardRAG 16.0 điểm tuyệt đối (26.1% tương đối) (Mục 4.4).
- Critic 783M vẫn hơn Self-RAG 7B trên HotpotQA: 27.8 so với 17.1 EM (Mục 4.4).

### 5.2. Ma trận nhầm lẫn của Critic, Reasoner GPT-4 (Figure 3, % trên tổng)

| Tập | Đúng, Critic Accept | Đúng, Critic Reject | Sai, Critic Accept | Sai, Critic Reject |
| --- | --- | --- | --- | --- |
| TriviaQA | 60.3 | 13.0 | 3.7 | 23.1 |
| HotpotQA | 13.6 | 16.7 | 5.9 | 63.9 |
| 2Wiki | 13.6 | 11.9 | 9.6 | 65.0 |

Nhóm tính thêm từ Figure 3: trên HotpotQA, Critic bác 16.7 / (13.6 + 16.7) ≈ 55% câu trả lời đúng. Độ chính xác khi Accept là 13.6 / 19.5 ≈ 70% (HotpotQA), 13.6 / 23.2 ≈ 59% (2Wiki).

### 5.3. Ablation chọn Critic (Figure 4, Reasoner GPT-4, EM / F1)

| Critic | TriviaQA | HotpotQA | 2Wiki |
| --- | --- | --- | --- |
| Flan-T5-783M (đã train) | 77.3 / 82.8 | 37.0 / 49.7 | 44.5 / 53.3 |
| GPT-4 tự chấm (self-critique) | 77.1 / 83.8 | 31.9 / 43.3 | 32.5 / 38.1 |

Số đọc từ nhãn trên biểu đồ. Tập đơn giản thì GPT-4 tự chấm ngang; tập nhiều bước thì Critic nhỏ đã train hơn rõ. Tác giả đoán LLM tổng quát quá tự tin, Accept nhầm nhiều (Mục 4.6).

Kích thước Critic: 2.85B tốt hơn 783M ở mọi ô của Table 1, chênh nhiều nhất ở HotpotQA + Llama3 (32.7 so với 27.8 EM).

### 5.4. Ablation số lượt T (Figure 5, HotpotQA dev, 500 câu, EM %)

| T | 0 | 1 | 2 | 6 |
| --- | --- | --- | --- | --- |
| SIM-RAG_lite | ~15 | ~21 | ~24 | ~30 |
| Oracle Critic (dùng nhãn thật) | ~20 | ~30 | ~35 | 47.2 |
| Naive Generation | ~20 | ~20 | ~20 | ~20 |

Dấu ~ là đọc xấp xỉ từ đồ thị; chỉ 47.2 và mức tăng 10.1 điểm (50.5% tương đối) ở lượt cuối là số bài ghi trong chữ (Mục 4.6). Reasoner dùng cho Figure 5 bài không nêu rõ.

- T tăng thì EM tăng, chưa bão hoà ở T = 6.
- T = 0 thấp hơn Naive Generation vì Critic bác cả câu đúng. Tác giả coi đây là cái giá của việc từ chối khi thiếu căn cứ.
- Khoảng cách Oracle và lite cho thấy Critic còn nhiều chỗ cải thiện.

## 6. Hạn chế

### 6.1. Tác giả tự nêu

- Domain adaptation (Mục 5.1): Reasoner có thể gặp khó với thuật ngữ chuyên ngành. Critic gắn với hệ thống cụ thể; thay Reasoner hoặc Retriever thì có thể phải train lại.
- Chi phí (Mục 5.1): sinh dữ liệu cần T x N lần gọi mô hình lớn. Khi suy luận, câu hỏi ngoài kiến thức của LLM cần nhiều lượt hơn.
- Lỗi (Mục 5.1, Figure 1): Critic bác nhầm dẫn đến Over-Retrieval. Oracle Critic vẫn chỉ đạt 47.2 EM, nên lỗi còn do độ khó dữ liệu, truy vấn kém và Retriever.
- Giới hạn ngữ cảnh (Mục 4.6): T giới hạn ở 6 vì độ dài ngữ cảnh của Critic.
- Critic bác câu đúng ở T = 0, làm giảm EM so với Naive Generation (Mục 4.6).

### 6.2. Nhóm nhận thấy

- Nhãn nhiễu. Nhãn chỉ là "A' có bằng A không" (Algorithm 1, dòng 16). Trả lời đúng do đoán mò vẫn được Accept; trả lời đúng nhưng khác cách viết bị Reject. Critic học "đúng hay sai", chưa hẳn "đủ căn cứ hay chưa".
- Critic bác quá nhiều câu đúng trên tập nhiều bước: khoảng 55% trên HotpotQA (Figure 3). Bài không có chỉ số riêng cho việc từ chối, dù nói hệ thống "abstain".
- Không rõ đầu ra khi hết T lượt mà vẫn Reject (Mục 3.1 chỉ nói dừng vòng lặp).
- So sánh không đồng đều trong Table 1: baseline dùng Llama2 hoặc Llama3, E5 hoặc BM25; các dòng có dấu * lấy từ nghiên cứu tái lập khác.
- Thiếu thông tin tái lập trong bài: kích thước train/test, số tài liệu mỗi lượt, T dùng cho Table 1, siêu tham số train Critic. Tất cả dồn vào code.
- Không báo độ lệch chuẩn, số seed hay kiểm định thống kê cho Table 1.
- Không đo latency hay chi phí suy luận, dù có nhiều lượt gọi LLM (Mục 5.1 chỉ mô tả định tính).
- Chỉ thử trên QA tiếng Anh, kho Wikipedia, đáp án ngắn. Chưa thử câu trả lời dài nhiều ý hay có trích dẫn.
- Critic chấm cả câu trả lời một lần, không chấm từng câu, không kiểm câu nào dựa trên tài liệu nào.

## 7. Áp dụng vào ULex

### 7.1. Phần được dùng

| Ý tưởng từ SIM-RAG | Chỗ dùng trong ULex | Căn cứ trong thiết kế |
| --- | --- | --- |
| Critic riêng, nhỏ, tách khỏi mô hình viết; không tự phê bình | Gemini viết, Qwen3-1.7B (QLoRA) chấm qua interface `Judge` | `CLAUDE.md` mục "Vai trò của AI"; `module.md` mục `qa` |
| Critic nhỏ đã train tốt hơn LLM lớn tự chấm (Figure 4) | Cấu hình D (`JUDGE=gemini`) để so với Full (`JUDGE=qwen`) | `tieu-chi-danh-gia.md` mục 3.6 |
| Phân loại nhị phân dạng sinh token (Equation 1) | Qwen trả JSON `{"result": boolean}`, temperature 0, tắt thinking | `module.md` mục `platform` |
| Thiếu căn cứ thì tìm thêm | Bước 6: không còn điều nào hoặc có câu bị `ISSUP` bỏ thì viết lại truy vấn, chạy lại bước 2-5 | `module.md` pipeline `qa`; `RETRY=1` |
| Ma trận nhầm lẫn để xem Critic sai kiểu gì (Figure 3) | Ma trận nhầm lẫn cho `ISREL`, `ISSUP` và quyết định cuối | `tieu-chi-danh-gia.md` mục 3.5 |
| Over-Retrieval làm hại (Figure 1) | Lý do giới hạn số lượt tìm | Quy tắc 6 trong `CLAUDE.md` |

### 7.2. ULex thay đổi gì và vì sao

- Số lượt: SIM-RAG dùng tới T = 6. ULex tối đa hai lượt (quy tắc 6, `RETRY` chỉ 0 hoặc 1). Lý do: giữ latency đo được (P95 trong mục 7 thiết kế), tránh Over-Retrieval. Figure 5 cho thấy lượt thêm đầu tiên đã có ích, nhưng nhóm không kiểm T > 2.
- Ai quyết định: SIM-RAG để Critic Accept là dừng. ULex để Qwen chỉ chấm nhãn; `complete()`, `better()` và `decide()` viết bằng code chọn `answered`, `partial`, `refused`. Lý do: quy tắc "code quyết định, không để mô hình tự quyết".
- Đơn vị chấm: SIM-RAG chấm cả câu trả lời (Q, C, A', r). ULex chấm hai mức: `ISREL` cho từng điều với câu hỏi, `ISSUP` cho từng câu với đúng điều được gắn. Lý do: cần trích dẫn điều luật cho từng câu và bỏ được câu không có căn cứ.
- Sau khi bị bác: SIM-RAG bỏ lần thử, cộng dồn ngữ cảnh. ULex giữ cả hai lượt, chọn lượt tốt hơn (`better(first, second)`).
- Truy vấn lượt hai: SIM-RAG để Reasoner sinh từ (Q, C). ULex dùng `Writer.rewrite(question)` của Gemini, và luôn tìm cả câu hỏi gốc (quy tắc 5).
- Dữ liệu train Critic: SIM-RAG tự sinh bằng Self-Practicing. ULex train trên dữ liệu NLI có nhãn sẵn: VLSP 2025 NLI cho `ISREL`, ViLegalNLI cho `ISSUP`, khoảng 2.000 mẫu Có/Không (`module.md` mục `training`). Lý do:
  - Không được dùng câu trả lời của Gemini để train Qwen (mục "Không làm" trong `CLAUDE.md`). Self-Practicing với Gemini làm Reasoner sẽ vi phạm điều này.
  - Sổ do người dùng tự thêm, không có sẵn cặp (Q, A) cho từng sổ.
  - Critic của SIM-RAG gắn với Reasoner và Retriever (Mục 5.1). Judge của ULex chỉ nhìn (điều luật, câu), nên đổi mô hình Gemini hay thêm luật mới không cần train lại ("Thêm luật mới không cần train lại Qwen", mục `ingest`).
- Đo từ chối: SIM-RAG không có chỉ số từ chối. ULex đo riêng từ chối đúng và từ chối nhầm, có 50 câu bẫy (`tieu-chi-danh-gia.md` mục 3.3, 3.5). Đây chính là điểm yếu nhóm thấy ở Figure 3 (Critic bác nhiều câu đúng).
- Mô hình và tài nguyên: Flan-T5 thay bằng Qwen3-1.7B QLoRA, chạy GGUF Q8 qua `llama-server`, vừa GTX 1650 4GB khi dev.

### 7.3. Phần không dùng

- Thuật toán Self-Practicing và cách gán nhãn theo khớp đáp án.
- Verbal / in-context RL: ULex không đưa nhận xét của Judge vào prompt của Gemini; `rewrite` chỉ nhận câu hỏi.
- Vòng lặp tới T lượt và cộng dồn ngữ cảnh qua các lượt.
- BM25 trên Elasticsearch: ULex tìm bằng vector bge-m3 trong pgvector. BM25 (`pg_textsearch`) chỉ là mục "nếu còn thời gian".
- Chỉ số EM / F1 trên đáp án ngắn: ULex đo trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm.

### 7.4. Cách trích trong báo cáo

- Dùng Figure 4 làm căn cứ cho việc tách Judge khỏi Writer, và cho cấu hình D.
- Dùng Figure 1 và quy tắc 6 để giải thích vì sao chỉ có một vòng tìm lại.
- Nêu rõ khác biệt: ULex dùng dữ liệu NLI gán sẵn chứ không tự sinh, và code quyết định chứ không phải Critic.
