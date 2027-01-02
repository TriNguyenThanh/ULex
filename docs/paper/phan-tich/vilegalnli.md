# ViLegalNLI: Natural Language Inference for Vietnamese Legal Texts

| Mục | Nội dung |
| --- | --- |
| Tác giả | Nhung Thi-Hong Duong, Mai Ngoc Ho, Tin Van Huynh (tác giả liên hệ), Kiet Van Nguyen. Trường Đại học Công nghệ Thông tin, ĐHQG TP.HCM |
| Nơi công bố | Chưa rõ nơi đăng chính thức. Bản PDF dùng template Springer Nature, chưa qua bình duyệt |
| Bản PDF | `docs/paper/vilegalnli.pdf` = arXiv 2605.00116v1 (30/04/2026). Số liệu dưới đây lấy từ bản này |
| Code / dữ liệu | Chưa công khai. Chú thích trang 2: "Dataset link will be updated upon paper acceptance". Mục Data Availability: "Data will be made available on reasonable request". Bài không nêu giấy phép. Bài không công bố code |
| Vai trò trong ULex | Dữ liệu train nhãn `ISSUP` (điều luật + phát biểu -> Có/Không) cho Qwen3-1.7B, và tập test NLI để đo accuracy, F1 của mô hình chấm |

## 1. Bài toán giải quyết

- Kiểm tra một phát biểu pháp lý có suy ra được từ một quy định luật hay không (mục 3). Bài nêu đây là nền cho "legal claim validation" và "automated compliance verification" (mục 1).
- Khoảng trống: NLI pháp lý gần như chỉ có tiếng Anh (ContractNLI, LawngNLI). Tiếng Việt đã có ViNLI, ViANLI, ViHealthNLI, VnNewsNLI nhưng chưa có bộ nào lấy từ văn bản luật chính thức (mục 2.1).
- Bài toán được đặt là phân loại nhị phân trên cặp câu (mục 3):
  - Input: premise `p` (câu trích từ điều, khoản, điểm của văn bản luật đang có hiệu lực) và hypothesis `h` (câu dựng ra, có thể diễn đạt lại, khái quát, cụ thể hoá hoặc mâu thuẫn với premise).
  - Output: `Entailment (1)` nếu `h` suy ra được từ `p` hoặc tương đương nghĩa; `Non-entailment (0)` nếu mâu thuẫn, không nhất quán hoặc "insufficient legal support".
- Ba đóng góp tác giả nêu (mục 1): bộ dữ liệu 42.012 cặp; quy trình bán tự động sinh và kiểm dữ liệu bằng LLM; benchmark nhiều nhóm mô hình.

## 2. Công nghệ sử dụng

| Thành phần | Chi tiết trong bài |
| --- | --- |
| Thu thập | Selenium (Python) crawl cổng luatvietnam.vn, lưu `.txt` (mục 4.1.1) |
| Tách premise | Luật dựa trên cấu trúc và từ khoá như "sau đây", "như sau", "bao gồm", "nghiêm cấm", "Trình tự" (Table 3) |
| Sinh hypothesis | Gemini-2.5 Flash, prompt theo kiểu suy luận từng bước, 9 luật Entailment và 10 luật Non-entailment (mục 4.1.5, Table 6) |
| Gán nhãn chéo | GPT-4o, DeepSeek-R1, LLaMA-4 Scout, mỗi mô hình một prompt riêng (mục 4.1.4) |
| Đo đồng thuận | Fleiss' Kappa giữa các mô hình (công thức 1) |
| Chống artifact | CafeBERT chạy thử kiểu hypothesis-only, PMI giữa token và nhãn, Gemini viết lại câu chứa token "mồi", kiểm bằng cosine similarity (mục 4.1.7, 4.2.5) |
| Mô hình encoder đa ngữ | mBERT, XLM-R (base, large), InfoXLM (base, large) (mục 5) |
| Mô hình tiếng Việt | PhoBERT (base, large), viBERT, CafeBERT (mục 5) |
| Transformer cải tiến | DeBERTa V3 (base, large) (mục 5) |
| LLM | Fine-tune Gemma-2 (bài không nêu kích thước). Zero-shot và few-shot với Gemma-3 và Qwen2.5; mục 7.3 gọi tên Gemma-3-4B-it và Qwen2.5-7B-Instruct |
| Siêu tham số fine-tune | Adam, lr 1e-5, batch 16 (train) / 32 (eval), gradient accumulation 2, 5 epoch, weight decay 0.01, FP16, chọn checkpoint theo dev (mục 6.1) |
| Độ đo | Accuracy và macro-F1 trên hai lớp (mục 6.2) |
| Phần cứng | Bài không nêu |
| Số shot trong few-shot, prompt few-shot | Bài không nêu |

