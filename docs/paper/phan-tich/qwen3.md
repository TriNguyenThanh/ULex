# Qwen3 Technical Report

| Mục | Nội dung |
| --- | --- |
| Tác giả | Qwen Team (Alibaba). Mục 6 của bài liệt kê Core Contributors và Contributors, đứng đầu là An Yang, Anfeng Li, Baosong Yang |
| Nơi công bố | Báo cáo kỹ thuật trên arXiv, không qua bình duyệt |
| Bản PDF | `docs/paper/qwen3-technical-report.pdf` = arXiv 2505.09388v1 (14/05/2025, trang bìa ghi 2025-05-15) |
| Code | https://github.com/QwenLM/Qwen3, trọng số trên https://huggingface.co/Qwen và ModelScope |
| Giấy phép mô hình | Apache 2.0 cho mọi mô hình Qwen3 (Abstract) |
| Vai trò trong ULex | Qwen3-1.7B là mô hình chấm `ISREL` và `ISSUP`, fine-tune bằng QLoRA, chạy GGUF Q8_0 trên `llama-server`, luôn tắt thinking mode |

## 1. Bài toán giải quyết

- Trước Qwen3, người dùng phải chọn giữa mô hình chat (ví dụ Qwen2.5, GPT-4o) và mô hình suy luận riêng (ví dụ QwQ-32B). Hai loại là hai mô hình khác nhau (Abstract, mục 1).
- Qwen3 muốn gộp hai chế độ vào một mô hình:
  - thinking mode: suy luận nhiều bước, sinh chuỗi suy nghĩ dài;
  - non-thinking mode: trả lời nhanh, không sinh suy nghĩ.
- Cho người dùng đặt thinking budget để cân bằng độ trễ và chất lượng (mục 1, 4.3).
- Giảm chi phí làm mô hình nhỏ bằng cách chưng cất từ mô hình lớn, thay vì chạy đủ 4 giai đoạn post-training cho từng cỡ (mục 4, 4.5).
- Mở rộng hỗ trợ đa ngôn ngữ từ 29 lên 119 ngôn ngữ và phương ngữ so với Qwen2.5 (Abstract, mục 3.1).

## 2. Công nghệ sử dụng

### 2.1. Kiến trúc (mục 2)

- 6 mô hình dense: 0.6B, 1.7B, 4B, 8B, 14B, 32B. 2 mô hình MoE: Qwen3-30B-A3B, Qwen3-235B-A22B (22B tham số kích hoạt).
- Dense giống Qwen2.5: Grouped Query Attention (GQA), SwiGLU, RoPE, RMSNorm pre-normalization.
- Thay đổi so với Qwen2: bỏ QKV-bias, thêm QK-Norm để train ổn định.
- MoE: 128 expert, kích hoạt 8 expert mỗi token, fine-grained expert segmentation, không có shared expert, dùng global-batch load balancing loss.

### 2.2. Cấu hình mô hình (Table 1, Table 2)

| Mô hình | Số lớp | Head (Q / KV) | Tie Embedding | Độ dài ngữ cảnh |
| --- | --- | --- | --- | --- |
| Qwen3-0.6B | 28 | 16 / 8 | Có | 32K |
| **Qwen3-1.7B** | **28** | **16 / 8** | **Có** | **32K** |
| Qwen3-4B | 36 | 32 / 8 | Có | 128K |
| Qwen3-8B | 36 | 32 / 8 | Không | 128K |
| Qwen3-14B | 40 | 40 / 8 | Không | 128K |
| Qwen3-32B | 64 | 64 / 8 | Không | 128K |
| Qwen3-30B-A3B (MoE) | 48 | 32 / 4 | 128 / 8 expert | 128K |
| Qwen3-235B-A22B (MoE) | 94 | 64 / 4 | 128 / 8 expert | 128K |

Bài không nêu hidden size, số tham số không tính embedding hay kích thước FFN của từng mô hình.

### 2.3. Tokenizer và ngôn ngữ

- Tokenizer của Qwen: byte-level BPE (BBPE), từ vựng 151.669 token (mục 2).
- 119 ngôn ngữ và phương ngữ trong dữ liệu pre-train (mục 3.1). Bài không liệt kê đủ 119 ngôn ngữ.
- Tiếng Việt có mặt: có bảng điểm riêng cho tiếng Việt (Table 33); `vi` nằm trong INCLUDE, MT-AIME2024, PolyMath, MLogiQA (Table 10); `vie_Latn` nằm trong nhóm Austroasiatic của Belebele (Table 36).
- `vi` không có trong Multi-IF và MMMLU (Table 10).

