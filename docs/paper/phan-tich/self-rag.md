# Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection

| Mục | Nội dung |
| --- | --- |
| Tác giả | Akari Asai, Zeqiu Wu, Yizhong Wang, Avirup Sil, Hannaneh Hajishirzi (University of Washington, Allen Institute for AI, IBM Research AI) |
| Nơi công bố | ICLR 2024 |
| Bản PDF | `docs/paper/self-rag.pdf` = arXiv 2310.11511v1 (17/10/2023), bản preprint. Số liệu dưới đây lấy từ bản này; bản camera-ready có thể khác. |
| Code | https://github.com/AkariAsai/self-rag (MIT), trang dự án https://selfrag.github.io/ |
| Vai trò trong ULex | Nguồn định nghĩa hai nhãn chấm `ISREL` (điều luật có liên quan câu hỏi không) và `ISSUP` (câu trả lời có được điều luật chứng minh không) |

## 1. Bài toán giải quyết

- LLM hay sinh sai sự thật vì chỉ dựa vào tri thức trong tham số (mục 1).
- RAG thông thường có hai vấn đề mà bài chỉ ra:
  - Luôn tìm một số tài liệu cố định, kể cả khi không cần tìm hoặc tài liệu không liên quan. Tài liệu lạc đề làm giảm chất lượng (mục 1, trích Shi et al. 2023).
  - Không đảm bảo câu trả lời khớp với tài liệu, vì mô hình không được train để bám theo tài liệu (mục 1, trích Gao et al. 2023).
- Câu hỏi bài trả lời: có thể train một LM duy nhất tự quyết định khi nào tìm, tự đánh giá tài liệu và câu mình viết, rồi dùng chính các đánh giá đó để điều khiển lúc suy luận không?
- Đầu ra mong muốn: câu trả lời đúng hơn, có trích dẫn, mỗi đoạn kèm tự đánh giá mức được chứng minh.

## 2. Công nghệ sử dụng

| Thành phần | Chi tiết trong bài |
| --- | --- |
| Generator M | Llama2 7B và 13B (mục 4.3) |
| Critic C | Llama2 7B; có so sánh thêm FLAN-3B (mục 3.2.1, phụ lục A.2) |
| Nhãn cho critic | GPT-4 sinh, temperature 1, tối đa 200 token; bỏ mẫu sai định dạng (phụ lục A.1) |
| Retriever | Contriever-MS MARCO, tối đa 10 tài liệu khi train; top 5 khi suy luận. Bio và open-domain QA thêm 5 tài liệu từ Google Programmable Search. ASQA dùng top 5 của GTR-XXL do tác giả ALCE cung cấp (mục 4.3) |
| Kho tài liệu | Wikipedia tiếng Anh 2018; riêng PopQA dùng bản Wikipedia 12/2020 (phụ lục B.2) |
| Kỹ thuật train | Thêm reflection token vào từ vựng, train bằng next-token prediction thường (không RLHF/PPO) |
| Tham số train | 3 epoch, batch 128, learning rate đỉnh 2e-5, warmup 3%, giảm tuyến tính; độ dài tối đa 2.048 token (7B), 1.524 (13B); DeepSpeed stage 3, bf16, FlashAttention (phụ lục B.1) |
| Phần cứng | Train: 4 x A100 80GB. Suy luận: 1-2 Quadro RTX 6000 24GB, dùng vLLM (phụ lục B.1, mục 4.3) |
| Khác | Tách câu bằng spaCy; mỗi segment là một câu (mục 3.1, phụ lục A.2) |

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ: câu hỏi "Ai phát minh ra điện thoại?".

**Khi chạy**, mô hình viết câu trả lời từng đoạn một. Trước mỗi đoạn, nó tự hỏi:

1. **Có cần tìm tài liệu không?** (`Retrieve`). Câu hỏi kiến thức như ví dụ thì cần; câu "viết một bài thơ" thì không.
2. Nếu cần, tìm K tài liệu. Với **mỗi** tài liệu, mô hình tự làm ba việc:
   - chấm tài liệu có liên quan không (`ISREL`);
   - viết thử một đoạn dựa trên tài liệu đó;
   - chấm đoạn vừa viết có được tài liệu chứng minh không (`ISSUP`) và có hữu ích không (`ISUSE`, thang 1-5).
