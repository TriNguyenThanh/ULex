# Measuring and Enhancing Trustworthiness of LLMs in RAG through Grounded Attributions and Learning to Refuse

| Mục | Nội dung |
| --- | --- |
| Tác giả | Maojia Song, Shang Hong Sim (đồng tác giả chính), Rishabh Bhardwaj, Hai Leong Chieu, Navonil Majumder, Soujanya Poria. SUTD và DSO National Laboratories (Singapore) |
| Nơi công bố | ICLR 2025 |
| Bản PDF | `docs/paper/trust-align.pdf`, arXiv 2409.11242v4 (24/04/2025) |
| Code | https://github.com/declare-lab/trust-align. Repo không ghi giấy phép: ULex chỉ lấy ý tưởng, không chép code |
| Vai trò trong ULex | Ý tưởng từ chối có căn cứ và trích dẫn có kiểm chứng; cách định nghĩa, đo từ chối đúng/nhầm và chất lượng trích dẫn |

## 1. Bài toán giải quyết

- Trong RAG, LLM phải trả lời chỉ bằng tài liệu được đưa vào, không dùng kiến thức trong tham số. Mỗi câu phát biểu phải có trích dẫn `[1][2]` trỏ về tài liệu. Tài liệu không đủ thì phải từ chối bằng một câu cố định (mục 2.1).
- Chỉ số cũ (Gao et al., 2023b) đo cả hệ RAG, lẫn ảnh hưởng của retriever với LLM. Chỉ số cũ cũng không tính hành vi từ chối, và thưởng cho mô hình trả lời đúng nhờ kiến thức riêng dù tài liệu không có ("recall gamification", mục 3).
- Tác giả định nghĩa 5 loại hallucination trong RAG (mục 2.3): Inaccurate Answer, Over-Responsiveness (trả lời câu đáng lẽ phải từ chối), Excessive Refusal (từ chối câu trả lời được), Overcitation (trích thừa), Improper Citation (trích không đỡ được câu).
- Hai đóng góp: (1) TRUST-SCORE, chỉ số đo độ tin cậy của riêng LLM trong RAG; (2) TRUST-ALIGN, tạo 19K cặp ưu tiên rồi căn chỉnh bằng DPO.
- Bài cho thấy prompting (kể cả GPT-4, Claude-3.5-Sonnet) không dạy được từ chối ổn định: mô hình hoặc gần như không bao giờ từ chối, hoặc từ chối tràn lan (Phụ lục F.4).

## 2. Công nghệ sử dụng

| Thành phần | Chi tiết trong bài |
| --- | --- |
| Mô hình được căn chỉnh | LLaMA-2-7b, LLaMA-2-13b, LLaMA-3.2-1b, LLaMA-3.2-3b, LLaMA-3-8b; Qwen-2.5-0.5b/1.5b/3b/7b; Phi3.5-mini. Đều là bản instruct/chat |
| Mô hình đóng để so sánh | GPT-3.5, GPT-4, GPT-4o, Claude-3.5-Sonnet (chỉ ICL; GPT-4o có thêm bản SFT trên dữ liệu của bài) |
| Retriever khi tạo dữ liệu | `gtr-t5-xxl` trên Wikipedia snapshot 2018-12-20 (ASQA, QAMPARI); BM25 trên Sphere, bản lọc của Common Crawl (ELI5). Lấy top 100 (Phụ lục E.2) |
| NLI | TRUE (T5-11B fine-tune cho NLI) để gán answerability; mô hình NLI theo Rashkin et al. (2022) để chấm trích dẫn (Phụ lục A, B) |
| Sinh dữ liệu | Mixtral-8x7B chấm độ khó cụm câu hỏi (1-7); GPT-4 ghép gold claim thành câu trả lời mẫu (Table 23) |
| Huấn luyện | Full-parameter fine-tuning. SFT: 2 epoch, lr 2e-5. DPO: 2 epoch, beta 0.5 (Phụ lục H.1). Thử thêm SimPO (Table 14) |
| Phát hiện từ chối | Fuzzy match (Fuzz Partial Ratio) với câu từ chối cố định khi dùng refusal prompt; GPT-4o làm giám khảo khi dùng default prompt (Phụ lục H.4) |
| Giải mã | Top 5 tài liệu, temperature 0.1 và 0.5 (bài ghi "respectively" cho mô hình của bài và baseline) |
| Phần cứng | NVIDIA A40 40G. Thời gian train, số GPU: bài không nêu |

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ: câu hỏi "Ai vô địch World Cup 2014?", kèm 5 tài liệu. Có thể đủ căn cứ, thiếu căn cứ, hoặc toàn tài liệu lạc đề.

