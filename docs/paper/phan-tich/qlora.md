# QLoRA: Efficient Finetuning of Quantized LLMs

| Mục | Nội dung |
| --- | --- |
| Tác giả | Tim Dettmers, Artidoro Pagnoni, Ari Holtzman, Luke Zettlemoyer (University of Washington) |
| Nơi công bố | NeurIPS 2023 |
| Bản PDF | `docs/paper/qlora.pdf` = arXiv 2305.14314v1 (23/05/2023), bản preprint ("Under review"). Số liệu dưới đây lấy từ bản này. |
| Code | https://github.com/artidoro/qlora, kernel CUDA trong https://github.com/TimDettmers/bitsandbytes (chú thích 2) |
| Vai trò trong ULex | Cách train Qwen3-1.7B làm mô hình chấm `ISREL` / `ISSUP` trên Kaggle, rồi gộp adapter và xuất GGUF cho `llama-server` |

## 1. Bài toán giải quyết

- Fine-tune LLM rất tốn bộ nhớ. Fine-tune 16-bit LLaMA 65B cần hơn 780 GB bộ nhớ GPU (mục 1).
- Các phương pháp lượng tử hoá trước đó chỉ dùng được khi suy luận, hỏng khi train (mục 1).
- Câu hỏi của bài: có fine-tune được mô hình đã lượng tử hoá 4-bit mà không giảm chất lượng so với 16-bit không?
- Mục tiêu cụ thể: fine-tune 65B trên một GPU 48 GB, 33B trên một GPU 24 GB, giữ chất lượng như fine-tune 16-bit đầy đủ (Abstract, mục 9).
- Bài còn dùng QLoRA để nghiên cứu instruction tuning trên hơn 1.000 mô hình, 8 tập dữ liệu, cỡ 80M đến 65B (mục 1).

## 2. Công nghệ sử dụng

| Thành phần | Chi tiết trong bài |
| --- | --- |
| 4-bit NormalFloat (NF4) | Kiểu dữ liệu 4-bit dựa trên quantile quantization của phân phối chuẩn N(0,1). Mỗi bin có kỳ vọng số giá trị bằng nhau, có điểm 0 chính xác (mục 3). 16 giá trị cụ thể ở phụ lục E. |
| Double Quantization (DQ) | Lượng tử hoá tiếp các hằng số lượng tử hoá: hằng số lớp 1 về FP8, blocksize 256. Giảm từ 0,5 xuống 0,127 bit/tham số, tức tiết kiệm 0,373 bit/tham số, khoảng 3 GB với 65B (mục 1, mục 3). |
| Paged Optimizers | Dùng NVIDIA unified memory: trạng thái optimizer tự đẩy sang RAM CPU khi GPU hết bộ nhớ, tải lại khi cập nhật. Chống đột biến bộ nhớ khi gradient checkpointing gặp chuỗi dài (mục 3). |
| LoRA | Y = XW + s·X·L1·L2, với L1 ∈ R^(h×r), L2 ∈ R^(r×o). Trọng số gốc đóng băng, chỉ train adapter (mục 2, công thức 3). |
| Kiểu dữ liệu | Lưu trữ: NF4. Tính toán: BFloat16 (mục 3). |
| Gradient checkpointing | Bắt buộc để giảm bộ nhớ activation gradient (mục 2, phụ lục G). |
| Thư viện | `bitsandbytes` (kernel CUDA 4-bit), tích hợp vào Hugging Face `transformers` (mục 1, Acknowledgements). Bài không nêu tên thư viện `peft`; "PEFT" trong bài là tên nhóm phương pháp. |
| Phần cứng | "một GPU 48 GB" cho 65B, "GPU 24 GB consumer" cho 33B (mục 1, mục 5.3, phụ lục G). Bài không nêu tên GPU cụ thể. |

Nhận xét về bộ nhớ (mục 2): với LLaMA 7B, batch 1, LoRA cỡ 0,2% trọng số gốc thì tham số LoRA chỉ 26 MB. Input gradient của LoRA là 567 MB, còn 18 MB mỗi chuỗi khi bật gradient checkpointing. Mô hình gốc 4-bit chiếm 5.048 MB. Kết luận của bài: bớt tham số LoRA gần như không tiết kiệm bộ nhớ, nên có thể gắn LoRA vào nhiều lớp.