3. Cộng điểm các nhãn, chọn đoạn tốt nhất, rồi viết tiếp đoạn sau.

**Khi train**, bài cần dữ liệu có sẵn các nhãn này:

1. GPT-4 gán nhãn cho một lượng mẫu nhỏ, dùng để train một "người chấm" (critic) Llama2-7B.
2. Critic gán nhãn cho khoảng 145.000 câu trả lời mẫu, chèn nhãn và tài liệu vào giữa câu.
3. Dùng dữ liệu đó train mô hình chính, để nó tự viết cả câu trả lời lẫn nhãn. Khi chạy không cần critic nữa.

ULex lấy hai nhãn `ISREL`, `ISSUP` và cách chấm theo từng câu. Khác biệt: ở ULex, mô hình chấm (Qwen) tách riêng khỏi mô hình viết (Gemini), không tự chấm bài mình viết.

### 3.1. Bốn loại reflection token (Table 1, phụ lục A.1)

| Token | Đầu vào | Giá trị | Ý nghĩa |
| --- | --- | --- | --- |
| `Retrieve` | x hoặc (x, y) | yes, no, continue | Có cần tìm tài liệu cho đoạn tiếp theo không; `continue` là dùng tiếp tài liệu đã tìm |
| `ISREL` | x, d | relevant, irrelevant | Tài liệu d có thông tin hữu ích để giải x không |
| `ISSUP` | x, d, y | fully supported, partially supported, no support | Mọi phát biểu cần kiểm trong y có được d chứng minh không |
| `ISUSE` | x, y | 5, 4, 3, 2, 1 | y có phải câu trả lời hữu ích cho x không, không xét đúng sai |

x là đầu vào, y là đầu ra, d là tài liệu. Ba token dưới gọi chung là critique token. Giá trị mong muốn nhất: relevant, fully supported, 5.

Theo prompt GPT-4 ở Table 11, `Fully supported` chỉ dùng khi câu trả lời gần như trùng với một phần tài liệu. `No support / Contradictory` gồm cả trường hợp mâu thuẫn hoặc tài liệu không liên quan.

### 3.2. Huấn luyện (mục 3.2, Algorithm 2)

```mermaid
flowchart TD
  XY["Dữ liệu (x, y) gốc"] -->|lấy mẫu| GPT4["GPT-4 + prompt riêng<br/>cho từng loại token"]
  GPT4 --> DC["D_critic (x, y, r)"]
  DC --> C["Train critic C (Llama2-7B)<br/>Eq. 1: max log p_C(r | x, y)"]
  C --> INS["C chạy offline trên 145.619 cặp (x, y)<br/>chèn Retrieve, đoạn tài liệu, ISREL, ISSUP, ISUSE vào y"]
  INS --> DG["D_gen"]
  DG --> M["Train generator M<br/>Eq. 2: max log p_M(y, r | x)<br/>che phần tài liệu khi tính loss"]
  M --> OUT["Generator M tự sinh<br/>câu trả lời và reflection token"]
```

- Dữ liệu critic: 12.594 mẫu `Retrieve` (bài in là "1,2594"), 11.181 `ISSUP`, 19.317 `ISREL`, 3.831 `ISUSE` (phụ lục A.1).
- Tạo D_gen (Algorithm 3): C đoán `Retrieve`. Nếu cần tìm, tìm theo (x, y); tách y thành câu; với mỗi câu, C đoán lại `Retrieve`, tìm theo (x, câu), chấm `ISREL` và `ISSUP` cho từng tài liệu. Chọn tài liệu relevant và fully/partially supported có điểm tìm kiếm cao nhất; không có thì chọn ngẫu nhiên. Cuối câu trả lời, C chấm `ISUSE`.
- Critic chỉ dùng lúc tạo dữ liệu. Khi suy luận không cần chạy critic riêng.

### 3.3. Suy luận có điều khiển (mục 3.3, Algorithm 1, phụ lục A.3)