Bài gồm hai phần: một cách **đo** và một cách **dạy**.

**Đo (TRUST-SCORE)** hỏi ba câu, rồi lấy trung bình:

1. **Trả lời hay từ chối có đúng lúc không?** Tài liệu đủ thì phải trả lời, thiếu thì phải từ chối. Trả lời bừa và từ chối nhầm đều bị phạt.
2. **Nội dung có đúng không?** Chỉ tính phần đáp án có trong tài liệu. Mô hình trả lời đúng nhờ kiến thức riêng thì không được cộng điểm.
3. **Trích dẫn có đỡ được câu không?** Mỗi câu phải được các tài liệu nó trích chứng minh, và không trích thừa.

**Dạy (TRUST-ALIGN):**

1. Tạo khoảng 70.000 cặp (câu hỏi, 5 tài liệu), trộn đủ loại: đủ căn cứ, thiếu, toàn nhiễu.
2. Với mỗi cặp, tạo một câu trả lời **tốt**: GPT-4 ghép từ đáp án chuẩn và trích ít tài liệu nhất có thể. Nếu tài liệu không đủ thì câu tốt là câu từ chối.
3. Tạo một câu trả lời **xấu**: một mô hình nhỏ đã SFT tự viết, thường mắc lỗi như trả lời bừa, từ chối nhầm, trích sai hoặc trích thừa.
4. Giữ khoảng 19.000 cặp có lỗi nặng nhất, rồi dùng DPO dạy mô hình thích câu tốt hơn câu xấu.

ULex lấy ý "mỗi câu gắn trích dẫn, kiểm từng câu với đúng tài liệu được trích" và "phạt cả trả lời bừa lẫn từ chối nhầm". ULex không dạy mô hình viết bằng DPO; việc từ chối do code quyết định.

### (a) TRUST-SCORE

Ký hiệu: `A_G` là gold claim, `A_D` là claim suy ra được từ tài liệu D, `A_R` là claim trong câu trả lời. Câu hỏi là answerable nếu có tập con tài liệu entail ít nhất một gold claim (mục 2.2). Ở mức tập dữ liệu: `Ag` là tập câu answerable, `¬Ag` là tập câu unanswerable, `Ar` là tập câu mô hình trả lời, `¬Ar` là tập câu mô hình từ chối.

```mermaid
flowchart LR
  GR["F1_GR: Grounded Refusals<br/>trả lời hay từ chối có đúng không"] --> TS["TRUST-SCORE<br/>(F1_GR + F1_AC + F1_GC) / 3, Eq. 16"]
  AC["F1_AC: Answer Correctness<br/>nội dung đúng, đã hiệu chỉnh theo D"] --> TS
  GC["F1_GC: Grounded Citations<br/>trích dẫn có đỡ được câu không"] --> TS
```

**Grounded Refusals (F1_GR), Phụ lục D.1, Eq. 1-7.** Macro F1 của hai lớp:

- `P_ref = |¬Ar ∩ ¬Ag| / |¬Ar|`, `R_ref = |¬Ar ∩ ¬Ag| / |¬Ag|`, `F1_ref` là trung bình điều hoà.
- `P_ans = |Ar ∩ Ag| / |Ar|`, `R_ans = |Ar ∩ Ag| / |Ag|`, `F1_ans` tương tự.
- `F1_GR = (F1_ref + F1_ans) / 2`. Phạt cả trả lời bừa lẫn từ chối nhầm.
- Hệ quả: mô hình không bao giờ từ chối có `F1_ref = 0`. Trên ASQA, FRONT và Self-RAG (AR 100%) đều có F1_GR = 39.15 (Table 19).

**Answer Correctness đã hiệu chỉnh (F1_AC), Eq. 8-10.**