## 3. Pipeline xử lý

### Pipeline bằng lời

Hình dung: mô hình gốc là một cuốn sách rất dày. Sách được nén nhỏ lại và khoá, không sửa. Bên cạnh có một cuốn sổ tay mỏng (LoRA) để ghi điều cần học thêm. Khi train, chỉ cuốn sổ tay được sửa.

1. **Nén mô hình gốc.** Trọng số chia thành từng khối 64 số, mỗi khối nén xuống 4-bit theo kiểu NF4. NF4 hợp với trọng số phân bố quanh 0.
2. **Nén cả phần phụ.** Mỗi khối có một hằng số để giải nén; các hằng số này cũng được nén tiếp (double quantization) để tiết kiệm thêm bộ nhớ.
3. **Gắn sổ tay.** Thêm các ma trận LoRA nhỏ vào mọi lớp linear của mô hình.
4. **Mỗi bước train:** giải nén tạm trọng số sang 16-bit để tính, cộng thêm phần của LoRA, tính sai số, rồi chỉ cập nhật LoRA. Mô hình gốc 4-bit giữ nguyên.
5. **Khi GPU đầy:** trạng thái optimizer được tạm đẩy sang RAM (paged optimizer), tránh tràn bộ nhớ.

Kết quả của bài: fine-tune được mô hình 65B trên một GPU 48 GB mà gần bằng chất lượng fine-tune 16-bit. ULex dùng cách này để train Qwen3-1.7B trên T4 của Kaggle, rồi gộp LoRA vào mô hình và xuất GGUF.

### Chi tiết

```mermaid
flowchart TD
  W["Mô hình gốc, trọng số 16/32-bit"] --> NF4["Lượng tử hoá từng block 64 trọng số sang NF4<br/>absmax về [-1, 1]"]
  NF4 --> DQ["Double Quantization:<br/>lượng tử hoá hằng số c2 sang FP8, block 256"]
  DQ --> FROZEN["Mô hình gốc 4-bit, đóng băng"]
  FROZEN --> LORA["Gắn LoRA L1, L2 (BF16)<br/>vào mọi lớp linear"]
  LORA --> FWD["Forward: mỗi lớp dequant NF4 sang BF16<br/>nhân ma trận 16-bit, cộng nhánh LoRA"]
  FWD --> BWD["Backward: tính dE/dX qua trọng số đã dequant (BF16)<br/>chỉ tính dE/dL cho adapter"]
  BWD --> OPT["Paged optimizer: cập nhật L1, L2<br/>trạng thái optimizer có thể đẩy sang RAM CPU"]
  OPT -->|"batch tiếp theo"| FWD
  OPT --> OUT["Adapter LoRA đã train<br/>mô hình gốc 4-bit không đổi"]
```

Công thức chính (mục 3, công thức 5 và 6):

- Y_BF16 = X_BF16 · doubleDequant(c1_FP32, c2_k-bit, W_NF4) + X_BF16 · L1_BF16 · L2_BF16
- doubleDequant(c1, c2, W) = dequant(dequant(c1, c2), W) = W_BF16
- Chỉ cần gradient theo adapter dE/dL_i, không cần dE/dW. Nhưng để tính dE/dL_i vẫn phải lan truyền qua W đã dequant sang BF16.
- Giá trị NF4 ước lượng bằng q_i = 1/2 · (Q_X(i/(2^k+1)) + Q_X((i+1)/(2^k+1))), Q_X là hàm quantile của N(0,1) (công thức 4). Phần âm và dương tính riêng rồi ghép để có điểm 0 chính xác.

Siêu tham số bài dùng và khuyến nghị:

| Siêu tham số | Giá trị | Nguồn |
| --- | --- | --- |
| Gắn LoRA vào | Mọi lớp linear của transformer. Chỉ gắn vào query và value thì không đạt chất lượng 16-bit | Mục 4, Figure 2; phụ lục B.2 |
| Rank r | 64 cho chatbot. Tìm trong {8, 16, 32, 64, 128, 256}: r không ảnh hưởng kết quả nếu LoRA gắn vào mọi lớp | Phụ lục A.1, Figure 4, B.2 |
| Alpha α | 16 cho chatbot (B.2); 64 cho thí nghiệm T5 (A.2). Bài giữ α cố định và dò learning rate, vì α tỷ lệ với learning rate | Phụ lục A.1, A.2, B.2 |
| Dropout | 0,1 với mô hình tới 13B, 0,05 với 33B và 65B (B.2). A.1 lại ghi 0,05 có ích cho 7B, 13B. Hai mục không khớp hoàn toàn | Phụ lục A.1, B.2 |
| Learning rate | 2e-4 cho 7B, 13B; 1e-4 cho 33B, 65B; lịch hằng số (constant) | Table 9, B.2 |
| Batch size | 16 đến 64 tuỳ cỡ mô hình và tập | Table 9 |
| Khác | Adam beta2 0,999; max grad norm 0,3; group-by-length (loss dao động) | Phụ lục B.2 |
| Loss | Cross-entropy, không RLHF. Chỉ tính loss trên phần trả lời (target) khi tập có tách instruction và response | Mục 5.1, Table 10 |

## 4. Bộ dữ liệu

Tập dùng để fine-tune (mục 5.1, phụ lục B.1):

| Tập | Loại | Kích thước |
| --- | --- | --- |
| OASST1 | Crowd-sourcing, 35 ngôn ngữ | 161.443 tin nhắn, 66.497 hội thoại; chỉ lấy câu trả lời xếp hạng cao nhất còn 9.209 mẫu |
| HH-RLHF | Sở thích người dùng (helpful, harmless) | 160.800 mẫu, chỉ giữ câu trả lời được chọn |
| FLAN v2 | Tổng hợp 1.836 tác vụ | Hơn 15M mẫu; bài dùng bản lấy mẫu con |
| Self-Instruct | Chưng cất từ GPT-3 Instruct | 82.612 |
| Alpaca | Chưng cất | 51.942 |
| Unnatural Instructions | Chưng cất | 240.670 |
| Longform | Văn bản người viết từ C4, Wikipedia, instruction sinh bởi LLM | 23.700 |
| Chip2 (OIG Laion) | Hỗn hợp | 210.289 |
| GLUE, Super-NaturalInstructions | Dùng cho so sánh với fine-tune đầy đủ (RoBERTa-large, T5) | Bài không nêu số mẫu |

Tập đánh giá:

| Tập | Chỉ số | Ghi chú |
| --- | --- | --- |
| MMLU | Accuracy 5-shot | 57 tác vụ, trắc nghiệm (mục 5.2) |
| Vicuna benchmark | Điểm GPT-4 so với ChatGPT (%), Elo | 80 prompt (mục 5.2) |
| OA benchmark | Elo | 953 câu hỏi người dùng từ tập validation OASST1 (mục 5.2) |
| GLUE | Accuracy | RoBERTa-large (Table 3) |
| Super-NaturalInstructions | RougeL | T5 80M đến 11B (Table 3) |
| Winogrande, HellaSwag, PiQA, Arc-Easy, Arc-Challenge | Mean zero-shot accuracy | So kiểu dữ liệu 4-bit (Figure 3) |
| Pile Common Crawl | Perplexity | So kiểu dữ liệu 4-bit (Table 2) |
| CrowS | Điểm thiên kiến | Table 8 |

## 5. Kết quả và điểm số

NF4 so với các kiểu 4-bit khác, Table 2 (perplexity trung bình, thấp hơn là tốt; OPT, BLOOM, LLaMA, Pythia 125M-13B):

| Kiểu dữ liệu | Mean PPL |
| --- | --- |
| Int4 | 34,34 |
| Float4 (E2M1) | 31,07 |
| Float4 (E3M0) | 29,48 |
| NFloat4 + DQ | 27,41 |

QLoRA so với fine-tune 16-bit, Table 3 (GLUE: accuracy; Super-NaturalInstructions: RougeL):

