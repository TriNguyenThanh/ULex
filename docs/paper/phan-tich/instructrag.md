# InstructRAG: Instructing Retrieval-Augmented Generation via Self-Synthesized Rationales

| Mục | Nội dung |
| --- | --- |
| Tác giả | Zhepei Wei, Wei-Lin Chen, Yu Meng (University of Virginia) |
| Nơi công bố | ICLR 2025 |
| Bản PDF | `docs/paper/instructrag.pdf`, arXiv 2406.13629v3 (02/03/2025) |
| Code | https://github.com/weizhepei/InstructRAG (MIT) |
| Vai trò trong ULex | Paper gốc để tái lập; Baseline trong bảng ablation |

## 1. Bài toán giải quyết

- Retriever không hoàn hảo và kho tài liệu có nhiễu, nên tài liệu tìm được lẫn thông tin không liên quan hoặc sai (mục 1).
- RAG thông thường huấn luyện mô hình đoán thẳng câu trả lời từ đầu vào nhiễu. Bài gọi đây là khử nhiễu ngầm (implicit denoising): khó diễn giải, khó kiểm chứng, và kém hơn khi số tài liệu tăng.
- Giám sát khử nhiễu tường minh thì tốn công người gán nhãn. Self-RAG và RetRobust phải nhờ GPT-4 hoặc GPT-3 sinh thêm dữ liệu (mục 2.1, 3.1).
- Câu hỏi của bài: có thể dạy mô hình khử nhiễu tường minh mà không cần thêm giám sát nào ngoài cặp (câu hỏi, đáp án) chuẩn và một retriever có sẵn không?
- Cách trả lời: để chính mô hình instruction-tuned tự viết lý do (rationale) giải thích tài liệu nào hữu ích và vì sao dẫn tới đáp án, rồi dùng lý do đó làm ví dụ ICL hoặc dữ liệu SFT.

Bài nói rõ phạm vi (mục 2.1): không train retriever, không lọc hay xếp hạng lại, ghép mọi tài liệu tìm được vào trước câu hỏi. Hướng này trực giao với adaptive retrieval và tối ưu retriever.

## 2. Công nghệ sử dụng

| Thành phần | Chi tiết trong bài |
| --- | --- |
| Mô hình nền | `meta-llama/Meta-Llama-3-8B-Instruct` (mặc định), `Meta-Llama-3-70B-Instruct` (ICL và ablation bộ sinh lý do) |
| Bộ sinh lý do `M_phi` và bộ học `M_theta` | Mặc định cùng một mô hình 8B, nên gọi là tự tổng hợp (self-synthesis) |
| Retriever | Contriever-MS MARCO (PopQA, TriviaQA), DPR (NQ), GTR (ASQA), BM25 qua Pyserini (2WikiMultiHopQA); trọng số chính thức |
| Kho truy xuất | Wikipedia dump của Karpukhin và cộng sự (2020), mỗi đoạn tối đa 100 từ |
| Huấn luyện (FT) | Full-parameter fine-tuning, FSDP, FlashAttention, bf16, Adam, 2 epoch, batch 128, lr 2.5e-5, cosine, 3% warmup, độ dài tối đa 4.096 token |
| Phần cứng | 4 GPU Nvidia H100 80GB |
| Suy luận | vLLM, giải mã tham lam (greedy); ICL dùng 2 ví dụ |
| Kiểm tra lý do | So khớp chuỗi con (substring match) giữa lý do và đáp án chuẩn |
| Đánh giá thêm | GPT-4o làm LLM-as-a-judge (Table 5b, Table 12) |

Chat template chính thức của Llama-3-Instruct áp dụng cho mọi prompt (Phụ lục D).

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ: câu hỏi "Thủ đô của Úc là gì?", kèm 5 đoạn Wikipedia tìm được. Có đoạn nói về Canberra, có đoạn chỉ nói Sydney là thành phố lớn nhất (nhiễu).