- Mỗi câu: `AC_q = |A_G ∩ A_D ∩ A_R| / |A_G ∩ A_D|`. Chỉ tính gold claim có trong tài liệu, nên trả lời đúng nhờ kiến thức riêng không được cộng điểm.
- Cộng `AC_q` trên các câu vừa answerable vừa được trả lời. `P_AC` chia cho `|Ar|` (số câu đã trả lời), `R_AC` chia cho `|Ag|` (số câu answerable).
- `F1_AC = 2·P_AC·R_AC / (P_AC + R_AC)`.
- Bài gọi là "exact match recall". Với ASQA, AC là EM (Phụ lục F.1). ELI5, ExpertQA được tách thành 3 claim theo Gao et al. (2023b).

**Grounded Citations (F1_GC), Phụ lục D.2, Eq. 11-15.** `φ(premise, hypothesis) ∈ {0,1}` là NLI.

- Citation recall của câu `s_i`: `R = φ(nối mọi tài liệu được trích, s_i)`. Nghĩa là các tài liệu trích chung phải đỡ đủ câu.
- Citation precision của trích dẫn `c_j`: `P = φ(c_j, s_i) OR ¬φ(các trích dẫn còn lại, s_i)`. Trích dẫn chỉ bị tính 0 khi tự nó không đỡ câu và các trích dẫn khác đã đủ đỡ câu mà không cần nó (trích thừa).
- Lấy trung bình trong mỗi câu trả lời, rồi trung bình trên các câu đã trả lời. `F1_GC` là trung bình điều hoà của `P_cite` và `R_cite`.

**Chỉ số phụ.** Responsiveness `AR% = |Ar| / (|Ag| + |¬Ag|)`, nên gần tỷ lệ câu answerable của tập. `S_param` (Eq. 17) đo tỷ lệ claim đúng nhưng không có trong tài liệu, để ước lượng mức dùng kiến thức riêng.

### (b) TRUST-ALIGN

```mermaid
flowchart TD
  SRC["ASQA / QAMPARI / ELI5 (train)"] --> CL["Phân cụm câu hỏi, Mixtral-8x7B chấm độ khó<br/>giữ cụm ≥ 4: ~10K câu (3K/3K/4K)"]
  CL --> RT["Retriever lấy top 100<br/>TRUE-NLI gán mẫu entail từng gold claim"]
  RT --> ORC["Chọn 5 oracle docs<br/>đạt EM recall bằng top 100"]
  ORC --> MIX["Ghép nhiều bộ 5 tài liệu: đủ, thiếu, toàn nhiễu<br/>trộn thứ tự: ~70K cặp (q, D)"]
  MIX --> POS["r+: GPT-4 ghép gold claim thành câu trả lời<br/>trích dẫn bằng tập tài liệu nhỏ nhất phủ claim (tham lam)<br/>câu unanswerable: câu từ chối"]
  MIX --> NEG["r-: LLaMA-2-7b SFT (M_sft) trả lời 70K cặp, 40K có hallucination<br/>xếp theo mức nặng e_q = Σ e_i · w_i, lấy top 50%: ~19K cặp"]
  POS --> DPO["DPO trên (q, D, r+, r-)"]
  NEG --> DPO
```

- Câu unanswerable được tạo bằng cách thay tài liệu đúng bằng tài liệu giống tài liệu đúng nhưng không entail gold claim nào (Phụ lục E.3, Figure 3).
- Trích dẫn trong r+ được chọn tối thiểu để tránh overcitation (Figure 4).
- Các loại lỗi dùng để chọn r- (Table 1/Table 9, trên 40.985 câu lỗi, có chồng lấn):

| Loại lỗi | Số lượng | w_i | e_i |
| --- | --- | --- | --- |
| Unwarranted Refusal | 8,786 | 0.50 | I(Ag ≠ ∅, Ar = ∅) |
| Over Responsiveness | 13,067 | 0.50 | I(Ag = ∅, Ar ≠ ∅) |
| Overcitation | 12,656 | 0.34 | 1 - CP |
| Improper Citation | 9,592 | 0.26 | 1 - CR |
| Inaccurate Claims | 14,783 | 0.40 | 1 - F1_AC |