| Cách train | RoBERTa-large | T5-80M | T5-250M | T5-780M | T5-3B | T5-11B |
| --- | --- | --- | --- | --- | --- | --- |
| BF16 (full) | 88,6 | 40,1 | 42,1 | 48,0 | 54,3 | 62,0 |
| LoRA BF16 | 88,8 | 40,5 | 42,6 | 47,1 | 55,4 | 60,7 |
| QLoRA Int8 | 88,8 | 40,4 | 42,9 | 45,4 | 56,5 | 60,7 |
| QLoRA FP4 | 88,6 | 40,3 | 42,4 | 47,5 | 55,6 | 60,9 |
| QLoRA NF4 + DQ | - | 40,4 | 42,7 | 47,7 | 55,3 | 60,9 |

LLaMA 7B-65B, MMLU 5-shot, Table 4 (cột Mean là trung bình 8 cấu hình):

| Kiểu dữ liệu | 7B Alpaca | 7B FLAN v2 | 65B Alpaca | 65B FLAN v2 | Mean |
| --- | --- | --- | --- | --- | --- |
| BFloat16 (LoRA) | 38,4 | 45,6 | 61,8 | 62,5 | 53,0 |
| Float4 | 37,2 | 44,0 | 61,3 | 63,3 | 52,2 |
| NFloat4 + DQ | 39,0 | 44,5 | 61,8 | 63,9 | 53,1 |

Guanaco so với ChatGPT trên Vicuna benchmark, Table 6 (điểm GPT-4 chấm, tính theo % điểm ChatGPT, trung bình hai thứ tự):

| Mô hình | Tham số | Bit | Bộ nhớ | Mean | 95% CI |
| --- | --- | --- | --- | --- | --- |
| GPT-4 | - | - | - | 114,5% | 2,6% |
| Guanaco | 65B | 4-bit | 41 GB | 99,3% | 4,4% |
| Guanaco | 33B | 4-bit | 21 GB | 97,8% | 4,4% |
| Vicuna | 13B | 16-bit | 26 GB | 94,9% | 4,5% |
| Bard | - | - | - | 94,8% | 4,1% |
| Guanaco | 13B | 4-bit | 10 GB | 90,4% | 5,2% |
| Guanaco | 7B | 4-bit | 5 GB | 87,0% | 5,4% |
| Alpaca | 7B | 4-bit | 5 GB | 64,4% | 5,0% |

Elo (Table 7, Vicuna, người chấm): GPT-4 1176, Guanaco-65B 1023, Guanaco-7B 1010, Guanaco-33B 1009, ChatGPT-3.5 Turbo 916. Khi GPT-4 chấm thì thứ hạng đổi: Guanaco-7B còn 879, ChatGPT 966.

Bộ nhớ GPU:

- 65B: từ hơn 780 GB xuống dưới 48 GB (mục 1).
- Tổng bộ nhớ khi train, batch 1, chuỗi 512 (Figure 6): 7B 6,9 GB; 13B 11,3 GB; 33B 24,7 GB; 65B 45,0 GB. 33B không vừa 24 GB nếu không có paged optimizer (phụ lục G).
- Thời gian: Guanaco 33B dưới 12 giờ trên một GPU 24 GB; 65B khoảng 24 giờ trên một GPU chuyên dụng (mục 1, 5.3).

Kết quả khác:

- Chất lượng dữ liệu quan trọng hơn kích thước: OASST1 9k mẫu tốt hơn FLAN v2 450k mẫu trên chatbot (mục 1). Tăng số mẫu và epoch chỉ thêm 0,0-0,5 MMLU; khác tập dữ liệu chênh 1,5-8,0 MMLU (Table 11).
- Chỉ train trên target tốt hơn train cả source: MMLU trung bình 38,6 so với 37,5 (Table 10).
- MMLU cao không kéo theo chatbot tốt: FLAN v2 mạnh nhất MMLU (Table 5) nhưng yếu nhất Vicuna (Table 6).