## 3. Pipeline xử lý

### Pipeline bằng lời

Ví dụ minh hoạ, không lấy từ bài: premise là một khoản luật, "Người lao động làm việc đủ 12 tháng được nghỉ hằng năm 12 ngày làm việc". Hypothesis "Người làm đủ một năm có 12 ngày phép" là **Entailment**, vì suy ra được từ premise. Hypothesis "Người làm đủ một năm có 15 ngày phép" là **Non-entailment**.

Bài làm bộ dữ liệu qua 7 bước:

1. **Thu thập.** Lấy 514 văn bản luật từ luatvietnam.vn, tính đến 02/2025, bỏ văn bản sửa đổi, bổ sung.
2. **Làm sạch.** Bỏ văn bản hết hiệu lực, còn 168 văn bản. Xoá ký tự trang trí, chữ ký.
3. **Cắt premise.** Cắt theo khoản hoặc điểm, thêm ngữ cảnh điều khi cần. Được 20.860 premise.
4. **Chỉnh prompt.** Thử 6 vòng, mỗi vòng 50 mẫu, đến khi các người chấm đồng ý cao (kappa ≥ 0,85).
5. **Sinh hypothesis.** Gemini 2.5 Flash viết câu theo 19 luật. Có luật đúng, như đổi chủ động bị động, thay từ đồng nghĩa. Có luật sai, như đổi con số, đổi thời gian, thêm điều kiện mâu thuẫn.
6. **Gán lại nhãn.** Ba mô hình khác (GPT-4o, DeepSeek-R1, LLaMA-4) chấm lại, không thấy nhãn gốc. Ít nhất 2/3 đồng ý thì giữ, 1/3 thì người kiểm tay, 0/3 thì bỏ.
7. **Làm khó hơn.** Tìm các từ khiến mô hình đoán nhãn mà không cần đọc premise, ví dụ "không cần", rồi viết lại câu có các từ đó.

Cuối cùng chia train/dev/test sao cho mọi hypothesis của cùng một premise nằm chung một tập. Tổng cộng 42.012 cặp.

ULex dự định dùng dạng "điều luật + câu khẳng định -> Có/Không" để dạy Qwen chấm `ISSUP`. Hai vướng mắc: dữ liệu chưa công bố, và hypothesis do Gemini sinh.

### Chi tiết

Bảy bước (Figure 2, mục 4.1):

```mermaid
flowchart TD
  S1["(1) Crawl luatvietnam.vn<br/>514 văn bản, bỏ văn bản sửa đổi, bổ sung; đến 02/2025"] --> S2["(2) Tiền xử lý: bỏ tay văn bản hết hiệu lực, còn 168<br/>xoá ký tự trang trí, chữ ký"]
  S2 --> S3["(3) Tách premise theo luật cấu trúc (Table 3)<br/>ghi metadata (Table 4): 20.860 premise"]
  S3 --> S4["(4) Tối ưu prompt: 50 mẫu/vòng, 6 vòng<br/>chọn prompt có Fleiss' kappa ≥ 0,85"]
  S4 --> S5["(5) Gemini-2.5 Flash sinh hypothesis<br/>theo 19 luật sinh (Table 6)"]
  S5 --> S6{"(6) GPT-4o, DeepSeek-R1, LLaMA-4 Scout<br/>gán lại nhãn, không thấy nhãn gốc"}
  S6 -->|"≥ 2/3 đồng ý"| KEEP["Giữ"]
  S6 -->|"1/3"| HUM["Người kiểm tay"]
  S6 -->|"0/3"| DROP["Bỏ"]
  KEEP --> S7["(7) Kiểm độ khó: CafeBERT hypothesis-only, PMI token-nhãn<br/>Gemini viết lại câu có token mồi"]
  HUM --> S7
  S7 --> SPL["Chia 8:1:1, mọi hypothesis cùng premise vào cùng tập<br/>42.012 cặp"]
```

Chi tiết từng bước:

- Premise (mục 4.1.3): đơn vị nhỏ nhất là khoản; khoản có nhiều điểm thì lấy nội dung điểm, thêm ngữ cảnh khoản hoặc điều khi cần (điều cấm, chế tài, liệt kê phụ thuộc nhau). Premise là câu, không phải cả điều.
- Prompt (Table 5): kappa tăng qua 6 vòng: 0,67 -> 0,80 -> 0,83 -> 0,85 -> 0,85 -> 0,87. Vòng 6 thêm suy luận nhiều khoản.
- Luật sinh (Table 6): Entailment gồm đổi chủ động/bị động, thay từ đồng nghĩa pháp lý, đổi số tương đương, suy ra hệ quả logic, áp quy tắc chung vào trường hợp riêng, liên kết khoản liên quan. Non-entailment gồm đổi thực thể/thời gian/hành vi, thêm điều kiện mâu thuẫn, đổi số, lập luận sai, thêm giả định không có căn cứ, áp sai quy tắc chung, liên kết khoản không liên quan, câu độc lập không suy ra được.
- Kiểm nhãn (mục 4.1.6, Table 7): 92,45% mẫu có ít nhất 2 mô hình đồng ý, 79,34% cả 3 đồng ý. Tác giả ước tính mẫu "thực sự có vấn đề" khoảng 1,2%. Số người kiểm tay và cách kiểm: bài không nêu.
- Chống artifact (mục 4.1.7, 4.2.5): trước khi xử lý, CafeBERT đạt gần 90% accuracy (Table 8) và bản hypothesis-only có kết quả "competitive" (bài không nêu số). Token có PMI cao (Table 13, ví dụ "không cần", "Dù", "Khi", "Theo quy định") được viết lại bằng từ tương đương (Table 9). Cosine trung bình giữa câu cũ và mới là 0,883, 55,5% mẫu trên 0,9.
- Train/đánh giá (mục 6.1): fine-tune mỗi mô hình 5 epoch, đánh giá mỗi epoch, chọn theo dev, báo trên test. LLM chạy zero-shot, few-shot, hoặc fine-tune (Gemma-2).

## 4. Bộ dữ liệu

| Thuộc tính | Giá trị | Nguồn |
| --- | --- | --- |
| Tổng số cặp | 42.012 | Abstract, Table 11 |
| Train / Dev / Test | 34.121 / 4.160 / 3.731 (thực tế khoảng 81,2% / 9,9% / 8,9%, bài ghi 8:1:1) | Table 11, mục 4.1.8 |
| Số premise | 20.860 | Mục 4.1.3 |
| Văn bản nguồn | 168 văn bản còn hiệu lực đến 02/2025, từ 514 văn bản thu được | Mục 4.1.1, 4.1.2 |
| Lĩnh vực | 27 (nhiều nhất Administrative Organization 7.042 cặp; ít nhất Intellectual Property 207) | Table 10, Table 11 |
| Nhãn | Nhị phân: Entailment / Non-entailment | Mục 3 |
| Phân bố nhãn | Bài nói "balanced label distribution" nhưng không có bảng số theo nhãn | Mục 4.1.8, 4.2.5 |
| Độ dài TB premise / hypothesis | 43,08 / 43,74 token (đơn vị token: bài không nêu) | Mục 4.2.1 |
| Phân bố độ dài | Premise lệch phải, đa số 20-80 token, đuôi dài trên 200; hypothesis tập trung 25-60 | Mục 4.2.2, Figure 5 |
| Trùng từ (Entailment / Non-entailment) | Jaccard 28,71% / 18,43%; LCS 41,34% / 34,29%; tỉ lệ từ mới 60,00% / 75,39% | Table 12 |
| Trường dữ liệu | Law ID, Law Name, Law Date, Field of Law, Chapter, Section, Article, Clause, Point, Premise, Hypothesis, Label | Table 4 |
| Chống rò rỉ | Mọi hypothesis cùng premise nằm chung một tập | Mục 4.1.8 |

Lưu ý: Table 11 có chỗ không khớp. Dòng Natural Resources - Environment cộng ra 5.982 nhưng cột Total ghi 4.182; Sports - Health cộng ra 1.551 nhưng ghi 1.151. Hai dòng "Avg Premise Length" và "Avg Hypothesis Length" có số giống hệt nhau (43,05 / 43,52 / 42,83 / 43,08), khác với 43,74 ở mục 4.2.1.