1. **Tự sinh lý do (trên tập train).** Với mỗi câu hỏi train, bài đã có đáp án đúng (Canberra) và 5 đoạn tìm được. Một mô hình không train được yêu cầu viết lời giải thích: đoạn nào hữu ích, đoạn nào gây nhiễu, vì sao dẫn tới Canberra. Lời giải thích này gọi là "lý do". Chỉ giữ lý do có chứa đáp án.
2. **Cách dùng thứ nhất, ICL (không train).** Gặp câu hỏi mới, đưa cho mô hình vài cặp (câu hỏi, lý do) lấy từ bước 1 làm mẫu, rồi đưa 5 đoạn của câu hỏi mới. Mô hình bắt chước: tự phân tích tài liệu rồi kết luận.
3. **Cách dùng thứ hai, FT (có train).** Lấy các lý do ở bước 1 để fine-tune: nhìn câu hỏi và tài liệu thì viết lý do. Khi chạy thì không cần mẫu.
4. **Chấm.** Đáp án chuẩn có xuất hiện trong văn bản mô hình viết ra không.

Ý chính: mô hình tự dạy mình cách lọc tài liệu nhiễu bằng lời giải thích, không cần người viết lý do. Điểm yếu mà ULex sửa: lý do là văn bản tự do nên không kiểm được, và bài không bao giờ từ chối. ULex thay lý do bằng hai nhãn Có/Không và để code quyết định.

### Chi tiết

```mermaid
flowchart TD
  subgraph B1["Bước 1: Sinh lý do (tập train)"]
    QA["(q, a) + R(q) = {d1..dK}"] --> MPHI["M_phi đóng băng<br/>prompt Table 7"]
    MPHI --> R1["Lý do r"]
    R1 --> CHK{"r chứa a?<br/>(substring)"}
    CHK -->|Có| TPLUS["T+ = {(q, r)}"]
  end

  subgraph B2A["Bước 2a: InstructRAG-ICL (không train)"]
    QT["q test + R(q)"] --> MICL["M_theta đóng băng<br/>prompt Table 10"]
    EX["N cặp (q_i, r_i)<br/>lấy ngẫu nhiên"] --> MICL
    MICL --> RICL["Lý do + câu trả lời"]
  end

  subgraph B2B["Bước 2b: InstructRAG-FT (có train)"]
    TD["{(q, r, D)}"] --> SFT["SFT M_theta<br/>max log p(r | q, D), Eq. 1"]
    SFT --> MFT["M_theta đã fine-tune"]
    QF["q test + R(q)"] --> MFT
    MFT --> RFT["Lý do + câu trả lời<br/>prompt Table 11, không ví dụ"]
  end

  TPLUS --> EX
  TPLUS --> TD
  RICL --> EVAL["Chấm: accuracy; em/pre/rec cho ASQA"]
  RFT --> EVAL
```

| Bước | Đầu vào | Đầu ra |
| --- | --- | --- |
| 1. Truy xuất | Câu hỏi `q` | Top-K đoạn Wikipedia (K = 5, riêng 2WikiMultiHopQA K = 10) |
| 2. Sinh lý do | `q`, đáp án chuẩn `a`, K tài liệu | Lý do `r`: chỉ ra tài liệu hữu ích, giải thích cách dẫn tới `a` |
| 3. Kiểm tra nhất quán | `r`, `a` | Tỷ lệ khớp; bài dùng làm sanity check |
| 4a. ICL | `q`, K tài liệu, N ví dụ (q_i, r_i) | Lý do kèm câu trả lời |
| 4b. FT | Cặp (q, D) -> r | Mô hình đã fine-tune, sinh lý do kèm câu trả lời |
| 5. Chấm điểm | Văn bản sinh ra, đáp án chuẩn | accuracy (đáp án có nằm trong văn bản sinh không), em/pre/rec cho ASQA |

Prompt quan trọng (Phụ lục D, tóm tắt):

- Table 7, sinh lý do: đọc các tài liệu, "identify documents that are useful" và giải thích cách nội dung dẫn tới đáp án cho trước. Nếu không tài liệu nào khớp đáp án thì "explain the answer only based on your own knowledge". Cuối prompt có chỉ dẫn riêng theo tập (Table 8), ví dụ PopQA nhắc có thể có nhiều đáp án đúng.
- Table 10, ICL: yêu cầu phân tích tài liệu, viết giải thích ngắn; nếu tài liệu không giúp được thì "respond based on your own knowledge". Sau đó là các ví dụ (q_i, r_i), rồi tài liệu và câu hỏi. Baseline Few-shot dùng đúng prompt này nhưng ví dụ là (q_i, a_i).
- Table 11, FT: chỉ gồm tài liệu và dòng "Based on your knowledge and the provided information, answer the question". Giống hệt prompt của Vanilla SFT để so sánh công bằng.
- Table 6, mẫu lý do không dùng mô hình (ablation): câu cố định liệt kê tài liệu chứa đáp án theo substring.