```mermaid
flowchart TD
  IN["x và các segment trước y_t"] --> RET{"M đoán Retrieve"}
  RET -->|No| GEN0["M sinh y_t"]
  GEN0 --> USE0["M chấm ISUSE"]
  RET -->|Yes| R["R tìm K tài liệu"]
  R --> PAR["Với mỗi d, song song:<br/>M chấm ISREL, sinh y_t, chấm ISSUP, ISUSE"]
  PAR --> RANK["Xếp hạng các y_t theo điểm<br/>beam search mức segment"]
```

1. Tìm thích ứng: tìm khi p(Retrieve=Yes) / (p(Yes) + p(No)) > ngưỡng δ. Mặc định δ = 0,2; ALCE dùng δ = 0 vì cần trích dẫn (mục 4.3).
2. Điểm mỗi segment: f = p(y_t | x, d, y<t) + S, với S = tổng có trọng số w_G * s_G trên `ISREL`, `ISSUP`, `ISUSE` (Eq. 3, 4).
   - s(ISREL) = p(relevant) / (p(relevant) + p(irrelevant)).
   - s(ISSUP) = p(fully)/S + 0,5 * p(partially)/S.
   - s(ISUSE) = tổng có trọng số {-1; -0,5; 0; 0,5; 1} cho các mức 1-5.
3. Trọng số mặc định: `ISREL` 1,0; `ISSUP` 1,0; `ISUSE` 0,5. Beam width 2 ở mức segment, greedy ở mức token (mục 4.3).
4. Ràng buộc cứng (tuỳ chọn): loại hẳn segment có token xấu, ví dụ `ISSUP=No support` (mục 3.3).
5. PubHealth và ARC-C: cộng điểm theo từng phương án, chọn phương án điểm cao nhất (phụ lục B.2).

## 4. Bộ dữ liệu

Đánh giá zero-shot, không có ví dụ mẫu trong prompt (mục 4.1).

| Tập | Tác vụ | Train / test | Retriever, số tài liệu | Chỉ số |
| --- | --- | --- | --- | --- |
| PubHealth | Kiểm chứng sự thật, sức khoẻ cộng đồng | Không train riêng / số câu test bài không nêu | Contriever top 5 | Accuracy |
| ARC-Challenge | Trắc nghiệm khoa học | Không train riêng / bài không nêu | Contriever top 5 | Accuracy |
| PopQA (long-tail) | QA ngắn, thực thể hiếm | Không train riêng / 1.399 câu | Contriever top 5 + 5 Google Search | Accuracy: đáp án vàng có nằm trong câu sinh ra |
| TriviaQA-unfiltered | QA ngắn | Không train riêng / 11.313 câu | Contriever top 5 + 5 Google Search | Như PopQA |
| Biography | Sinh tiểu sử | Không train riêng / bài không nêu | Contriever top 5 + 5 Google Search | FactScore |
| ALCE-ASQA | QA dài có trích dẫn | Có 3.897 mẫu ASQA trong dữ liệu train generator / số câu test bài không nêu | GTR-XXL top 5 | str-em, ROUGE, MAUVE, citation precision và recall |

Dữ liệu train generator (Table 3 phụ lục, tổng 145.619 mẫu): GPT-4 Alpaca 26.168; Stanford Alpaca 25.153; FLAN-V2 17.817; ShareGPT 13.406; Open Assistant 1 9.464; Wizard of Wikipedia 17.367; Natural Questions 15.535; FEVER 9.966; OpenBookQA 4.699; ARC-Easy 2.147; ASQA 3.897.

## 5. Kết quả và điểm số

### 5.1. Kết quả chính (Table 2, trích các dòng tiêu biểu)

| Mô hình | PopQA | TQA | Pub | ARC | Bio FS | ASQA em | rg | mau | pre | rec |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Llama2-chat 13B | 20,0 | 59,3 | 49,4 | 38,4 | 55,9 | 22,4 | 29,6 | 28,6 | - | - |
| Ret-Llama2-chat 13B | 51,8 | 59,8 | 52,1 | 37,9 | 79,9 | 32,8 | 34,8 | 43,8 | 19,8 | 36,1 |
| ChatGPT | 29,3 | 74,3 | 70,1 | 75,3 | 71,8 | 35,3 | 36,2 | 68,8 | - | - |
| Ret-ChatGPT | 50,8 | 65,7 | 54,7 | 75,3 | - | 40,7 | 39,9 | 79,7 | 65,1 | 76,6 |
| Alpaca 13B (có tìm) | 46,1 | 66,9 | 51,1 | 57,6 | 77,7 | 34,8 | 36,7 | 56,6 | 2,0 | 3,8 |
| Llama2-FT 7B (có tìm) | 48,7 | 57,3 | 64,3 | 65,8 | 78,2 | 31,0 | 35,8 | 51,2 | 5,0 | 7,5 |
| Self-RAG 7B | 54,9 | 66,4 | 72,4 | 67,3 | 81,2 | 30,0 | 35,7 | 74,3 | 66,9 | 67,8 |
| Self-RAG 13B | 55,8 | 69,3 | 74,5 | 73,1 | 80,2 | 31,7 | 37,0 | 71,6 | 70,3 | 71,3 |