## 5. Kết quả và điểm số

Kết quả chính trên ViLegalNLI (Table 14, %):

| Nhóm | Mô hình | Dev Acc | Dev F1 | Test Acc | Test F1 |
| --- | --- | --- | --- | --- | --- |
| Đa ngữ | XLM-R (base) | 84,34 | 84,18 | 83,65 | 83,43 |
| Đa ngữ | XLM-R (large) | 86,98 | 86,81 | 86,37 | 86,19 |
| Đa ngữ | mBERT | 80,41 | 79,83 | 79,36 | 78,75 |
| Đa ngữ | InfoXLM (base) | 83,96 | 83,65 | 83,25 | 82,85 |
| Đa ngữ | InfoXLM (large) | 89,24 | 89,15 | 87,98 | 87,85 |
| Tiếng Việt | PhoBERT (base) | 85,14 | 84,84 | 84,46 | 84,13 |
| Tiếng Việt | PhoBERT (large) | 86,13 | 85,97 | 84,98 | 84,78 |
| Tiếng Việt | viBERT | 75,00 | 74,24 | 74,53 | 73,54 |
| Tiếng Việt | CafeBERT | 87,56 | 87,44 | 87,49 | 87,36 |
| Transformer cải tiến | DeBERTa V3 (base) | 76,15 | 75,56 | 76,01 | 75,52 |
| Transformer cải tiến | DeBERTa V3 (large) | 86,16 | 85,98 | 85,35 | 85,18 |
| LLM zero-shot | Gemma-3 | 81,56 | 81,52 | 80,76 | 80,72 |
| LLM zero-shot | Qwen2.5 | 80,65 | 79,15 | 79,62 | 77,83 |
| LLM few-shot | Gemma-3 | 89,49 | 89,49 | 88,92 | 88,86 |
| LLM few-shot | **Qwen2.5** | **90,89** | **90,78** | **90,72** | **90,64** |
| LLM fine-tune | Gemma-2 | 84,11 | 82,46 | 83,74 | 81,80 |

Kết quả phụ:

- Trước khi chống artifact, CafeBERT đạt dev 89,91% / 89,78% F1, test 88,63% / 88,50% F1 (Table 8).
- Cross-domain (Table 15): XLM-R (large) test 87,55% acc, 87,52% F1; CafeBERT test 87,98% acc, 87,96% F1. Cả hai cao hơn in-domain một chút. Bài không nêu cụ thể lĩnh vực nào dùng để train, lĩnh vực nào để test.
- Phân tích lỗi (Table 16): 22% lỗi là Entailment bị đoán Non-entailment ở luật 6, 7 (hệ quả ngầm); 15% là Non-entailment bị đoán Entailment ở luật 1 (trùng từ nhiều); 13% là Entailment bị đoán sai ở luật 8, 9 (áp quy tắc chung, ghép nhiều khoản); 37% là thiên lệch của mô hình: Qwen2.5 zero-shot đoán Non-entailment khi không chắc (Figure 17).
- Theo nhãn (mục 7.3, Figure 12): đa số mô hình đúng hơn ở Non-entailment; Entailment khó hơn.
- Theo độ dài (mục 7.1, Figure 8): hypothesis 0-20 token khó nhất, 21-60 token tốt nhất.
- Theo lĩnh vực (mục 7.4, Figure 13): tài chính, thuế, chứng khoán, sở hữu trí tuệ khó hơn dân sự, hình sự, hành chính.

Nhận xét:

- Khoảng cách giữa các mô hình tốt nhất hẹp: từ CafeBERT (87,49) đến Qwen2.5 few-shot (90,72) chỉ hơn 3 điểm.
- LLM fine-tune (Gemma-2, 83,74) thua cả PhoBERT base và few-shot. Bài không nêu kích thước Gemma-2, có fine-tune toàn bộ hay LoRA, nên khó rút ra kết luận về fine-tune LLM nhỏ.
- Không có khoảng tin cậy, không chạy nhiều seed, không kiểm định thống kê.

## 6. Hạn chế

### 6.1. Tác giả tự nêu

Bài không có mục "Limitations" riêng. Các ý dưới đây lấy từ mục 7 và 8.