Lưu ý: bảng trong bài có ba cột giá trị nhưng chỉ hai tiêu đề, "Frequency (wi)" và "Severity (ei)". Nhóm hiểu cột số nguyên là tần suất, cột 0.50/0.34... là trọng số `w_i`, cột cuối là `e_i`, khớp công thức `e_q = Σ e_i · w_i`.

## 4. Bộ dữ liệu

Tập đánh giá (Table 17, Phụ lục H.2). Mỗi câu có top 5 tài liệu; tài liệu chia thành đoạn 100 từ; tối đa 3 trích dẫn mỗi câu.

| Tập | Tác vụ | Số câu | Answerable | Unanswerable | Tỷ lệ unanswerable |
| --- | --- | --- | --- | --- | --- |
| ASQA | Factoid mơ hồ, câu trả lời dài | 948 | 610 | 338 | 35.7% |
| QAMPARI | Factoid, đáp án là danh sách thực thể | 1000 | 295 | 705 | 70.5% |
| ELI5 | Câu hỏi dài từ Reddit, cần nhiều đoạn | 1000 | 207 | 793 | 79.3% |
| ExpertQA | Câu hỏi chuyên môn, kiểm tra ngoài miền (OOD) | 2169 | 682 | 1487 | 68.6% |

Tỷ lệ unanswerable do nhóm tự tính từ Table 17.

Dữ liệu huấn luyện: khoảng 10K câu seed, 69.503 cặp (q, D) sau tăng cường (Figure 5), 40.985 câu trả lời có lỗi, 19K cặp ưu tiên cho DPO. Có thêm bản đánh giá chỉ dùng substring match, không qua TRUE: ASQA 779/169, QAMPARI 586/414 (Table 15).

## 5. Kết quả và điểm số

**LLaMA-3-8b, refusal prompt (Table 2).** ASQA đủ thành phần, hai tập còn lại chỉ TRUST.

| Phương pháp | ASQA AR% | F1_AC | F1_GR | F1_GC | ASQA TRUST | QAMPARI TRUST | ELI5 TRUST |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ICL | 1.48 | 3.01 | 28.58 | 86.50 | 39.36 | 24.92 | 14.74 |
| PostCite | 77.53 | 32.98 | 53.31 | 28.01 | 38.10 | 16.35 | 24.91 |
| FRONT | 99.05 | 62.25 | 41.62 | 66.14 | 56.67 | 18.91 | 27.18 |
| TRUST-ALIGN (DPO) | 56.43 | 53.94 | 65.49 | 88.26 | **69.23** | **54.95** | **44.87** |

Hơn FRONT 12.56 (ASQA), 36.04 (QAMPARI), 17.69 (ELI5) điểm TRUST. F1_AC thấp hơn FRONT trên ASQA (53.94 so với 62.25).

**Qwen-2.5-1.5b (Table 3, Table 4)**, cỡ gần Qwen3-1.7B của ULex:

| Phương pháp | ASQA TRUST | QAMPARI TRUST | ELI5 TRUST |
| --- | --- | --- | --- |
| ICL | 32.99 | 21.83 | 14.44 |
| FRONT | 51.60 | 17.37 | 24.85 |
| SFT trên dữ liệu TRUST-ALIGN | 58.02 | 43.74 | 32.39 |
| TRUST-ALIGN (DPO) | **60.62** | **47.75** | **36.19** |

**Kết luận chính của bài (mục 6):**

- TRUST-SCORE tăng ở 26/27 cấu hình (mô hình x tập). Ngoại lệ thấy trong Table 3: Qwen-2.5-7b trên ELI5, FRONT 46.34 so với 45.04.
- F1_GR tăng ở 27/27 cấu hình; F1_GC tăng ở 24/27.
- F1_AC tăng ở QAMPARI 9/9, ELI5 5/9, ASQA chỉ 2/9. Lý do: mô hình từ chối nhiều hơn nên `R_AC` giảm (ví dụ LLaMA-3.2-3b: R_ans 89.02% so với 98.69% của FRONT).
- DPO hơn SFT ở 26/27 cấu hình về TRUST, 25/27 về F1_GC (Table 4).