- Baseline gồm: mô hình không tìm (Llama2, Alpaca, ChatGPT, Llama2-chat, CoVE 65B), mô hình có tìm (RAG với Llama2/Alpaca, Llama2-FT, SAIL, Toolformer, Ret-ChatGPT, Ret-Llama2-chat, perplexity.ai).
- Self-RAG tốt nhất trong nhóm mô hình không độc quyền ở mọi tác vụ. Hơn ChatGPT ở PubHealth, PopQA, Bio, ASQA (ROUGE, MAUVE); citation precision hơn cả Ret-ChatGPT (70,3 so với 65,1) (mục 5.1).
- Llama2-FT 7B train cùng dữ liệu nhưng không có reflection token thua Self-RAG 7B, nên lợi ích không chỉ do dữ liệu (mục 5.1).

### 5.2. Ablation (Figure 3a, bài gọi là "Table 3a"; Self-RAG 7B train trên 50k mẫu)

| Biến thể | PopQA | PubHealth | ASQA em |
| --- | --- | --- | --- |
| Self-RAG (50k) | 45,5 | 73,5 | 32,1 |
| No Retriever (train) | 43,6 | 67,8 | 31,0 |
| No Critic (train) | 42,6 | 72,0 | 18,1 |
| No retrieval (test) | 24,7 | 73,0 | - |
| Hard constraints (test) | 28,3 | 72,6 | - |
| Retrieve top1 (test) | 41,8 | 73,1 | 28,6 |
| Remove `ISSUP` (test) | 44,1 | 73,2 | 30,6 |

- Bỏ critic khi train làm ASQA giảm mạnh (32,1 xuống 18,1).
- Dùng top 1 bất kể liên quan (như RAG thường) giảm rõ ở PopQA và ASQA. Bỏ `ISSUP` khi beam search giảm ASQA.
- ASQA trong ablation chỉ chạy trên 150 mẫu (mục 5.2).

### 5.3. Phân tích khác

- Tăng trọng số `ISSUP` làm citation precision trên ASQA tăng nhưng MAUVE giảm (Figure 3b, mục 5.2).
- Tăng ngưỡng δ làm giảm tần suất tìm; PopQA giảm accuracy nhiều hơn PubHealth (Figure 3c).
- Tăng dữ liệu train từ 5k lên 150k nhìn chung tăng điểm, rõ nhất ở PopQA và ASQA (Figure 4a-c).
- Chỉ 2% câu đúng của Self-RAG không có đáp án trong tài liệu, so với 20% (Alpaca 30B), 18% (Llama2-chat 13B), 15% (Alpaca) (phụ lục C.1).

### 5.4. Độ tin cậy của nhãn

| Đánh giá | Retrieve | `ISSUP` | `ISREL` | `ISUSE` | Nguồn |
| --- | --- | --- | --- | --- | --- |
| Critic Llama2-7B khớp GPT-4 (%) | 93,8 | 93,5 | 80,2 | 73,5 | Phụ lục A.2, bảng đánh nhãn "Figure 5" (văn bản gọi "Appendix Table 5") |
| Critic FLAN-3B khớp GPT-4 (%) | 85,6 | 73,1 | 82,0 | 72,1 | Như trên |
| Tác giả tự kiểm GPT-4, 20 mẫu mỗi loại (%) | 95 | 90 | 95 | 80 | Phụ lục A.1 |

Đánh giá người trên 50 mẫu (Figure 4d): PopQA có S&P 92,5, `ISREL` 95,0, `ISSUP` 90,0; Bio có S&P 70,0, `ISREL` 90,0, `ISSUP` 85,0.