Điểm cần chú ý: ICL chỉ đưa câu hỏi và lý do của ví dụ, không đưa tài liệu của ví dụ, để tiết kiệm bộ nhớ (mục 2.3).

## 4. Bộ dữ liệu

Nguồn: Table 2 và mục 3.1. Mọi tập dùng kho Wikipedia làm nguồn truy xuất.

| Tập | Loại tác vụ | Train | Test | Retriever | Top-K | Recall@K | Chỉ số |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PopQA | QA ngắn, thực thể ít phổ biến | 12.868 | 1.399 | Contriever | 5 | 68,7 | accuracy |
| TriviaQA | QA ngắn | 78.785 | 11.313 | Contriever | 5 | 73,5 | accuracy |
| Natural Questions | QA miền mở | 79.168 | 3.610 | DPR | 5 | 68,8 | accuracy |
| ASQA | QA dài, câu hỏi mơ hồ, có trích dẫn | 4.353 | 948 | GTR | 5 | 82,2 | str-em, citation pre, rec |
| 2WikiMultiHopQA | QA nhiều bước | 167.454 | 12.576 | BM25 | 10 | 40,7 | accuracy |

- Recall@K ở đây nghĩa là K tài liệu có chứa đáp án đúng hay không.
- accuracy là đáp án chuẩn có xuất hiện trong văn bản mô hình sinh ra không (theo Mallen và cộng sự 2023, Schick và cộng sự 2023).
- Ngoài QA: HumanEval (sinh code, pass@k) theo CodeRAG-Bench để thử chuyển miền (Table 5a).

## 5. Kết quả và điểm số

### 5.1. Kết quả chính (Table 3)

Các dòng Llama-3-Instruct 8B, cùng vài dòng tham chiếu:

| Phương pháp | PopQA (acc) | TriviaQA (acc) | NQ (acc) | MultiHopQA (acc) | ASQA em | ASQA pre | ASQA rec |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Zero-shot, không truy xuất, 8B | 22,8 | 69,4 | 46,6 | 45,6 | 30,6 | - | - |
| Zero-shot, không truy xuất, 70B | 28,9 | 80,6 | 57,9 | 57,5 | 39,1 | - | - |
| In-Context RALM, 8B | 62,3 | 71,4 | 56,8 | 43,4 | 40,0 | 62,1 | 66,4 |
| Few-Shot Demo. w/ Instruction, 8B | 63,1 | 74,2 | 60,1 | 45,3 | 42,6 | 55,0 | 64,4 |
| **InstructRAG-ICL, 8B** | **64,2** | **76,8** | **62,1** | **50,4** | **44,7** | **70,9** | **74,1** |
| InstructRAG-ICL, 70B | 65,5 | 81,2 | 66,5 | 57,3 | 47,8 | 69,1 | 71,2 |
| Vanilla SFT, 8B | 61,0 | 73,9 | 56,6 | 56,1 | 43,8 | - | - |
| Self-RAG, Llama-2 13B | 56,3 | 70,4 | 46,4 | 36,0 | 31,4 | 70,3 | 71,3 |
| Self-RAG, Llama-3-Instruct 8B | 55,8 | 71,4 | 42,8 | 32,9 | 36,9 | 69,7 | 69,7 |
| RetRobust, Llama-3-Instruct 8B | 56,5 | 71,5 | 54,2 | 54,7 | 40,5 | - | - |
| **InstructRAG-FT, 8B** | **66,2** | **78,5** | **65,7** | **57,2** | **47,6** | **65,7** | **70,5** |

Baseline được tác giả chạy lại và báo số cao hơn giữa số gốc và số chạy lại. Tác giả tổng kết InstructRAG cải thiện tương đối trung bình 8,3% so với baseline tốt nhất trên năm benchmark.