### 2.4. Phần cứng

- Bài không nêu loại GPU hay số GPU dùng để train.
- Chỉ có một con số tính toán: on-policy distillation cho Qwen3-8B tốn 1.800 GPU hours, RL trực tiếp tốn 17.920 GPU hours (Table 21).

## 3. Pipeline xử lý

### Pipeline bằng lời

Bài mô tả cách nhóm Qwen tạo ra cả họ mô hình Qwen3, từ 0.6B tới 235B.

**Giai đoạn 1, đọc (pre-training), chung cho mọi mô hình:**

1. Đọc rộng: hơn 30 nghìn tỉ token, 119 ngôn ngữ, chuỗi dài 4.096.
2. Đọc sâu: khoảng 5 nghìn tỉ token chọn lọc, tăng toán, code, suy luận.
3. Đọc dài: hàng trăm tỉ token, chuỗi dài 32.768.

**Giai đoạn 2, dạy cách trả lời (post-training):**

- **Mô hình lớn** (235B, 32B) qua 4 bước:
  1. học viết lời giải dài từng bước;
  2. học tăng cường trên bài toán có đáp án kiểm được;
  3. gộp hai chế độ "nghĩ" và "không nghĩ" vào một mô hình;
  4. học tăng cường cho hơn 20 loại việc chung.
- **Mô hình nhỏ** (trong đó có 1.7B) không qua 4 bước trên. Chúng học lại từ mô hình lớn (distillation): trước bắt chước câu trả lời của thầy, sau tự trả lời rồi chỉnh cho phân phối xác suất giống thầy. Cách này tốn khoảng 1/10 chi phí.

**Chế độ nghĩ.** Bật thì mô hình viết suy nghĩ trong khối `<think>` trước khi trả lời. Tắt thì khối này rỗng và mô hình trả lời ngay.

ULex dùng Qwen3-1.7B làm mô hình chấm, **tắt** chế độ nghĩ vì chỉ cần trả lời Có/Không và cần nhanh. Bản gốc là cấu hình `qwen-base`; bản train thêm bằng QLoRA là cấu hình `qwen`.

```mermaid
flowchart TD
  subgraph PRE["Pre-training, mọi mô hình"]
    S1["S1 General: hơn 30T token<br/>chuỗi 4.096, 119 ngôn ngữ"] --> S2["S2 Reasoning: ~5T token chất lượng cao<br/>tăng STEM, code, suy luận, dữ liệu tổng hợp; chuỗi 4.096"]
    S2 --> S3["S3 Long context: hàng trăm tỷ token<br/>chuỗi 32.768"]
  end
  subgraph BIG["Post-training mô hình lớn: 235B-A22B, 32B"]
    P1["Stage 1: Long-CoT Cold Start"] --> P2["Stage 2: Reasoning RL"]
    P2 --> P3["Stage 3: Thinking Mode Fusion"]
    P3 --> P4["Stage 4: General RL"]
  end
  subgraph SMALL["Mô hình nhỏ: 0.6B, 1.7B, 4B, 8B, 14B, 30B-A3B"]
    B0["Base"] --> D1["Strong-to-Weak Distillation<br/>off-policy rồi on-policy"]
  end
  S3 --> P1
  S3 --> B0
  P4 -.->|teacher| D1
```

### 3.1. Pre-training 3 giai đoạn (mục 3.2)

- S1: hơn 30T token, chuỗi 4.096, học ngôn ngữ và kiến thức chung.
- S2: khoảng 5T token chất lượng cao, tăng tỷ lệ STEM, code, suy luận, dữ liệu tổng hợp; learning rate giảm nhanh hơn.
- S3: hàng trăm tỷ token, chuỗi 32.768. 75% văn bản dài 16.384-32.768 token, 25% dài 4.096-16.384. Tăng tần số gốc RoPE từ 10.000 lên 1.000.000 (ABF). Lúc suy luận dùng YaRN và Dual Chunk Attention để tăng độ dài 4 lần.
- Dùng scaling law để chọn learning rate và batch size cho từng mô hình.

### 3.2. Post-training 4 giai đoạn cho mô hình lớn (mục 4.1-4.4)