Nhận xét: `ISSUP` của critic khớp GPT-4 cao (93,5), nhưng `ISREL` chỉ 80,2 và còn thấp hơn FLAN-3B. Nghĩa là chấm liên quan không dễ hơn chấm chứng minh.

## 6. Hạn chế

### 6.1. Tác giả tự nêu

Bản v1 không có mục "Limitations" riêng. Các ý dưới gom từ nhiều mục:

- Vẫn có thể sinh câu không được trích dẫn chứng minh đầy đủ (mục "Ethical Concerns").
- Phụ thuộc mô hình độc quyền làm tăng chi phí API và giảm khả năng tái lập; đây là lý do phải distill GPT-4 sang critic (mục 3.2.1).
- Retriever có sẵn kém hiệu quả với tác vụ mở; kết quả dao động theo bản Wikipedia (phụ lục B.2).
- Đánh đổi giữa chứng minh chặt và độ trôi chảy: tăng trọng số `ISSUP` làm MAUVE giảm (mục 5.2).
- Bản 7B đôi khi hơn 13B về độ chính xác vì hay sinh câu ngắn hơn (mục 5.1).
- Giới hạn dữ liệu train ở 150k, có thể còn tăng được (mục 5.2).

### 6.2. Nhóm nhận thấy

- Chi phí cao: train cần 4 x A100 80GB (phụ lục B.1). Mỗi segment sinh K ứng viên song song rồi beam search (mục 3.3), nên suy luận tốn gấp nhiều lần RAG thường.
- Mô hình tự chấm chính mình: generator vừa viết vừa chấm. Table 6 có ví dụ "The Lie": mô hình gắn `ISREL=Relevant`, `ISSUP=Fully Supported` cho tài liệu nói về một cuốn sách khác, người chấm kết luận cả hai nhãn đều sai.
- Không có từ chối rõ ràng: khi tài liệu không liên quan, mô hình gắn `ISREL=Irrelevant` nhưng vẫn viết tiếp (phụ lục C.1). Không có chỉ số nào đo từ chối đúng hay từ chối nhầm.
- Nhãn do GPT-4 sinh: critic được đo bằng mức khớp với GPT-4, không phải với người. Kiểm tay GPT-4 chỉ 20 mẫu mỗi loại, do chính tác giả làm, không báo hệ số đồng thuận (phụ lục A.1). Đánh giá người chỉ 50 mẫu (mục 5.2).
- Chỉ số lỏng: PopQA, TriviaQA chấm đúng khi đáp án vàng nằm trong câu sinh ra, không cần khớp chính xác (mục 4.1).
- Không báo độ lệch chuẩn hay số seed cho các bảng kết quả. Bài không nêu.
- Chỉ tiếng Anh, miền Wikipedia. Không thử tiếng Việt, không thử văn bản luật. Điều luật dài, có dẫn chiếu sang điều khác, khác đoạn Wikipedia ngắn.
- Bản preprint có lỗi trình bày: bảng ablation là Figure 3a nhưng gọi "Table 3a"; bảng độ chính xác critic đánh "Figure 5" nhưng gọi "Appendix Table 5"; số "1,2594".

## 7. Áp dụng vào ULex

### 7.1. Phần được dùng

| Ý từ Self-RAG | Chỗ dùng trong ULex |
| --- | --- |
| Định nghĩa `ISREL`: tài liệu có giúp trả lời câu hỏi không | `Judge.is_relevant(question, article)` trong `ulex/qa/ports.py`; bước 3 của pipeline `qa`: chấm 8 điều tìm được, giữ tối đa 4 |
| Định nghĩa `ISSUP`: câu trả lời có được tài liệu chứng minh không | `Judge.is_supported(claim, article)`; bước 5: chấm từng câu với đúng điều được gắn, bỏ câu không đạt |
| Chấm theo từng câu (segment = một câu) | Gemini viết danh sách câu, mỗi câu gắn ID điều luật (bước 4) |
| Critic là mô hình nhỏ train riêng, không dùng LLM lớn lúc chạy | Qwen3-1.7B, QLoRA, chạy GGUF Q8 qua `llama-server` (`JUDGE=qwen`) |
| Ràng buộc cứng: loại segment có `ISSUP` xấu | Bỏ câu không qua `ISSUP`; không gửi câu chưa qua `ISSUP` ra giao diện (quy tắc 4) |
| Ablation "Remove ISSUP", "No Critic" | Ý tưởng tương tự ở cấu hình A (`JUDGE=none`) so với B, C |