### 5.2. Ngưỡng tái lập cho ULex (sai số tương đối ≤ 5%)

ULex chỉ tái lập trên PopQA và TriviaQA (tieu-chi-danh-gia.md mục 2.4). Khoảng chấp nhận tính từ số của Table 3:

| Dòng | Tập | Reported | Khoảng ±5% |
| --- | --- | --- | --- |
| InstructRAG-FT, 8B | PopQA | 66,2 | 62,89 - 69,51 |
| InstructRAG-FT, 8B | TriviaQA | 78,5 | 74,58 - 82,43 |
| InstructRAG-ICL, 8B | PopQA | 64,2 | 60,99 - 67,41 |
| InstructRAG-ICL, 8B | TriviaQA | 76,8 | 72,96 - 80,64 |

Thiết lập phải khớp bài: top 5 Contriever, prompt Table 10 (ICL, 2 ví dụ) và Table 11 (FT, không ví dụ), greedy, accuracy theo substring.

### 5.3. Ablation (Table 4)

| Thiết lập | FT PopQA | FT ASQA | ICL PopQA | ICL ASQA |
| --- | --- | --- | --- | --- |
| Mặc định (có đáp án và tài liệu, bộ sinh 8B) | 66,2 | 47,6 | 64,2 | 44,7 |
| Sinh lý do không có đáp án chuẩn | 65,2 | 46,4 | 64,0 | 44,5 |
| Sinh lý do không có tài liệu | 64,5 | 45,2 | 64,1 | 44,3 |
| Mẫu lý do cố định, không bộ sinh | 59,6 | 46,3 | 60,0 | 41,4 |
| Bộ sinh 70B | 67,0 | 49,1 | 64,8 | 47,9 |
| Suy luận không ví dụ | 66,2 | 47,6 | 63,0 | 43,1 |
| Suy luận có ví dụ | 66,1 | 44,7 | 64,2 | 44,7 |

- Bỏ bộ sinh (dùng mẫu cố định) giảm mạnh nhất: PopQA FT giảm 10,0%.
- Ví dụ ICL chỉ có ích cho bản ICL; thêm ví dụ vào bản FT làm ASQA giảm 6,1%.

### 5.4. Phân tích khác

- Figure 3a: ICL tăng đều khi tăng số ví dụ từ 0 đến 5; Few-shot baseline tốt nhất ở 1 ví dụ. Bài chỉ vẽ biểu đồ, không in số.
- Figure 3b, 3c: tăng số tài liệu 1 -> 9 làm Precision@K giảm, nhưng accuracy của InstructRAG vẫn tăng; baseline chững hoặc giảm.
- Figure 4: chuyển miền PopQA -> ASQA, ASQA -> PopQA, PopQA -> 2WikiMultiHopQA, InstructRAG vượt baseline ở cả ID và OOD. Chỉ có biểu đồ cột.
- Table 5a (HumanEval, FT chỉ train trên PopQA): có truy xuất, pass@1 64,6 so với 59,8 của Llama-3-8B-Instruct; pass@10 71,3 so với 69,5.
- Table 5b (NQ, GPT-4o chấm): ICL 67,6 so với In-Context RALM 64,5; FT 69,7 so với Vanilla SFT 65,1.
- Tỷ lệ lý do khớp đáp án: 98% trên mẫu có ít nhất một tài liệu liên quan, 89% trên toàn bộ mẫu train (mục 2.2, Phụ lục A).

Nhận xét: mức tăng của ICL so với Few-shot trên PopQA chỉ 1,1 điểm (64,2 so với 63,1). Phần lớn mức tăng trên PopQA đến từ việc có truy xuất (22,8 -> 62,3), không phải từ lý do.

## 6. Hạn chế

### 6.1. Tác giả tự nêu (Phụ lục A)

- Chỉ thử trên tác vụ dạng QA; chưa rõ với sinh văn bản mở.
- accuracy và exact match dựa trên so khớp chuỗi, không nhận ra cách diễn đạt khác cùng nghĩa, và thiên vị câu dài: "longer generations tend to achieve higher accuracy".
- Có thể bị thiên lệch mẫu trong dữ liệu train.
- Khi không tài liệu nào liên quan, chất lượng lý do giảm: tỷ lệ khớp toàn bộ chỉ 89%. Cơ chế lọc để dành cho công việc sau.
- Chưa thử ngữ cảnh dài, số tài liệu động hoặc rất lớn; chưa kết hợp active retrieval.