- Mô hình còn yếu ở suy luận ngầm, suy luận nhiều bước và cặp câu ít trùng từ (mục 8, Table 16).
- Khả năng chịu đổi lĩnh vực trong Table 15 "primarily reflects surface-level reasoning ability" (mục 7.6).
- Mới ở mức câu. Hướng tiếp: suy luận nhiều bước, ngoại lệ, phụ thuộc giữa các điều, và mở rộng lên mức đoạn và mức văn bản (mục 8).
- LLM zero-shot thiên về Non-entailment, cần prompt và hiệu chỉnh tốt hơn (mục 7.7).

### 6.2. Nhóm nhận thấy

- **Nhãn chủ yếu do LLM gán.** Hypothesis do Gemini-2.5 Flash sinh, nhãn gốc do Gemini đặt, ba LLM khác kiểm lại. Chỉ mẫu có đúng 1/3 mô hình đồng ý mới qua người (mục 4.1.6). Fleiss' kappa 0,87 là đồng thuận giữa các mô hình, không phải giữa người gán (Table 5). Bài không báo inter-annotator agreement của người.
- **Nhãn Entailment kém chắc hơn.** Chỉ 62,44% mẫu Entailment được cả 3 mô hình đồng ý, so với 93,28% của Non-entailment; 15,25% mẫu Entailment có bất đồng (Table 7).
- **Artifact có thể còn.** Kết quả hypothesis-only sau khi viết lại không được báo. Table 13 không ghi là đo trước hay sau khi xử lý. Bản thân luật sinh gắn với nhãn rõ (luật 10 chỉ sinh Non-entailment, Figure 6).
- **Lỗi trình bày.** Table 11 cộng không khớp (mục 4 ở trên). Ví dụ thứ hai của Table 2 có premise về công đoàn nhưng bản dịch tiếng Anh và tên luật ("54/2024/QH15 (Geology and Minerals)") nói về giấy phép khai thác khoáng sản. Tỉ lệ chia thực tế không đúng 8:1:1.
- **Thiếu chi tiết để tái lập.** Không có phần cứng, số shot, prompt few-shot, kích thước Gemma-2, prompt sinh và prompt gán nhãn (bài chỉ mô tả, không in prompt).
- **Dữ liệu chưa công khai, không có giấy phép.** Chỉ cấp "on reasonable request" (mục Data Availability). Bài cũng không bàn điều khoản sử dụng của luatvietnam.vn khi crawl bằng Selenium.
- **Hiệu lực văn bản.** Chỉ đúng đến 02/2025 và đã loại văn bản sửa đổi, bổ sung (mục 4.1.1, 4.1.2). Với bài toán NLI, nhãn chỉ phụ thuộc cặp premise-hypothesis nên ảnh hưởng nhỏ. Nhưng không nên coi premise là luật hiện hành.
- **NLI khác `ISSUP` của ULex.**
  - Premise là câu mức khoản/điểm, trung bình 43 token. `ISSUP` của ULex nhận cả nội dung một điều (`is_supported(claim, article)`, module.md mục `qa`), thường dài hơn nhiều. Đây là lệch phân phối giữa train và dùng thật.
  - Hypothesis được dựng có chủ đích theo 19 luật sinh. Câu của ULex do Gemini viết để trả lời câu hỏi, lỗi thường gặp có thể khác (thêm chi tiết ngoài điều, gộp ý nhiều điều).
  - Non-entailment gộp cả mâu thuẫn lẫn thiếu căn cứ. Điểm này lại hợp với `ISSUP` nhị phân: cả hai trường hợp đều phải bỏ câu.

## 7. Áp dụng vào ULex

### 7.1. Phần được dùng

| Phần của bài | Dùng ở đâu trong ULex | Căn cứ thiết kế |
| --- | --- | --- |
| Cặp premise-hypothesis có nhãn | Train nhãn `ISSUP` cho Qwen3-1.7B bằng QLoRA trên Kaggle | thiet-ke.md mục 6 (M1), tieu-chi-danh-gia.md mục 3.3; module.md mục `training` |
| Tập test của ViLegalNLI | Đo "accuracy và F1 của mô hình chấm trên tập test NLI", lập ma trận nhầm lẫn cho `ISSUP` | tieu-chi-danh-gia.md mục 3.5 |
| Table 14 | Mốc so sánh khi báo kết quả chấm: Qwen2.5 few-shot 90,72% acc, Gemma-2 fine-tune 83,74%, CafeBERT 87,49% | Bối cảnh cho báo cáo |
| Chia theo premise (mục 4.1.8) | Giữ nguyên chia train/dev/test gốc khi lấy mẫu, để không rò rỉ sang test | module.md: "Loại câu trùng hoặc gần trùng với bộ test" |

