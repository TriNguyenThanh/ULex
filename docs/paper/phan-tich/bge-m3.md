# M3-Embedding: Multi-Linguality, Multi-Functionality, Multi-Granularity Text Embeddings Through Self-Knowledge Distillation

| Mục | Nội dung |
| --- | --- |
| Tác giả | Jianlv Chen, Shitao Xiao, Peitian Zhang, Kun Luo, Defu Lian, Zheng Liu (USTC, BAAI) |
| Nơi công bố | Findings of ACL 2024 |
| Bản PDF | [arXiv 2402.03216v5](https://arxiv.org/abs/2402.03216v5), 12/12/2025, file `docs/paper/bge-m3.pdf` |
| Code, mô hình | [FlagOpen/FlagEmbedding](https://github.com/FlagOpen/FlagEmbedding) (bài ghi: model, code, data công khai) |
| Vai trò trong ULex | Mô hình tạo vector dense cho điều luật và câu hỏi. Chạy GGUF Q8_0 bằng `llama-server --embeddings --pooling cls` |

## 1. Bài toán giải quyết

Mô hình embedding hiện có bị giới hạn ở ba mặt (mục 1 của bài):

- Đa số chỉ làm tốt tiếng Anh.
- Mỗi mô hình thường chỉ hỗ trợ một kiểu truy xuất, trong khi hệ IR thực tế cần kết hợp nhiều kiểu.
- Train retriever cho văn bản dài rất tốn kém, nên phần lớn mô hình chỉ nhận đầu vào ngắn.

M3-Embedding muốn một mô hình duy nhất đạt "3 Multi":

- Multi-Linguality: hơn 100 ngôn ngữ, tìm trong cùng ngôn ngữ và chéo ngôn ngữ.
- Multi-Functionality: cùng lúc làm dense, sparse (lexical) và multi-vector retrieval.
- Multi-Granularity: từ câu ngắn tới văn bản dài 8.192 token.

## 2. Công nghệ sử dụng

- Mô hình nền: XLM-RoBERTa (footnote 8 trỏ tới `xlm-roberta-large`), mở rộng max position lên 8.192 rồi pre-train lại bằng RetroMAE (Phụ lục B.1). Bài không ghi số tham số.
- Độ dài ngữ cảnh: tối đa 8.192 token.
- Kích thước vector dense: bài chỉ gọi là chiều ẩn `d`, không ghi con số. Với XLM-R large, `d` = 1024, khớp `VECTOR(1024)` của ULex.
- Tokenizer: tokenizer của XLM-RoBERTa. Bài dùng chung tokenizer này cho BM25 khi so sánh.
- Ba kiểu truy xuất, cùng chung một encoder:

| Kiểu | Biểu diễn | Điểm liên quan |
| --- | --- | --- |
| Dense | `e = norm(H[0])`, hidden state đã chuẩn hoá của token `[CLS]` | `s_dense = <e_p, e_q>` (tích vô hướng) |
| Sparse / lexical | Trọng số mỗi token `w_t = ReLU(W_lex^T H[i])`, `W_lex ∈ R^(d×1)`; token lặp lại lấy trọng số lớn nhất | `s_lex = Σ_{t ∈ q∩p} w_qt · w_pt` |
| Multi-vector | `E = norm(W_mul^T H)`, `W_mul ∈ R^(d×d)`, giữ vector của mọi token | Late interaction kiểu ColBERT: `s_mul = 1/N Σ_i max_j E_q[i]·E_p[j]` |

- Phần cứng train (Phụ lục B.1):
  - Pre-train RetroMAE: 32 A100 (40GB), 20.000 bước.
  - Pre-train trên dữ liệu unsupervised: 96 A800 (80GB), 25.000 bước.
  - Fine-tune: 24 A800 (80GB).
- Công cụ đánh giá: Pyserini; dense index bằng Faiss, sparse index bằng Lucene.

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ: người dùng hỏi "đuổi việc", luật viết "đơn phương chấm dứt hợp đồng lao động".

**Khi dùng**, một mô hình đọc văn bản và cho ra ba kiểu biểu diễn:

1. **Dense:** một vector duy nhất cho cả đoạn, lấy ở token `[CLS]`. Hai văn bản gần nghĩa thì vector gần nhau, nên "đuổi việc" vẫn tìm ra "đơn phương chấm dứt".
2. **Sparse:** mỗi từ một trọng số, gần giống BM25, mạnh với từ khoá chính xác như số hiệu luật.
3. **Multi-vector:** mỗi token một vector, so từng token với nhau. Chính xác hơn nhưng tốn bộ nhớ, nên chỉ dùng để xếp lại.

Có thể cộng điểm ba kiểu theo trọng số để xếp hạng.

**Khi train:**

1. Bắt đầu từ XLM-RoBERTa, học thêm cách đọc văn bản dài tới 8.192 token (RetroMAE).
2. Học trên 1,2 tỉ cặp văn bản không gán nhãn, chỉ cho kiểu dense.
3. Fine-tune trên dữ liệu có nhãn. Điểm cộng của cả ba kiểu được dùng làm "thầy" để dạy lại từng kiểu (self-knowledge distillation), vì ba kiểu cùng học trực tiếp thì dễ kéo nhau.

ULex chỉ dùng kiểu dense: tạo vector cho từng điều luật khi nạp, tạo vector cho câu hỏi khi hỏi, rồi so cosine trong pgvector.

### 3.1. Truy xuất lai (hybrid, mục 3.2)

```mermaid
flowchart LR
  Q["Câu hỏi"] --> ENC["Encoder M3"]
  ENC -->|"[CLS]"| SD["s_dense"]
  ENC -->|"W_lex, theo token"| SL["s_lex"]
  ENC -->|"W_mul, theo token"| SM["s_mul"]
  SD --> R["s_rank = w1·s_dense + w2·s_lex + w3·s_mul"]
  SL --> R
  SM --> R
```

1. Dense và sparse lấy ứng viên riêng (multi-vector có thể bỏ bước này vì tốn).
2. Xếp lại bằng `s_rank = w1·s_dense + w2·s_lex + w3·s_mul` (công thức 1). Trọng số tuỳ kịch bản.

Trọng số dùng trong thí nghiệm (mục 4):

| Tập | Dense+Sparse | All (ba kiểu) |
| --- | --- | --- |
| MIRACL, MKQA | w1=1, w2=0.3, w3=0; xếp lại hợp của top-1000 Dense và top-1000 Sparse | w1=1, w2=0.3, w3=1; xếp lại top-200 của Dense |
| MLDR, NarrativeQA | w1=0.2, w2=0.8, w3=0 | w1=0.15, w2=0.5, w3=0.35 |

### 3.2. Self-knowledge distillation (mục 3.3)

- Mỗi kiểu truy xuất train bằng InfoNCE: `L = -log( exp(s(q,p*)/τ) / Σ_{p ∈ {p*, P'}} exp(s(q,p)/τ) )`.
- Mục tiêu của ba kiểu có thể xung đột, nên train đa mục tiêu trực tiếp không tốt.
- Ý tưởng ensemble: điểm tổng `s_inter = w1·s_dense + w2·s_lex + w3·s_mul` là "thầy".
- Loss không distillation: `L = (λ1·L_dense + λ2·L_lex + λ3·L_mul + L_inter) / 4`.
- Loss distillation cho từng kiểu: `L'_* = -p(s_inter) · log p(s_*)`, `p` là softmax.
- `L' = (λ1·L'_dense + λ2·L'_lex + λ3·L'_mul) / 3`; loss cuối `L_final = (L + L') / 2`.
- `W_lex` khởi tạo ngẫu nhiên làm `s_lex` lúc đầu kém, nên đặt w1=1, w2=0.3, w3=1, λ1=1, λ2=0.1, λ3=1.

### 3.3. Các giai đoạn train (Hình 2, Phụ lục B.1)

```mermaid
flowchart TD
  X["XLM-RoBERTa large"] --> RM["RetroMAE<br/>Pile, Wudao, mC4: 184 triệu mẫu, 105 ngôn ngữ<br/>max 8192, lr 7e-5"]
  RM --> PT["Pre-train unsupervised: 1,2 tỉ cặp<br/>chỉ train dense, contrastive cơ bản<br/>query tối đa 512, passage tối đa 8192, lr 5e-5"]
  PT --> FT["Fine-tune: dữ liệu có nhãn + MultiLongDoc<br/>7 hard negative mỗi query theo ANCE"]
  FT --> WU["~6000 bước warm-up riêng<br/>dense, sparse, multi-vec"]
  WU --> SKD["Self-knowledge distillation"]
```

### 3.4. Tối ưu batch cho văn bản dài (mục 3.4, Phụ lục B.3)

- Gom dữ liệu theo độ dài, mỗi mini-batch lấy trong cùng nhóm để giảm padding.
- Cố định random seed khi chia dữ liệu cho các GPU để cân tải.
- Split-batch: chia mini-batch thành sub-batch, encode lần lượt với gradient checkpointing, rồi gộp embedding.
- Broadcast embedding giữa các GPU để tăng số in-batch negative.
- Table 10: batch tối đa mỗi GPU ở độ dài 8192 tăng từ 6 lên 130 (hơn 20 lần).
- Table 9: batch tổng theo độ dài, ví dụ 0-500 token: 67.200 (unsupervised), 1.152 (fine-tune); 7000-8192 token: 9.984 và 192.

### 3.5. MCLS (Phụ lục B.2)

- Dành cho trường hợp không có dữ liệu dài hoặc không đủ GPU để fine-tune văn bản dài.
- Lúc suy luận, chèn một `[CLS]` sau mỗi 256 token, lấy trung bình hidden state cuối của mọi `[CLS]`.
- Không cần train thêm.

## 4. Bộ dữ liệu

### 4.1. Dữ liệu train (Table 7, Table 8)

| Nguồn | Nhóm | Ngôn ngữ | Kích thước |
| --- | --- | --- | --- |
| MTP | Unsupervised | EN, ZH | 291,1M |
| S2ORC, Wikipedia | Unsupervised | EN | 48,3M |
| xP3, mC4, CC-News | Unsupervised | Đa ngôn ngữ | 488,4M |
| NLLB, CCMatrix | Unsupervised | Chéo ngôn ngữ | 391,3M |
| CodeSearchNet | Unsupervised | Text-code | 344,1K |
| Tổng unsupervised | | 194 ngôn ngữ, 2655 cặp chéo ngôn ngữ | 1,2B cặp |
| MS MARCO, HotpotQA, NQ, NLI, COLIEE, PubMedQA, SQuAD, TriviaQA | Fine-tune | EN | 1,1M |
| DuReader, T2-Ranking, mMARCO-ZH, LawGPT, CMedQAv2, NLI-zh, LeCaRDv2 | Fine-tune | ZH | 386,6K |
| MIRACL, Mr.TyDi | Fine-tune | Đa ngôn ngữ | 88,9K |
| MultiLongDoc (tổng hợp) | Fine-tune | 13 ngôn ngữ | 41,4K |

- Unsupervised lấy từ cặp có cấu trúc: tiêu đề-thân bài, tiêu đề-tóm tắt, instruction-output.
- MultiLongDoc: lấy bài dài từ Wikipedia, Wudao, mC4, chọn ngẫu nhiên đoạn, dùng GPT-3.5 sinh câu hỏi. 41.434 train, 2.600 dev, 3.800 test, 493.709 tài liệu, độ dài TB 4.737 token. Ngôn ngữ: ar, de, en, es, fr, hi, it, ja, ko, pt, ru, th, zh.
- Có dữ liệu miền luật: COLIEE (tiếng Anh), LawGPT, LeCaRDv2 (tiếng Trung). Không có luật tiếng Việt.

### 4.2. Dữ liệu đánh giá

| Tập | Tác vụ | Ngôn ngữ | Chỉ số chính | Bảng |
| --- | --- | --- | --- | --- |
| MIRACL (dev) | Đa ngôn ngữ, query và passage cùng ngôn ngữ | 18 ngôn ngữ | nDCG@10 (phụ: Recall@100) | Table 1, 12 |
| MKQA | Chéo ngôn ngữ: query 25 ngôn ngữ, tìm trong Wikipedia tiếng Anh (bản BEIR) | 25 ngôn ngữ | Recall@100 (phụ: Recall@20) | Table 2, 13 |
| MLDR (test) | Văn bản dài đa ngôn ngữ (chính là phần test của MultiLongDoc) | 13 ngôn ngữ | nDCG@10 | Table 3 |
| NarrativeQA | Văn bản dài | Chỉ tiếng Anh | nDCG@10 | Table 4 |

Tiếng Việt ở đâu:

- MKQA có query tiếng Việt (`vi`), nhưng passage là tiếng Anh. Đây là tìm chéo ngôn ngữ, không phải Việt-Việt.
- MIRACL, MLDR, MultiLongDoc, Mr.TyDi không có tiếng Việt.
- Unsupervised: Hình 4 không nêu riêng tiếng Việt, chỉ gộp vào "183 Others" (10,4%).

## 5. Kết quả và điểm số

### 5.1. MIRACL, nDCG@10 (Table 1)

| Mô hình | Avg | en | zh |
| --- | --- | --- | --- |
| BM25 | 31.9 | 26.7 | 12.0 |
| mE5large | 66.6 | 52.9 | 56.4 |
| E5mistral-7b | 63.4 | 57.3 | 54.1 |
| OpenAI-3 | 54.9 | - | - |
| M3 Dense | 69.2 | 56.9 | 56.7 |
| M3 Sparse | 53.9 | 43.8 | 32.5 |
| M3 Multi-vec | 70.5 | 59.3 | 58.0 |
| M3 Dense+Sparse | 70.4 | 58.8 | 57.7 |
| M3 All | 71.5 | 59.6 | 59.8 |

MIRACL không có tiếng Việt. Recall@100 (Table 12): M3 Dense 95.5, All 96.4, mE5large 94.1, BM25 67.3.

### 5.2. MKQA chéo ngôn ngữ (Table 2, Table 13)

| Mô hình | Avg R@100 | vi R@100 | vi R@20 |
| --- | --- | --- | --- |
| BM25 | 39.9 | 46.6 | 33.6 |
| mDPR | 60.6 | 63.4 | 51.3 |
| mContriever | 67.9 | 70.9 | 59.9 |
| mE5large | 70.9 | 75.4 | 68.7 |
| E5mistral-7b | 70.1 | 70.9 | 62.3 |
| OpenAI-3 | 69.5 | 71.1 | 63.5 |
| M3 Dense | 75.1 | 76.6 | 69.6 |
| M3 Sparse | 45.3 | 51.8 | 42.2 |
| M3 Multi-vec | 75.3 | 76.7 | 70.5 |
| M3 Dense+Sparse | 75.3 | 76.8 | 70.2 |
| M3 All | 75.5 | 76.9 | 70.9 |

Với query tiếng Việt, M3 Dense hơn mE5large 1.2 điểm R@100, hơn BM25 30 điểm. Thêm sparse hoặc multi-vec chỉ tăng 0.1-0.3 điểm R@100.

### 5.3. Văn bản dài (Table 3, Table 4)

| Mô hình | MLDR nDCG@10 (Avg) | NarrativeQA nDCG@10 |
| --- | --- | --- |
| BM25 (8192) | 53.6 | Bài không nêu |
| mE5large (512) | 34.2 | 24.2 |
| E5mistral-7b (8192) | 42.6 | 49.9 |
| text-embedding-3-large (8191) | Bài không nêu | 51.6 |
| M3 Dense | 52.5 | 48.7 |
| M3 Sparse | 62.2 | 57.5 |
| M3 Multi-vec | 57.6 | 55.4 |
| M3 Dense+Sparse | 64.8 | 60.1 |
| M3 All | 65.0 | 61.7 |
| Dense-w.o.long | 41.2 | - |
| Dense-w.o.long (MCLS) | 45.0 | - |

MLDR không có tiếng Việt. Ở văn bản dài, sparse hơn dense khoảng 10 điểm; dense còn thua BM25 (52.5 so với 53.6).

### 5.4. Ablation và BM25

- Self-knowledge distillation (Table 5): Dense 69.2 so với 68.7 khi bỏ skd; Sparse 53.9 so với 36.7; Multi-vec 70.5 so với 69.3. Lợi lớn nhất ở sparse.
- Các giai đoạn train (Table 6, Dense, MIRACL): chỉ fine-tune 60.5; RetroMAE + fine-tune 66.1; RetroMAE + Unsup + fine-tune 69.2.
- Tokenizer cho BM25 (Table 11): BM25 dùng Lucene Analyzer đạt 38.5 / 40.9 / 64.1 (MIRACL / MKQA / MLDR), dùng tokenizer XLM-R chỉ 31.9 / 39.9 / 53.6. M3 Sparse đạt 53.9 / 45.3 / 62.2. Ở MLDR, BM25 với Analyzer vẫn hơn M3 Sparse.

Nhận xét: riêng dense đã vượt mọi baseline ở MIRACL và MKQA. Kết hợp ba kiểu cho điểm tốt nhất, nhưng phần tăng nhỏ với văn bản ngắn và lớn với văn bản dài.

## 6. Hạn chế

### 6.1. Tác giả tự nêu (mục Limitations, Ethics)

- Khả năng tổng quát sang dữ liệu đa dạng và tình huống thực tế cần kiểm tra thêm; kết quả chủ yếu trên MIRACL, MKQA.
- Văn bản rất dài hoặc vượt 8.192 token tốn tài nguyên; hiệu năng ở đó chưa được khảo sát.
- Tuyên bố hỗ trợ hơn 100 ngôn ngữ nhưng chưa phân tích kỹ chênh lệch giữa các ngôn ngữ.
- Dữ liệu train phân bố không đều giữa các ngôn ngữ, nên chất lượng có thể khác nhau theo ngôn ngữ.

### 6.2. Nhóm nhận thấy

- Không có đánh giá Việt-Việt. Điểm tiếng Việt duy nhất là MKQA, query tiếng Việt tìm passage tiếng Anh (Table 2). Chất lượng tìm điều luật tiếng Việt trong văn bản tiếng Việt chưa được đo trong bài.
- Không có dữ liệu luật tiếng Việt. Dữ liệu luật trong fine-tune chỉ có COLIEE (Anh), LawGPT và LeCaRDv2 (Trung) (mục 3.1). Văn phong điều luật Việt Nam, các điều gần giống nhau, số hiệu luật là miền chưa được kiểm.
- Tiếng Việt không được nêu tên trong phân bố dữ liệu unsupervised (Hình 4, nằm trong "183 Others", 10,4%).
- Dense yếu với khớp từ chính xác và văn bản dài. Ở MLDR, Dense (52.5) thua Sparse (62.2) và BM25 (53.6) (Table 3). Bài cũng cho thấy BM25 vẫn là baseline mạnh (Phụ lục C.2).
- Bài không đánh giá mô hình đã lượng tử hoá. ULex chạy GGUF Q8_0 qua llama.cpp, nên điểm số trong bài không chuyển thẳng sang bản ULex dùng. Mức sai khác chưa đo.
- Điểm trọng số kết hợp (w1, w2, w3) chỉnh tay theo từng tập (mục 4), không có cách chọn chung.
- Chi phí train rất lớn (hàng chục đến gần trăm GPU A100/A800), nhóm không thể tự fine-tune lại theo cách của bài.

## 7. Áp dụng vào ULex

### 7.1. Phần được dùng

Chỉ dùng chức năng dense của mô hình đã train sẵn, không train lại.

| Bước | Module | Việc làm |
| --- | --- | --- |
| Nạp tài liệu | `ingest` | Tách điều theo dòng "Điều N.", gọi bge-m3 tạo vector cho từng điều. Tạo xong toàn bộ vector mới ghi `articles` trong một transaction (module.md, mục ingest) |
| Lưu | `notebook` | Cột `articles.embedding VECTOR(1024) NOT NULL` |
| Tìm | `retrieval` | Tạo vector cho câu hỏi, quét toàn bộ điều trong sổ bằng `ORDER BY a.embedding <=> %(vec)s LIMIT %(k)s`, điểm `1 - (a.embedding <=> %(vec)s)` |
| Hỏi đáp | `qa` | Bước 2: tìm 8 điều gần nhất, bằng câu hỏi gốc và các ý đã tách (quy tắc 5). Lượt tìm lại dùng câu do Gemini viết lại, tối đa hai lượt (quy tắc 6) |

Cấu hình và lý do:

- `--pooling cls`: đúng với bài, vector dense là hidden state của `[CLS]` (`e = norm(H[0])`, mục 3.2). Dùng mean pooling sẽ lệch với cách mô hình được train.
- Cosine: pgvector `<=>` là khoảng cách cosine, nên `1 - khoảng cách` là cosine similarity. Với vector đã chuẩn hoá, cosine bằng tích vô hướng, đúng `s_dense = <e_p, e_q>` của bài. Vì cosine không phụ thuộc độ dài vector, thứ hạng không đổi dù vector trả về đã chuẩn hoá hay chưa.
- Ngữ cảnh: lệnh chạy `-c 8192 -b 8192 -ub 8192` khớp giới hạn 8.192 token của bài, đủ cho hầu hết một điều luật. Điều dài hơn 8.192 token thì bài thừa nhận chưa khảo sát (Limitations).
- Không index HNSW: mỗi sổ chỉ vài nghìn điều, quét hết là đủ (CLAUDE.md). Kết quả là tìm chính xác, không sai số do ANN.
- Chạy CPU trên máy dev (`-ngl 0`), GGUF Q8_0 (`gpustack/bge-m3-GGUF:Q8_0`), gọi qua `EMBED_URL`. Tài liệu thiết kế chưa ghi endpoint cụ thể.
- Bộ tìm kiếm giữ cố định cho mọi cấu hình ablation, kể cả Baseline InstructRAG-ICL nhận cùng 8 điều do bge-m3 tìm (tieu-chi-danh-gia.md mục 3.5, 3.6). Vì vậy chênh lệch giữa các cấu hình không đến từ retrieval.

Lý do chọn bge-m3, dựa trên bài:

- Có tiếng Việt và dense đứng đầu baseline ở MKQA `vi` (76.6 R@100, Table 2).
- Một mô hình nhận được cả câu hỏi ngắn lẫn điều luật dài.
- Có bản GGUF chạy được bằng `llama-server`, đúng kiến trúc gọi mô hình qua HTTP của ULex.

### 7.2. Phần không dùng và vì sao

| Thành phần của bài | Lý do không dùng |
| --- | --- |
| Sparse / lexical (`W_lex`) | `llama-server` với `--pooling cls` chỉ trả vector dense (tim-kiem-bge-m3-va-bm25.md). Khớp từ, nếu làm, dùng BM25 (`pg_textsearch`), là việc "nếu còn thời gian" và cắt đầu tiên khi trễ |
| Multi-vector (`W_mul`) | Cần lưu vector của mọi token, tốn bộ nhớ; bài cũng chỉ dùng nó để xếp lại vì nặng (mục 4.1). Ngoài phạm vi thiết kế |
| Hybrid `s_rank` | Cần sparse hoặc multi-vector. Nếu thêm BM25 thì ghép kết quả hai cách, nhưng thiết kế chưa chốt công thức |
| MCLS | Dùng khi văn bản dài và mô hình chưa fine-tune văn bản dài. bge-m3 đã fine-tune với MultiLongDoc, và đơn vị của ULex là một điều luật |
| Train lại embedding | Chi phí của bài rất lớn; ULex chỉ train Qwen (QLoRA), "thêm luật mới không cần train lại Qwen" và cũng không train lại bge-m3 |

### 7.3. Rủi ro và cách kiểm

- Bài không có số Việt-Việt và không có số cho miền luật Việt. Chất lượng tìm trong ULex phải tự đo bằng chỉ số "tìm đủ điều" trên 200 câu ALQAC 2025 (tieu-chi-danh-gia.md mục 3.3, 3.5).
- Dense dễ lẫn các điều gần giống nhau và kém với số hiệu luật (tim-kiem-bge-m3-va-bm25.md). Bằng chứng gián tiếp: ở MLDR, sparse và BM25 hơn dense (Table 3). Khi phân tích câu sai, nhóm "tìm sót" (tieu-chi-danh-gia.md mục 3.5) là nơi kiểm rủi ro này.
- Lượng tử hoá Q8_0 chưa được bài đánh giá. Điểm trong báo cáo của nhóm phải ghi rõ là đo trên bản GGUF.
- bge-m3 chạy CPU, tạo vector cho cả văn bản luật có thể chậm khi nạp. Thời gian này nên ghi trong phần đo vận hành (tieu-chi-danh-gia.md mục 4).