### 6.2. Nhóm nhận thấy

| Hạn chế | Bằng chứng trong bài |
| --- | --- |
| Không có từ chối. Thiếu căn cứ thì mô hình được dặn trả lời bằng kiến thức riêng | Prompt Table 7 và Table 10 ("respond based on your own knowledge"); Figure 6 khen việc dùng kiến thức tham số khi không tài liệu nào liên quan |
| Lý do là văn bản tự do, không kiểm được từng câu. Lý do có thể mâu thuẫn với kết luận | Table 12: lý do suy ra Antwerp nhưng kết luận Norwich; bài chỉ kiểm bằng substring với đáp án |
| Chỉ số có thể thổi phồng phương pháp sinh dài. Lý do dài hơn câu trả lời ngắn của baseline, mà accuracy đếm đáp án có nằm trong văn bản | Phụ lục A nêu length bias; Table 11 cho thấy FT sinh cả lý do, Vanilla SFT sinh đáp án |
| Nhiễm dữ liệu test làm khó tách phần đóng góp của truy xuất | Mục 3.2: 70B không truy xuất đạt 80,6 trên TriviaQA, tác giả tự nêu khả năng data contamination |
| Chi phí train lớn, không hợp phần cứng sinh viên | Phụ lục B: full fine-tuning trên 4 H100 80GB |
| Không báo độ lệch chuẩn, số seed hay kiểm định thống kê | Table 3, 4 chỉ có một con số mỗi ô; Bài không nêu seed |
| Mô hình 8B vừa lọc tài liệu vừa viết câu trả lời trong một lượt sinh | Eq. 1 và Table 11: một đầu ra `r` gồm cả phân tích và đáp án |
| Tìm một lần, không lọc, không xếp hạng lại, không tìm lại | Mục 2.1 |
| Chỉ tiếng Anh, chỉ Wikipedia, đoạn 100 từ. Điều luật Việt Nam dài hơn, có cấu trúc khoản, điểm | Phụ lục B (retrieval setup); không có thí nghiệm đa ngôn ngữ |
| FT chỉ thử trên một mô hình (Llama-3-8B-Instruct) | Table 3: dòng InstructRAG-FT chỉ có 8B |
| Baseline báo theo số cao hơn giữa số gốc và số chạy lại, nên cách báo không đồng nhất giữa các dòng | Chú thích Table 3 |

## 7. Áp dụng vào ULex

### 7.1. Tái lập (tieu-chi-danh-gia.md mục 2.4, thư mục `training/` và `eval/`)

- Không train lại, vì bản gốc cần 4 H100. Dùng checkpoint chính thức `meng-lab/PopQA-InstructRAG-FT`, `meng-lab/TriviaQA-InstructRAG-FT` và InstructRAG-ICL không train. Tên checkpoint lấy từ thiết kế, bài không nêu.
- Chạy trên Kaggle 2×T4, vLLM chia mô hình ra hai GPU, fp16, với tập con PopQA và TriviaQA. Dùng đúng passage tìm sẵn top 5, prompt và độ đo accuracy của repo gốc.
- Lập bảng Reported vs Reproduced theo bốn dòng ở mục 5.2. Lệch quá 5% thì tìm nguyên nhân. Nguồn lệch đã biết trước: bài train bf16 trên H100, T4 chạy fp16; phiên bản vLLM có thể phải đổi; ULex chạy tập con, bài chạy đủ tập test. Ghi seed, phiên bản thư viện, phần cứng, thời gian.
- Báo cáo thẩm định 2-3 trang theo bốn trục. Bảng ở mục 6 là nguồn bằng chứng cho trục "giả định nền" (truy xuất một lần, không từ chối) và "giới hạn" (length bias, chi phí).

### 7.2. Ý tưởng giữ lại trong pipeline `qa`