1. **Long-CoT Cold Start**: dữ liệu toán, code, suy luận logic, STEM có đáp án kiểm được. Qwen2.5-72B-Instruct lọc câu hỏi khó kiểm hoặc trả lời được không cần CoT. QwQ-32B sinh N lời giải, lọc theo 6 tiêu chí (sai đáp án, lặp, đoán mò, suy nghĩ không khớp tóm tắt, trộn ngôn ngữ, gần giống tập validation). Chỉ train ít mẫu, ít bước.
2. **Reasoning RL**: 3.995 cặp query-verifier, thuật toán GRPO. AIME'24 của 235B tăng từ 70,1 lên 85,1 sau 170 bước RL.
3. **Thinking Mode Fusion**: SFT tiếp trên mô hình sau RL với dữ liệu trộn hai chế độ. Dữ liệu thinking sinh bằng rejection sampling từ chính mô hình Stage 2. Dữ liệu non-thinking gồm code, toán, làm theo chỉ dẫn, đa ngôn ngữ, viết sáng tạo, hỏi đáp, đóng vai; tăng tỷ lệ bài dịch để giúp ngôn ngữ ít tài nguyên.
4. **General RL**: hệ thống reward cho hơn 20 tác vụ: làm theo chỉ dẫn, làm đúng định dạng (`/think`, `/no_think`, thẻ `<think>`), hợp ý người dùng, agent, tình huống chuyên biệt như RAG (thưởng khi trả lời đúng ngữ cảnh, giảm ảo giác). Ba loại reward: theo luật, mô hình chấm có đáp án mẫu (Qwen2.5-72B-Instruct), reward model không cần đáp án mẫu.

### 3.3. Strong-to-Weak Distillation cho mô hình nhỏ (mục 4.5)

- Áp dụng cho 0.6B, 1.7B, 4B, 8B, 14B và 30B-A3B. Qwen3-1.7B đi theo đường này, không qua 4 giai đoạn trên.
- Off-policy: học output của teacher ở cả `/think` và `/no_think`, để có khả năng suy luận cơ bản và chuyển chế độ.
- On-policy: student tự sinh câu trả lời ở một trong hai chế độ, rồi khớp logits với teacher (Qwen3-32B hoặc Qwen3-235B-A22B) bằng cách giảm KL divergence.
- Tác giả cho rằng cách này cho Pass@1 và Pass@64 tốt hơn, chỉ tốn 1/10 GPU hours so với 4 giai đoạn (mục 4, Table 21 trên 8B).
- Bài không nêu số mẫu, số bước hay tỷ lệ ngôn ngữ của dữ liệu chưng cất cho 1.7B.

### 3.4. Bật, tắt thinking (Table 9, mục 4.3)

- Chat template dạng ChatML (`<|im_start|>`, `<|im_end|>`).
- Thêm cờ `/think` hoặc `/no_think` vào câu người dùng hoặc system message. Mặc định là thinking, nên `/think` có thể bỏ.
- Ở non-thinking, câu trả lời vẫn có khối suy nghĩ rỗng `<think>\n\n</think>`. Nhà phát triển có thể chặn suy nghĩ bằng cách ghép sẵn khối rỗng này vào template.
- Tokenizer Hugging Face có tham số `enable_thinking=False` để tắt thinking ngay trong chat template.
- Hội thoại nhiều lượt: mô hình theo cờ gặp sau cùng.

### 3.5. Thinking budget (mục 4.3, 4.7)

- Khi suy nghĩ đạt ngưỡng token người dùng đặt, hệ thống dừng và chèn câu: "Considering the limited time by the user, I have to give the solution based on the thinking directly now.\n</think>.\n\n". Mô hình viết câu trả lời từ phần đã nghĩ.
- Khả năng này không được train riêng, tự xuất hiện sau Thinking Mode Fusion.
- Figure 2: điểm của Qwen3-235B-A22B tăng đều khi tăng budget. Bài chỉ đo trên 235B.

## 4. Bộ dữ liệu