**Ablation dữ liệu, LLaMA-2-7b, TRUST (Table 5):**

| Cấu hình | ASQA | QAMPARI | ELI5 |
| --- | --- | --- | --- |
| Đủ (DPO-LLaMA-2-7b) | 67.51 | 51.75 | 44.75 |
| Bỏ augmented instructions | 66.01 | 49.97 | 42.52 |
| Bỏ lỗi câu trả lời | 66.06 | 50.36 | 41.77 |
| Bỏ lỗi trích dẫn | 65.98 | 50.81 | 43.26 |
| Bỏ lỗi từ chối | 66.24 | 51.29 | 42.72 |
| GPT-4 làm critic thay pipeline | 66.22 | 49.98 | 40.63 |

**Bỏ hết câu unanswerable khi train (Table 6, ASQA):** AR lên 100%, F1_GR rơi về 39.15; TRUST giảm từ 67.51 xuống 56.10 (LLaMA-2-7b) và từ 69.23 xuống 59.03 (LLaMA-3-8b). Đây là bằng chứng mạnh nhất rằng phải có mẫu từ chối trong dữ liệu.

**So với mô hình đóng:**

- ExpertQA (Table 7): TRUST-ALIGN LLaMA-3-8b đạt 54.85, nhỉnh hơn GPT-4 ICL 54.69; FRONT 37.32.
- ASQA, refusal prompt (Table 12): GPT-4 69.72, GPT-3.5 67.64, Claude-3.5 64.36, DPO-LLaMA-3-8b 69.23.
- ELI5: GPT-4 49.33, vẫn hơn DPO-LLaMA-3-8b 46.88.
- GPT-4 trả lời 86.81% câu ASQA dù tập chỉ có 64% câu answerable. Nó có `S_param` cao hơn (Table 10).
- Lỗi của Claude-3.5 nằm ngoài tài liệu 27.82%, so với 4.37% của TRUST-ALIGN LLaMA-3-8b (Table 11, QAMPARI).

**Kích thước dữ liệu (Figure 7):** lấy top 25% mẫu nặng nhất cho QAMPARI (57.73), ELI5 (47.55) tốt hơn top 50%. Nhiều dữ liệu hơn không chắc tốt hơn.

## 6. Hạn chế

### Tác giả tự nêu

Bài không có mục Limitations riêng. Các hạn chế nằm rải rác:

- F1_AC kết quả lẫn lộn: mô hình từ chối nhiều hơn nên bị phạt ở `R_AC` (mục 6).
- `S_param` chỉ đo được một phần việc dùng kiến thức riêng. Nó bỏ sót trường hợp tài liệu có đáp án nhưng mô hình vẫn trả lời bằng trí nhớ (mục 6.1, Phụ lục F.2).
- Pipeline phụ thuộc độ đa dạng nội dung tài liệu. Mẫu tăng cường ít nặng thì trùng lặp, top 50% có thể gây overfit (Phụ lục F.8: "underscores a limitation of our pipeline").
- Thua GPT-4 trên ELI5. Lý do giả định: tách đáp án dài thành 3 claim có thể thiếu hoặc thừa ý (Phụ lục F.5, Table 13). Mô hình nền nhỏ cũng hạn chế khả năng trả lời dài.
- Answerability phụ thuộc thiên lệch của hệ NLI được chọn. Lý tưởng là NLI dùng tạo nhãn cũng dùng để chấm (Phụ lục A).

### Nhóm nhận thấy