- Khử nhiễu tường minh: thay vì để mô hình tự viết lý do, ULex tách thành hai nhãn Có/Không do Qwen chấm (thiết kế mục 1: "InstructRAG có kiểm chứng").
  - "Tài liệu nào hữu ích" trở thành `ISREL`: bước 3 của pipeline, từ 8 điều giữ tối đa 4.
  - "Nội dung dẫn tới đáp án thế nào" trở thành `ISSUP`: bước 5, chấm từng câu với đúng điều được gắn, bỏ câu không đạt.
- Cơ sở giữ ý này: Figure 3b, 3c cho thấy khử nhiễu tường minh bền hơn khi nhiều tài liệu. ULex tìm 8 điều, nhiều hơn top 5 của bài, nên cần bước lọc.

### 7.3. ULex thay đổi gì và vì sao

| Điểm | InstructRAG | ULex | Lý do |
| --- | --- | --- | --- |
| Vai trò mô hình | Một mô hình 8B vừa lọc vừa viết | Gemini tách và viết; Qwen3-1.7B chỉ chấm `ISREL`, `ISSUP` | M1: mô hình nhỏ chấm riêng nhẹ hơn, kiểm được từng câu |
| Đầu ra kiểm chứng | Lý do tự do | Nhãn boolean, JSON schema, temperature 0, tắt thinking | Để code đọc và quyết định được |
| Thiếu căn cứ | Trả lời bằng kiến thức riêng | `partial` hoặc `refused` do `decide()` viết bằng code | M2; miền luật không chấp nhận trả lời bừa |
| Số lượt tìm | Một lượt | Tối đa hai lượt, lượt hai dùng câu viết lại (`RETRY=1`) | M2 |
| Trích dẫn | Không bắt buộc (chỉ ASQA đo pre/rec) | Mỗi câu gắn ID điều luật, nguyên văn lấy từ database | Quy tắc 3 của `CLAUDE.md` |
| Dữ liệu train | Lý do tự sinh từ (q, a) | Khoảng 2.000 mẫu Có/Không từ VLSP 2025 NLI và ViLegalNLI | Cần tiếng Việt, miền luật; không dùng câu trả lời Gemini để train Qwen |
| Cách train | Full FT, 4 H100 | QLoRA trên Kaggle, 3 seed, xuất GGUF Q8 | Vừa phần cứng; báo trung bình ± độ lệch chuẩn, khắc phục việc bài không báo phương sai |
| Retriever | Contriever, DPR, GTR, BM25 trên Wikipedia | bge-m3 trên điều luật trong sổ, quét hết bằng pgvector | Đa ngôn ngữ; mỗi sổ chỉ vài nghìn điều |

### 7.4. Vai trò trong ablation và so sánh (tieu-chi-danh-gia.md mục 3.6, 4)

- Baseline: InstructRAG-ICL trên Llama-3-8B-Instruct, nhận cùng 8 điều do bge-m3 tìm. Chỉ số đo trên 200 câu ALQAC 2025. Full phải vượt Baseline rõ rệt, có kiểm định thống kê.
- Trên tập con PopQA: Full phải bằng hoặc hơn InstructRAG-FT về accuracy, hoặc ngang nhưng dùng ít hơn ít nhất 30% bộ nhớ GPU. Báo thêm tỷ lệ từ chối, vì InstructRAG không từ chối. Lưu ý: accuracy theo substring thiên vị câu dài (mục 6.1), nên câu trả lời ngắn hoặc từ chối của Full sẽ bị thiệt; cần nêu điều này khi diễn giải.
- Vận hành: đo Baseline và Full trên cùng T4; nếu InstructRAG không chuyển được sang GGUF thì dùng vLLM như repo gốc và ghi rõ.
- Điểm thiết kế chưa nêu: Baseline ICL cần ví dụ (q_i, r_i); thiết kế chưa ghi ví dụ này lấy từ đâu và bằng ngôn ngữ nào khi chạy trên ALQAC. Cần chốt trước khi chạy.

### 7.5. Phần không dùng

- Không sinh lý do để train, không fine-tune Llama-3-8B.
- Không dùng chế độ "trả lời bằng kiến thức riêng" khi không có căn cứ.
- Không dùng kho Wikipedia và các retriever của bài cho sản phẩm; chỉ dùng passage tìm sẵn khi tái lập.
- Không dùng GPT-4o làm giám khảo. ULex đo bằng chỉ số của mình: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm.