| Loại | Nội dung trong bài | Nguồn |
| --- | --- | --- |
| Pre-train | Khoảng 36T token, 119 ngôn ngữ và phương ngữ; code, STEM, suy luận, sách, văn bản đa ngôn ngữ, dữ liệu tổng hợp | Mục 3.1 |
| Pre-train bổ sung | Qwen2.5-VL đọc chữ từ tài liệu dạng PDF, Qwen2.5 sửa lại; Qwen2.5, Qwen2.5-Math, Qwen2.5-Coder sinh hàng nghìn tỷ token tổng hợp | Mục 3.1 |
| Gán nhãn dữ liệu | Hệ thống gán nhãn đa ngôn ngữ trên hơn 30T token (giá trị giáo dục, lĩnh vực, an toàn); trộn dữ liệu ở mức từng mẫu | Mục 3.1 |
| Cold start | Toán, code, logic, STEM có đáp án kiểm được; bài không nêu số mẫu | Mục 4.1 |
| Reasoning RL | 3.995 cặp query-verifier | Mục 4.2 |
| Fusion, General RL | Không nêu số mẫu; hơn 20 tác vụ có reward riêng | Mục 4.3, 4.4 |
| Tỷ lệ tiếng Việt trong dữ liệu | Bài không nêu | - |

Benchmark đánh giá chính:

| Nhóm | Benchmark | Có tiếng Việt |
| --- | --- | --- |
| Base, chung | MMLU, MMLU-Pro, MMLU-Redux, BBH, SuperGPQA | Không |
| Base, toán và code | GPQA, GSM8K, MATH, EvalPlus, MultiPL-E, MBPP, CRUX-O | Không |
| Base, đa ngôn ngữ | MGSM, MMMLU, INCLUDE | Bài không tách điểm theo ngôn ngữ |
| Post-trained, chung và alignment | MMLU-Redux, GPQA-Diamond, C-Eval, LiveBench, IFEval, Arena-Hard, AlignBench, Creative Writing v3, WritingBench | Không |
| Post-trained, đa ngôn ngữ (Table 10) | Multi-IF (8), INCLUDE (44), MMMLU (14), MT-AIME2024 (55), PolyMath (18), MLogiQA (10) | Có ở INCLUDE, MT-AIME2024, PolyMath, MLogiQA |
| Hiểu văn bản | Belebele, 80 ngôn ngữ (bỏ 42 ngôn ngữ "unoptimized") | Có (`vie_Latn`) |
| Ngữ cảnh dài | RULER | Không |
| Nội bộ, không công bố | CounterFactQA, LengthCtrl, ThinkFollow, ToolUse | - |

INCLUDE và MMMLU chỉ lấy 10% dữ liệu gốc để đánh giá nhanh (mục 4.6).

## 5. Kết quả và điểm số

### 5.1. Mô hình Base (Table 8)

| Benchmark | Qwen2.5-0.5B | Qwen3-0.6B | Gemma-3-1B | Qwen2.5-1.5B | **Qwen3-1.7B** |
| --- | --- | --- | --- | --- | --- |
| MMLU | 47,50 | 52,81 | 26,26 | 60,90 | **62,63** |
| MMLU-Pro | 15,69 | 24,74 | 9,72 | 28,53 | **36,76** |
| BBH | 20,30 | 41,47 | 28,13 | 45,10 | **54,47** |
| GSM8K | 41,62 | 59,59 | 2,20 | 68,54 | **75,44** |
| EvalPlus | 31,85 | 36,23 | 8,98 | 44,80 | **52,70** |
| MGSM | 12,07 | 30,99 | 1,74 | 32,82 | **50,71** |
| MMMLU | 31,53 | 50,16 | 26,57 | 60,27 | **63,27** |
| INCLUDE | 24,74 | 34,26 | 25,62 | 39,55 | **45,57** |

### 5.2. Mô hình post-trained, thinking (Table 19)

| Benchmark | DeepSeek-R1-Distill-Qwen-1.5B | DeepSeek-R1-Distill-Llama-8B | Qwen3-0.6B | **Qwen3-1.7B** |
| --- | --- | --- | --- | --- |
| MMLU-Redux | 45,4 | 66,4 | 55,6 | **73,9** |
| IFEval strict prompt | 39,9 | 59,0 | 59,2 | **72,5** |
| MATH-500 | 83,9 | 89,1 | 77,6 | **93,4** |
| AutoLogi | 19,1 | 63,4 | 61,6 | **83,2** |
| INCLUDE | 21,9 | 34,5 | 35,9 | **51,8** |
| MMMLU 14 ngôn ngữ | 27,3 | 40,1 | 43,1 | **59,1** |
| MLogiQA | 29,0 | 32,8 | 40,9 | **56,0** |

### 5.3. Mô hình post-trained, non-thinking (Table 20)