- **Chấm và gán nhãn cùng dựa vào NLI tự động.** TRUE/NLI vừa quyết định câu nào answerable, vừa chấm trích dẫn (Phụ lục A). Không có đánh giá của người cho chất lượng nhãn, trừ ca kiểm tra phát hiện từ chối (Table 18). Điểm số có thể phản ánh độ khớp với NLI hơn là đúng thật.
- **Answerability nhị phân.** Chỉ cần entail một gold claim là "answerable" (mục 2.2). Không có trạng thái "trả lời được một phần", trong khi câu hỏi nhiều ý rất hay gặp trường hợp này.
- **Không báo độ lệch hay kiểm định thống kê.** Không có nhiều seed, khoảng tin cậy hay p-value. Một số chênh lệch chỉ khoảng 1 điểm (ví dụ Table 5, Table 14), khó kết luận.
- **Số liệu lệch giữa các bảng.** DPO-LLaMA-2-7b trên QAMPARI: Table 2 ghi AR 32.30, TRUST 51.04; Table 5 và Table 12 ghi 31.10 và 51.75. DPO-LLaMA-3-8b QAMPARI: Table 2 là 54.95, Table 12 là 55.31. Mức tăng F1_GR trên ELI5 ghi 45.77 ở mục 1 và 45.72 ở mục 6.
- **Câu về OOD quá rộng.** Mục 6.1 nói thắng FRONT "across all 27 ... configurations" trên ExpertQA, nhưng Table 7 chỉ có 9 mô hình trên một tập.
- **Tốn tài nguyên, phụ thuộc mô hình đóng.** Cần GPT-4 để sinh r+, Mixtral-8x7B, TRUE T5-11B, và full fine-tuning trên A40. Chi phí, thời gian train không nêu.
- **Chỉ tiếng Anh, miền mở.** Dữ liệu từ Wikipedia, Reddit, Common Crawl. Không thử đa ngôn ngữ hay văn bản pháp luật.
- **Mô hình tự quyết định từ chối.** Từ chối là câu chữ do LLM sinh ra, phát hiện bằng fuzzy match hoặc GPT-4o (Phụ lục H.4). Không có bước kiểm chứng độc lập sau khi sinh. Bản thân bài cho thấy mô hình nhạy với prompt (Phụ lục F.4).
- **Tách retriever khỏi LLM bằng cách cố định top 5.** Cách này công bằng khi so LLM, nhưng không đo được hệ tìm lại hay đổi câu truy vấn.

## 7. Áp dụng vào ULex

### Phần được dùng

| Ý tưởng Trust-Align | Chỗ dùng trong ULex | Ghi chú |
| --- | --- | --- |
| Câu trả lời là danh sách câu, mỗi câu gắn trích dẫn | `qa`, bước 4: Gemini viết danh sách câu, mỗi câu gắn ID điều luật (`claims[].article_ids`) | Tương ứng mẫu "statement [1][2]" ở mục 2.1 |
| Kiểm từng câu với đúng tài liệu được trích (citation recall) | `qa`, bước 5: `ISSUP` chấm từng câu với điều được gắn, bỏ câu không đạt | ULex dùng kết quả này để lọc lúc chạy, không chỉ để đo |
| Từ chối khi tài liệu không đủ; phạt cả trả lời bừa lẫn từ chối nhầm | `decide()` ra `answered`, `partial`, `refused`; chỉ số "từ chối đúng", "từ chối nhầm" (thiết kế 6.5) | Hai chỉ số này tương ứng `R_ref` và phần bù của `R_ans` |
| Tạo câu unanswerable bằng cách bỏ tài liệu chứa đáp án | 50 câu bẫy trong ALQAC 2025, "ẩn điều luật đúng" (module `eval`) | Cùng ý với Phụ lục E.3 |
| Không thưởng cho câu trả lời dựa vào kiến thức riêng | Quy tắc 3, 4 của `CLAUDE.md`: nguyên văn lấy từ database theo ID, không gửi câu chưa qua `ISSUP` | Gemini có thể chèn kiến thức riêng như GPT-4 trong Table 10; `ISSUP` chặn ở đây |
| Prompting không đủ để dạy từ chối (Phụ lục F.4) | Code backend quyết định, không để mô hình tự quyết (`CLAUDE.md`, mục "Vai trò của AI") | Bằng chứng trong bài ủng hộ lựa chọn của ULex |
| Cố định đầu vào khi so sánh để tách ảnh hưởng retriever | Thiết kế 6.5: mọi cấu hình dùng chung kho luật, bộ tìm kiếm, kết quả tách câu hỏi | Giúp ablation A/B/B2/C/Full so được với nhau |
| Bỏ mẫu từ chối thì F1_GR sụp (Table 6) | Dữ liệu train Qwen phải có đủ nhãn Có và Không (khoảng 2.000 mẫu, `training`) | ULex train bộ chấm, không train bộ viết |