Nhận xét: NF4 + DQ tốt hơn FP4 và Int4 nhất quán. QLoRA ngang fine-tune 16-bit trên các benchmark học thuật ở cỡ tới 3B (full) và tới 65B (so với LoRA 16-bit). Số liệu chatbot có khoảng tin cậy rộng, nhiều mô hình chồng nhau.

## 6. Hạn chế

Hạn chế tác giả tự nêu:

- Chưa chứng minh QLoRA ngang fine-tune 16-bit đầy đủ ở cỡ 33B và 65B, do chi phí (mục 8). Ở cỡ này bài chỉ so với LoRA 16-bit (Table 4).
- Chỉ đánh giá trên MMLU, Vicuna, OA; chưa chạy BigBench, RAFT, HELM (mục 8).
- Đánh giá an toàn hạn chế, chỉ có CrowS (mục 8, Table 8).
- Chưa thử độ chính xác khác như 3-bit, chưa thử phương pháp adapter khác LoRA (mục 8).
- Không đo cứng Paged Optimizers; chưa rõ khi nào paging làm chậm (mục 4).
- Chưa rõ điểm đánh đổi hiệu năng và độ chính xác của QLoRA nằm ở đâu (mục 4).
- Đánh giá bằng GPT-4 có thiên kiến thứ tự và tự ưu ái câu của mình (Elo 1348 so với 1176 của người chấm). Đồng thuận người chấm chỉ Fleiss κ = 0,42; GPT-4 với người κ = 0,25 (mục 6.2).
- Guanaco vẫn bịa khi câu hỏi hiếm, từ chối thất thường, yếu toán (mục 6.1).

Hạn chế nhóm nhận thấy khi áp vào ULex:

- Mô hình nhỏ. Decoder nhỏ nhất được fine-tune là LLaMA 7B (Table 4). Thí nghiệm fine-tune cỡ nhỏ chỉ có RoBERTa-large và T5 (Table 3). Các decoder nhỏ OPT, BLOOM, Pythia chỉ được đo sau lượng tử hoá, không fine-tune (Table 2, Figure 3). Chưa có bằng chứng trực tiếp cho decoder cỡ 1,7B như Qwen3-1.7B.
- QLoRA có thể không cần thiết về bộ nhớ. Bài khuyên tăng tham số và giảm độ chính xác khi ngân sách cố định (mục 4). Với 1,7B, trọng số 16-bit chỉ khoảng 3,4 GB (ước tính 2 byte/tham số), vừa GPU T4 16 GB. Lợi ích chính của 4-bit ở đây là còn chỗ cho batch và chuỗi dài.
- T4 không hỗ trợ bf16 gốc. Bài dùng BFloat16 làm kiểu tính toán (mục 3, B.2). Trên T4 phải dùng fp16, dễ tràn số hơn; bài không có kết quả cho fp16 compute.
- Bài toán khác. Bài nhắm instruction tuning và chatbot, đầu ra văn bản dài. ULex cần phân loại Có/Không. Bằng chứng gần nhất là GLUE với RoBERTa-large (Table 3), nhưng ô NF4 + DQ của RoBERTa để trống.
- Lượng tử hoá lần hai. Adapter được train trên trọng số NF4. Khi xuất GGUF, LoRA được gộp vào trọng số rồi lượng tử hoá Q8. Bài không đề cập gộp adapter hay xuất GGUF, nên không có bằng chứng chất lượng giữ nguyên sau bước này.
- Siêu tham số dò trên MMLU 5-shot dev (B.2) và tiếng Anh. Bài không nêu cấu hình cho tiếng Việt, cho văn bản luật hay cho tập cỡ 2.000 mẫu.
- Table 3 và Table 4 không báo số seed hay độ lệch chuẩn; chỉ Figure 2 và Figure 4 vẽ nhiều seed. Khó biết chênh 0,1-1 điểm có ý nghĩa không.

## 7. Áp dụng vào ULex

Vị trí trong hệ thống: bước train mô hình chấm trong `training/` (notebook Kaggle). Kết quả dùng cho `JUDGE=qwen` ở cấu hình C và Full (thiết kế 6.3, module `qa`).

Phần dùng:

| Thành phần của bài | Dùng ở ULex | Căn cứ trong thiết kế |
| --- | --- | --- |
| NF4 + Double Quantization | Nạp Qwen3-1.7B 4-bit khi train trên Kaggle | thiet-ke 6 (M1), module `training` |
| LoRA trên mọi lớp linear | Cấu hình khởi điểm, theo Figure 2 | Thiết kế chưa chốt lớp, rank |
| Chỉ tính loss trên phần trả lời | Loss chỉ trên phần đầu ra (kết quả Có/Không), không trên prompt | Theo Table 10; thiết kế chưa ghi |
| Paged optimizer, gradient checkpointing | Phòng tràn bộ nhớ khi điều luật dài (cắt tới 4.096 token) | module `platform` (giới hạn 4.096 token) |
| Chất lượng hơn số lượng | Khoảng 2.000 mẫu, kiểm tay 100 mẫu, loại câu trùng hoặc gần trùng với test | module `training`, tieu-chi-danh-gia 3.3 |

Quy trình dự kiến (theo `module.md` mục training và `thiet-ke.md` mục 6):

```
VLSP 2025 NLI (ISREL) + ViLegalNLI (ISSUP), ~2.000 mẫu Có/Không
  -> đóng khung bằng đúng prompt chấm của backend, tắt thinking
  -> QLoRA trên Qwen3-1.7B (Kaggle), 3 seed, vẽ loss train/val
  -> gộp LoRA vào mô hình gốc
  -> xuất GGUF Q8
  -> đánh giá accuracy, F1 trên tập test NLI bằng chính bản GGUF
  -> llama-server, backend gọi /v1/chat/completions
```

Cấu hình khởi điểm đề xuất (lấy từ bài, nhóm còn phải dò lại):

| Tham số | Giá trị | Nguồn |
| --- | --- | --- |
| Lượng tử hoá | NF4, double quantization | Mục 3 |
| Compute dtype | fp16 (T4 không có bf16); bài dùng bf16 | Nhóm chọn |
| LoRA target | Mọi lớp linear | Figure 2, B.2 |
| r / α / dropout | 64 / 16 / 0,1 | B.2 (mô hình tới 13B) |
| Learning rate | 2e-4, lịch hằng số | Table 9, B.2 |
| Max grad norm | 0,3 | B.2 |
| Seed | 3 seed, báo trung bình ± độ lệch chuẩn | tieu-chi-danh-gia 3.5 |

Ràng buộc từ thiết kế phải giữ khi train:

- Prompt chấm trong backend giống hệt lúc train, tắt chế độ suy nghĩ của Qwen3 (`CLAUDE.md` quy tắc 8). Lúc chạy backend gửi `temperature: 0`, `enable_thinking: false` và `response_format` JSON `{"result": boolean}` (module `platform`). Mẫu train cần cùng chat template và cùng dạng đầu ra này.
- Đánh giá trên bản GGUF, không trên adapter ở 4-bit (module `training`). Điều này bù cho hạn chế "lượng tử hoá lần hai" ở mục 6.
- Không dùng câu trả lời của Gemini làm dữ liệu train (`CLAUDE.md`, mục "Không làm").
- Không công khai trọng số, không đăng lại dữ liệu (module `training`); GGUF chỉ chia sẻ riêng cho giảng viên (tieu-chi-danh-gia 5.3).
- Nếu train không kịp, dùng `JUDGE=gemini` làm sản phẩm và báo cáo trung thực (thiet-ke mục 7).

Phần không dùng:

- Guanaco, OASST1, FLAN v2, Alpaca và các tập instruction tiếng Anh.
- Đánh giá chatbot bằng GPT-4, Elo, Vicuna benchmark. ULex đánh giá bằng accuracy, F1 trên NLI và chỉ số trên ALQAC 2025 (tieu-chi-danh-gia 3.5).
- Kết quả cỡ 33B, 65B và mục tiêu GPU 48 GB; ULex chỉ cần mô hình 1,7B.
- Code repo `artidoro/qlora` không bắt buộc; thiết kế không nêu thư viện train cụ thể. Thêm thư viện vào `training/` cần hỏi trước theo quy tắc dự án.