| Benchmark | Gemma-3-1B-IT | Phi-4-mini (3.8B) | Qwen2.5-1.5B-Instruct | Qwen2.5-3B-Instruct | Qwen3-0.6B | **Qwen3-1.7B** |
| --- | --- | --- | --- | --- | --- | --- |
| MMLU-Redux | 33,3 | 67,9 | 50,7 | 64,4 | 44,6 | **64,4** |
| C-Eval | 28,5 | 40,0 | 53,3 | 68,2 | 42,6 | **61,0** |
| IFEval strict prompt | 54,5 | 68,6 | 42,5 | 58,2 | 54,5 | **68,2** |
| AutoLogi | 16,4 | 28,8 | 22,5 | 29,9 | 37,4 | **59,8** |
| BFCL v3 | 16,3 | 31,3 | 47,8 | 50,4 | 44,1 | **52,2** |
| INCLUDE | 32,7 | 43,8 | 33,1 | 43,8 | 34,4 | **42,6** |
| MMMLU 14 ngôn ngữ | 32,5 | 51,4 | 40,4 | 51,8 | 37,1 | **48,3** |
| MLogiQA | 31,8 | 39,5 | 40,9 | 39,5 | 37,3 | **41,1** |

### 5.4. Tiếng Việt (Table 33) và Belebele (Table 37)

| Mô hình | Chế độ | MLogiQA | INCLUDE | MT-AIME24 | PolyMath | Trung bình |
| --- | --- | --- | --- | --- | --- | --- |
| Qwen3-4B | Thinking | 68,8 | 63,6 | 60,0 | 42,2 | 58,6 |
| **Qwen3-1.7B** | Thinking | 52,5 | 61,8 | 30,0 | 26,9 | 42,8 |
| Qwen3-0.6B | Thinking | 33,8 | 38,2 | 6,7 | 9,8 | 22,1 |
| Qwen3-4B | Non-thinking | 48,8 | 65,5 | 20,0 | 19,0 | 38,3 |
| **Qwen3-1.7B** | Non-thinking | 36,2 | 60,0 | 3,3 | 10,9 | 27,6 |
| Qwen3-0.6B | Non-thinking | 30,0 | 36,4 | 3,3 | 3,9 | 18,4 |

Belebele, cột Austroasiatic (gồm `vie_Latn` và `khm_Khmr`, Table 36-37): Qwen3-1.7B thinking 63,5, non-thinking 54,0; Qwen2.5-1.5B-Instruct 42,0; Gemma-3-1B-IT 33,0. Bài không tách riêng điểm tiếng Việt trên Belebele.

### 5.5. Nhận xét

- Qwen3-1.7B hơn rõ các mô hình 1-1.5B cùng cỡ ở cả Base và post-trained.
- Ở non-thinking, 1.7B chỉ ngang hoặc kém Qwen2.5-3B-Instruct và Phi-4-mini ở một số mục kiến thức (C-Eval 61,0 so với 68,2; MMMLU 48,3 so với 51,8).
- Với tiếng Việt, INCLUDE (kiến thức vùng) gần như không giảm khi tắt thinking (61,8 xuống 60,0). Mục giảm mạnh là toán và logic (MT-AIME24 30,0 xuống 3,3; MLogiQA 52,5 xuống 36,2).
- Tác vụ chấm Có/Không của ULex gần với đọc hiểu và suy luận ngắn hơn là toán nhiều bước, nhưng bài không có benchmark NLI hay luật để kiểm chứng điều này.

## 6. Hạn chế

### 6.1. Tác giả tự nêu

- Thinking mode làm giảm nhẹ điểm ngữ cảnh dài: tác giả đoán suy nghĩ không giúp, thậm chí cản việc tìm thông tin (mục A.1.1, Table 23). Hứa cải thiện ở bản sau.
- Sau Thinking Mode Fusion và General RL, điểm thinking ở bài khó giảm: AIME'24 83,8 xuống 81,4, LiveCodeBench v5 68,4 xuống 65,7 trên Qwen3-32B. Tác giả chấp nhận đánh đổi để mô hình đa năng hơn (Table 22, mục 4.7).
- Sau Stage 3, ThinkFollow chỉ 88,7, mô hình "vẫn thỉnh thoảng sai" khi chuyển chế độ; Stage 4 nâng lên 98,9 (Table 22, đo trên 32B).
- Chưa thử thinking budget vượt 32K token; để làm sau (mục 4.7).
- Hướng tới: dữ liệu pre-train tốt hơn, nén mô hình, ngữ cảnh cực dài, RL cho agent (mục 5).