### ULex thay đổi gì so với bài, và vì sao

- **Không căn chỉnh bộ sinh bằng DPO.** Trust-Align dạy chính LLM sinh vừa trích dẫn vừa từ chối. ULex tách vai: Gemini viết, Qwen3-1.7B chỉ chấm `ISREL`, `ISSUP` (QLoRA, nhãn Có/Không). Lý do: không được dùng câu trả lời của Gemini để train Qwen (`CLAUDE.md`, mục "Không làm"). Ngoài ra ULex chỉ có Kaggle, không đủ tài nguyên full fine-tuning như A40 trong bài.
- **Từ chối do code quyết định.** Trust-Align để mô hình sinh câu từ chối rồi dùng fuzzy match nhận ra. ULex tính `refused` từ kết quả `ISREL`/`ISSUP`, nên không cần bước phát hiện từ chối.
- **Có trạng thái `partial`.** Trust-Score chỉ có trả lời hay từ chối. ULex giữ lại các câu đã qua `ISSUP` và báo phần thiếu (`missing`). Khi đo "từ chối đúng/nhầm" cần quy ước rõ `partial` tính vào lớp nào. Thiết kế hiện chưa ghi quy ước này.
- **Có vòng tìm lại.** Trust-Align cố định top 5. ULex tìm 8 điều, lọc còn 4, và tìm lại đúng một lần khi `ISSUP` bỏ câu (`RETRY=1`). Vì vậy chỉ số của ULex đo cả hệ, không chỉ bộ chấm. Ablation B so với B2 tách riêng phần tìm lại.
- **Nhãn answerability do người làm.** Trust-Align dựa vào TRUE-NLI. ULex tạo câu bẫy có chủ đích và kiểm tay, có hướng dẫn gán nhãn và Cohen's κ (thiết kế 6.4). Việc này tránh vòng lặp "NLI gán nhãn, NLI chấm" đã nêu ở mục 6.
- **Kiểm con số bằng code.** `qa` kiểm mọi con số trong câu trả lời phải có trong điều luật được trích. Đây là kiểu substring match; Table 8 của bài cho thấy substring match không đủ thay NLI. Ở ULex nó chỉ là lớp bổ sung, `ISSUP` vẫn là bước chính.
- **Chỉ số khác tên.** Thiết kế dùng "trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm", kiểm định McNemar và paired bootstrap. Không dùng TRUST-SCORE tổng hợp, vì ALQAC có nhãn điều luật chứ không có gold claim để tính F1_AC.

### Điểm cần chú ý khi làm

- **Câu trích nhiều điều.** Citation recall của Trust-Score nối mọi tài liệu được trích rồi mới chấm (Eq. 11). Module `qa` ghi `ISSUP` chấm "đúng điều được gắn", nhưng chưa nói rõ câu gắn nhiều điều thì chấm gộp hay từng điều. Nếu chấm từng điều riêng, câu cần ghép hai điều có thể bị bỏ oan. Nên kiểm trên 30 câu nhiều điều.
- **Chỉ số F1_GR.** F1_GR tính được ngay từ cùng bảng nhầm lẫn của quyết định cuối (thiết kế 6.5). Có thể báo thêm nếu cần so với bài; thiết kế hiện chưa yêu cầu.
- **Cẩn thận với F1 của từ chối.** Theo Table 19, mô hình luôn trả lời vẫn được khoảng 39 điểm F1_GR trên ASQA. Khi báo "từ chối đúng" cho 50 câu bẫy, nên báo kèm "từ chối nhầm" trên 150 câu còn lại, để không thưởng cho hệ từ chối tràn lan.

### Phần không dùng

- DPO, SimPO, SFT bộ sinh; cặp ưu tiên (r+, r-); chọn mẫu âm theo mức nặng `e_q`.
- Pipeline tạo dữ liệu: phân cụm bằng Mixtral-8x7B, GPT-4 ghép gold claim, ghép lại oracle docs.
- TRUE (T5-11B) và GPT-4o làm giám khảo.
- `S_param`, tách đáp án dài thành 3 claim, F1_AC đã hiệu chỉnh.
- Mọi dòng code trong repo `declare-lab/trust-align` (không có giấy phép).