### 7.2. Cách chuyển nhãn

Theo module.md, `ISSUP` nhận (điều luật + phát biểu) và trả Có/Không:

| ViLegalNLI | Vai trò trong prompt `ISSUP` | Nhãn ULex |
| --- | --- | --- |
| Premise | Nội dung điều luật | |
| Hypothesis | Câu trả lời cần kiểm | |
| Entailment (1) | | Có |
| Non-entailment (0) | | Không |

- Chuyển 1-1, không cần nhãn thứ ba, vì `ISSUP` trong ULex là nhị phân và Non-entailment đã gồm cả "thiếu căn cứ".
- Prompt lúc train phải giống hệt prompt chấm trong backend, tắt chế độ suy nghĩ của Qwen3 (CLAUDE.md quy tắc 8).

### 7.3. Lấy mẫu

- Thiết kế cần tổng khoảng 2.000 mẫu Có/Không cho cả `ISREL` (VLSP 2025 NLI) và `ISSUP` (ViLegalNLI) (tieu-chi-danh-gia.md mục 3.3). Bài cho 34.121 mẫu train, dư nhiều.
- Nên lấy cân bằng hai nhãn, vì bài không công bố phân bố nhãn và Entailment kém chắc hơn (Table 7).
- Nên rải đều các lĩnh vực trong Table 10, vì một vài lĩnh vực chiếm phần lớn (Table 11).
- Nằm trong khoảng 100 mẫu kiểm tay của nhóm (module.md mục `training`). Ưu tiên soát mẫu Entailment và các luật sinh 6-9, nơi bài báo lỗi nhiều nhất (Table 16).

### 7.4. Điều cần lưu ý khi dùng

- **Quyền tải chưa có.** CLAUDE.md ghi quyền tải ViLegalNLI còn phải xác nhận; bài chỉ cấp dữ liệu theo yêu cầu. Nếu không được thì theo CLAUDE.md quay về Zalo Legal 2021. Nếu được thì tuân theo module.md: phi thương mại, không đăng lại dữ liệu, không công khai trọng số.
- **Hypothesis do Gemini sinh.** CLAUDE.md cấm "dùng câu trả lời của Gemini để train Qwen (điều khoản Gemini)". ViLegalNLI không phải câu trả lời của Gemini trong ULex, nhưng hypothesis là đầu ra Gemini-2.5 Flash (mục 4.1.5). Nhóm cần xác nhận điều khoản trước khi train; nhóm chưa kết luận được từ bài.
- **Lệch độ dài premise.** Train trên câu khoản/điểm nhưng chấm trên cả điều. Cần đo riêng trên 100 mẫu kiểm tay hoặc trên ALQAC để thấy ảnh hưởng, không chỉ dựa vào test ViLegalNLI.
- **Qwen gốc có thể từ chối nhiều.** Bài thấy Qwen2.5 zero-shot nghiêng về Non-entailment (Table 16, Type 4). Cấu hình B (`JUDGE=qwen-base`) có thể bỏ nhiều câu, tăng từ chối nhầm. Đây là điều cần kiểm khi so C với B (tieu-chi-danh-gia.md mục 3.6).

### 7.5. Phần không dùng

- Không tái lập quy trình sinh dữ liệu bằng Gemini và ba LLM gán nhãn: ngoài phạm vi, và CLAUDE.md cấm dùng đầu ra Gemini để train Qwen.
- Không crawl luatvietnam.vn hay trang nào khác. ULex chỉ nhận văn bản người dùng tải lên.
- Không dùng các encoder (PhoBERT, CafeBERT, XLM-R, InfoXLM) làm mô hình chấm. Thiết kế chọn Qwen3-1.7B GGUF qua `llama-server`.
- Không dùng metadata điều, khoản, điểm của ViLegalNLI làm kho luật hay cho `retrieval`. Kho luật và đánh giá hỏi đáp dùng tài liệu trong sổ và ALQAC 2025.
- Không dùng ViLegalNLI cho `ISREL`. `ISREL` dùng VLSP 2025 NLI (điều luật + câu hỏi).