### 6.2. Nhóm nhận thấy

- Báo cáo kỹ thuật không qua bình duyệt. Kết quả do chính nhóm phát triển tự chạy, có 4 benchmark nội bộ không công bố (mục 4.7).
- Dữ liệu train không công bố. Không biết tỷ lệ tiếng Việt, càng không biết có văn bản luật Việt Nam hay không (mục 3.1 chỉ nêu tổng 36T token và 119 ngôn ngữ).
- Không có benchmark luật, NLI hay kiểm chứng trích dẫn. Điểm tiếng Việt chỉ có 4 benchmark, và INCLUDE chỉ dùng 10% dữ liệu (mục 4.6). MT-AIME24 có 30 câu mỗi năm (mục 4.6), nên điểm 3,3 ứng với rất ít câu đúng.
- Bằng chứng ở mô hình nhỏ yếu: ablation các stage chỉ làm trên 32B (Table 22), so sánh chưng cất chỉ trên 8B (Table 21), thinking budget chỉ trên 235B (Figure 2). Không có số liệu riêng cho quá trình chưng cất 1.7B.
- Qwen3-1.7B non-thinking chỉ đạt trung bình 27,6 trên bộ tiếng Việt (Table 33), kém xa 4B (38,3) và 235B (54,4). Dùng nguyên bản để chấm luật tiếng Việt khó tin cậy; đây là lý do ULex phải fine-tune.
- Mọi điểm đo ở bản gốc độ chính xác đầy đủ; bài không báo kết quả lượng tử hoá. Ảnh hưởng của GGUF Q8_0 phải tự đo.
- Non-thinking được đánh giá với temperature 0,7, top-p 0,8, top-k 20, presence penalty 1,5 (mục 4.6). ULex dùng temperature 0, nên điểm trong bài không áp thẳng được.
- Belebele bỏ 42 ngôn ngữ "unoptimized" do tác giả tự chọn (mục A.1.2), dễ làm điểm đa ngôn ngữ đẹp hơn thực tế.
- Mô hình so sánh với 1.7B chỉ gồm DeepSeek-R1-Distill, Gemma-3-1B-IT, Phi-4-mini và Qwen2.5 (mục 4.6), không có mô hình tiếng Việt chuyên biệt.

## 7. Áp dụng vào ULex

### 7.1. Phần được dùng

| Phần của bài | Dùng ở ULex |
| --- | --- |
| Qwen3-1.7B post-trained | Bản cài đặt `Judge` trong module `qa` (`is_relevant` cho `ISREL`, `is_supported` cho `ISSUP`), gọi qua `ulex.platform.llamacpp` tới `llama-server :8080` |
| Qwen3-1.7B chưa train | `JUDGE=qwen-base`, cấu hình B và B2 của ablation |
| Qwen3-1.7B sau QLoRA | `JUDGE=qwen`, cấu hình C và Full (sản phẩm chính) |
| Non-thinking mode, `enable_thinking=False` (Table 9) | `chat_template_kwargs: {"enable_thinking": false}` trong mọi lời gọi Qwen |
| Apache 2.0 | Cho phép fine-tune và chạy cục bộ |

Lưu ý tên gọi: `qwen-base` trong ULex là Qwen3-1.7B post-trained chưa fine-tune (file `Qwen/Qwen3-1.7B-GGUF`), không phải `Qwen3-1.7B-Base` của bài. Điểm tham chiếu cho B, B2 là Table 19-20, không phải Table 8. Báo cáo cần ghi rõ checkpoint QLoRA xuất phát.

### 7.2. Vì sao chọn 1.7B

- Máy dev là GTX 1650 4GB, Qwen chạy GPU (`-ngl 99`), bge-m3 chạy CPU. Bài không nêu dung lượng; nhóm ước lượng Q8_0 tốn khoảng 1 byte mỗi tham số, tức cỡ 2 GB cho 1.7B. 4B (36 lớp) sẽ sát hoặc vượt 4GB. Dung lượng GGUF và VRAM đỉnh phải đo thật (tieu-chi-danh-gia.md mục 4).
- 1.7B hơn hẳn 0.6B về tiếng Việt: 27,6 so với 18,4 ở non-thinking (Table 33); INCLUDE tiếng Việt 60,0 so với 36,4.
- Phục vụ giả thuyết M1: mô hình nhỏ train riêng chấm đúng hơn và nhẹ hơn Llama-3-8B fp16 của InstructRAG (thiet-ke.md mục 6). Tham số và VRAM là cột bắt buộc trong bảng ablation.
- QLoRA 1.7B vừa với Kaggle, train được 3 seed trong lịch 5-7/1.