### 7.2. ULex thay đổi gì và vì sao

1. Nhãn nhị phân Có/Không. Self-RAG có 3 mức `ISSUP`; ULex trả JSON `{"result": boolean}`. Lý do: dữ liệu NLI luật tiếng Việt có sẵn dạng nhãn, mô hình 1,7B học nhị phân dễ hơn, code quyết định đơn giản. Trạng thái `partial` của ULex là kết quả cấp câu trả lời do code tính, không phải "partially supported".
2. Tách vai trò. Self-RAG để một mô hình vừa viết, vừa chấm, vừa quyết định. ULex: Gemini viết, Qwen chấm, code backend (`decide()`) quyết định `answered`, `partial` hay `refused`. Lý do: tránh mô hình tự chấm mình (xem ví dụ "The Lie"), dễ kiểm và dễ đo từng phần.
3. Không có token `Retrieve`. ULex luôn tìm, luôn kèm câu hỏi gốc (quy tắc 5). Việc tìm lại do code kích hoạt khi không còn điều nào hoặc có câu bị bỏ, tối đa hai lượt (quy tắc 6, `RETRY=1`).
4. Không dùng `ISUSE`, không beam search, không trọng số mềm. Chỉ lọc cứng. Lý do: ưu tiên đơn giản và chạy được trên GTX 1650 4GB.
5. Không train generator, không thêm token vào từ vựng. Gemini viết qua API. Điều khoản Gemini cấm dùng câu trả lời của Gemini để train Qwen.
6. Nguồn nhãn khác. Self-RAG distill từ GPT-4. ULex train trên dữ liệu NLI luật tiếng Việt: VLSP 2025 NLI cho `ISREL`, ViLegalNLI cho `ISSUP`, khoảng 2.000 mẫu, kiểm tay khoảng 100 mẫu, loại câu trùng với bộ test.
7. Đầu vào `ISSUP` bỏ câu hỏi. Self-RAG chấm trên (x, d, y); ULex chấm (claim, article).
8. Critic chạy lúc suy luận. Ở Self-RAG critic C chỉ dùng offline để tạo dữ liệu. ULex giữ mô hình chấm riêng khi chạy, gần với ý "mô hình chấm riêng" của SIM-RAG.
9. Kiểm chặt hơn ở tầng code: nguyên văn điều luật lấy từ database theo ID (quy tắc 3); mọi con số trong câu trả lời phải có trong điều được trích; prompt chấm giống hệt lúc train, tắt chế độ suy nghĩ, temperature 0 (quy tắc 8).
10. Đo nhãn bằng người và số liệu: accuracy và F1 trên tập test NLI, ma trận nhầm lẫn cho `ISREL`, `ISSUP`, 3 seed, Cohen's κ cho phần tự gán nhãn. Self-RAG chỉ đo critic so với GPT-4.

### 7.3. Phần không dùng

- Token `Retrieve` và ngưỡng tìm thích ứng δ.
- Token `ISUSE`.
- Train generator với reflection token, tree decoding, beam search mức segment, công thức điểm Eq. 3-4.
- Distill nhãn từ GPT-4 hay mô hình độc quyền khác.
- Contriever, Wikipedia và các tập đánh giá của bài; ULex dùng bge-m3 tìm trong sổ của người dùng và đánh giá trên ALQAC 2025.

### 7.4. Bài học cho báo cáo

- Ablation "Retrieve top1" và "Remove ISSUP" là bằng chứng để giữ bước lọc `ISREL` và `ISSUP` trong ULex.
- Critic của Self-RAG chấm `ISREL` kém hơn `ISSUP` (80,2 so với 93,5). ULex nên báo riêng ma trận nhầm lẫn của từng nhãn, không gộp.
- Self-RAG không đo từ chối. ULex bổ sung chỉ số từ chối đúng và từ chối nhầm, và 50 câu bẫy.