### 7.3. Vì sao tắt thinking

- Đầu ra chỉ cần JSON `{"result": true/false}` theo `json_schema`. Khối `<think>` dài sẽ tăng độ trễ cho mỗi lần chấm. Mỗi câu hỏi có tới 8 lần `ISREL` và một lần `ISSUP` cho mỗi câu trả lời, nhân tối đa hai lượt tìm.
- Tác giả tự nhận thinking không giúp, có khi cản tác vụ tìm thông tin (mục A.1.1). Chấm điều luật gần với đọc hiểu hơn toán nhiều bước; INCLUDE tiếng Việt gần như không giảm khi tắt thinking (Table 33).
- Dùng tham số template thay vì cờ `/no_think`: template ghép sẵn khối `<think></think>` rỗng nên chắc chắn không suy nghĩ; cờ mềm phụ thuộc vào việc mô hình nghe lời, và bài chỉ đo ThinkFollow trên 32B.
- Quy tắc 8 của `CLAUDE.md`: prompt chấm lúc chạy phải giống hệt lúc train. Dữ liệu QLoRA cần render bằng cùng chat template với `enable_thinking=False`, để có đúng khối `<think>` rỗng như khi `llama-server` chạy.
- ULex không có bằng chứng thinking giúp chấm Có/Không; nếu muốn thử thì phải là một cấu hình đo riêng, thiết kế hiện không có.

### 7.4. Cấu hình chạy

- Dev: `llama-server -hf Qwen/Qwen3-1.7B-GGUF:Q8_0 --port 8080 -ngl 99 -c 4096 -np 1` (`CLAUDE.md`).
- Lời gọi: `POST /v1/chat/completions`, `temperature: 0`, `enable_thinking: false`, `response_format` dạng `json_schema` boolean (module.md, mục platform).
- Ngữ cảnh 4.096 token dù mô hình hỗ trợ 32K (Table 1). Điều luật quá dài thì cắt theo khoản cho vừa.
- Bản train: QLoRA trên Kaggle, khoảng 2.000 mẫu Có/Không (`ISREL` từ VLSP 2025 NLI, `ISSUP` từ ViLegalNLI), 3 seed. Gộp LoRA, xuất GGUF, đánh giá trên chính bản GGUF (module.md, mục training).
- Dữ liệu train chỉ cho dùng phi thương mại nên không công khai trọng số, dù Apache 2.0 cho phép phát hành mô hình gốc.
- Dự phòng: máy không chạy nổi Qwen thì xuất cặp cần chấm ra JSONL, chấm theo lô trên Kaggle. Qwen hỏng thì người vận hành đổi sang `JUDGE=gemini`; lỗi Qwen là lỗi, không đổi thành `refused`.
- Đo vận hành trên Kaggle T4, cùng `llama-server` GGUF Q8, báo P50/P95/P99, VRAM đỉnh, dung lượng GGUF (tieu-chi-danh-gia.md mục 4).

### 7.5. Phần không dùng

- Thinking mode, thinking budget, cờ `/think`.
- Mô hình MoE và các mô hình dense lớn hơn 1.7B.
- Ngữ cảnh dài 32K, YaRN, Dual Chunk Attention.
- Khả năng agent, gọi tool, viết văn bản: việc viết câu trả lời, tách câu hỏi, viết lại câu tìm kiếm thuộc về Gemini.
- Quy trình pre-training, RL, chưng cất của bài: nhóm chỉ fine-tune bằng QLoRA. Không dùng câu trả lời của Gemini để train Qwen (điều khoản Gemini).
- Qwen không quyết định trả lời hay từ chối; chỉ trả Có/Không, còn `decide()` viết bằng code.

### 7.6. Điểm cần ghi trong báo cáo

- Trích Table 1 cho cấu hình 1.7B, Table 20 và Table 33 (non-thinking) làm mốc năng lực trước khi train.
- Nêu rõ bài không có kết quả cho miền luật, cho NLI tiếng Việt, cho bản lượng tử hoá, và temperature trong bài khác với ULex.
- So B với C để đo tác dụng của QLoRA, không dựa vào điểm benchmark của bài.
