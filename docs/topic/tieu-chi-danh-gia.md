# Tiêu chí đánh giá ULex

Đánh giá ULex theo từng mục của [topic.md](topic.md). Mỗi mục gồm: yêu cầu của môn, ULex làm thế nào, trạng thái hiện tại. Ý tưởng và thiết kế hệ thống ở [thiet-ke.md](../system/thiet-ke.md).

Bỏ qua hai yêu cầu của hướng dẫn: số thành viên (nhóm 2 người) và các mốc thời gian. ULex là nhóm 5 người, nộp mọi sản phẩm ngày 15/01/2027 ([thiet-ke.md](../system/thiet-ke.md#7-nhóm-hạn-nộp-và-lịch)).

Cập nhật lần cuối: 02/01/2027. Kế hoạch đã sửa theo 10 điểm lệch ghi ở mục [Điểm lệch đã sửa](#điểm-lệch-đã-sửa).

## Cách đọc

| Trạng thái | Nghĩa |
| --- | --- |
| Đạt | Đã có sản phẩm hoặc kết quả kiểm được trong repo |
| Một phần | Đã có thiết kế, kế hoạch hoặc bản nháp, chưa đủ so với yêu cầu |
| Chưa đạt | Chưa có gì kiểm được |
| Chưa rõ | Chưa có thông tin để kết luận |

Hiện trạng repo: chỉ có tài liệu (`docs/`, `README.md`, `CLAUDE.md`). Chưa có `backend/`, `web/`, `training/`, `eval/`, `infra/`, `compose.yaml`; chưa có kết quả chạy hay số đo nào. Vì vậy mọi yêu cầu cần số liệu đều là "Chưa đạt".

## Tổng quan theo thang điểm (mục 7)

| Tiêu chí | Điểm tối đa | Trạng thái | Việc còn thiếu chính |
| --- | --- | --- | --- |
| 1. Phân tích & tái lập baseline | 20 | Một phần | Có phân tích InstructRAG; chưa chạy tái lập, chưa có bảng Reported vs Reproduced, chưa có `NXX_Audit.pdf` |
| 2. Tính đổi mới & nâng cấp kỹ thuật | 25 | Một phần | Có thiết kế M1, M2, M3 theo chuỗi hạn chế → giả thuyết → thiết kế; chưa có code, chưa train, chưa có bằng chứng |
| 3. Thực nghiệm & phân tích chuyên sâu | 20 | Một phần | Kế hoạch đủ: 3 seed mọi cấu hình, Baseline-FT cùng ngân sách, kiểm định, GFLOPs. Chưa chạy |
| 4. Khả năng triển khai & vận hành | 20 | Một phần | Kế hoạch đủ: model-only và end-to-end, Locust, năng lượng, gateway, cache, giám sát, fallback tự động, drift. Chưa làm, chưa đo |
| 5. Chất lượng bài viết & repository | 15 | Chưa đạt | Chưa có paper, code, Docker |

## 1. Ý tưởng và mục tiêu của đồ án

### 1.1. Ba câu hỏi

| Câu hỏi | ULex trả lời bằng | Trạng thái |
| --- | --- | --- |
| Q1. Paper gốc làm được gì, chưa làm được gì? | Phân tích InstructRAG ([instructrag.md](../paper/phan-tich/instructrag.md) mục 5-6), bảng hạn chế ở [thiet-ke.md](../system/thiet-ke.md#6-cải-tiến-so-với-instructrag) mục 6 | Một phần: có lập luận, chưa có số tái lập |
| Q2. Nhóm nâng cấp được gì, bằng số liệu? | Ablation trên ALQAC và tập con PopQA (mục 3.6) | Chưa đạt |
| Q3. Nếu triển khai, dùng mô hình nào, chi phí bao nhiêu? | Đo vận hành, bảng /16, câu khuyến nghị (mục 4) | Chưa đạt |

### 1.3. Mức hoàn thành ULex nhắm tới

| Hạng mục | Mức nhắm theo kế hoạch | Lý do | Trạng thái |
| --- | --- | --- | --- |
| Paper gốc | Xuất sắc | InstructRAG ICLR 2025, CORE A\*, công bố 2025 | Đạt (về lựa chọn) |
| Tái lập | Đạt | Chỉ chạy tập con PopQA, TriviaQA từ checkpoint, không train lại | Chưa đạt |
| Nâng cấp | Khá - Giỏi | 3 cải tiến, ablation 3 seed + kiểm định thống kê | Chưa đạt |
| Dữ liệu Việt Nam | Khá - Giỏi, gần Xuất sắc | ALQAC, VLSP, ViLegalNLI công khai + 50 câu tự làm có data card, κ | Chưa đạt |
| Vận hành | Khá - Giỏi, một phần Xuất sắc | P50/P95/P99, VRAM, throughput, chi phí, drift; load test thật bằng Locust, kế hoạch A/B. Không so 2 serving engine | Chưa đạt |
| Triển khai | Khá - Giỏi, một phần Xuất sắc | compose có Nginx, Redis, Prometheus + Grafana; dashboard giám sát và fallback bộ chấm chạy thật. Không demo công khai | Chưa đạt |

## 2. Giai đoạn 1 - Chọn và thẩm định paper gốc

### 2.1. Tiêu chuẩn chọn paper

| Tiêu chuẩn | ULex | Trạng thái |
| --- | --- | --- |
| Hạng công bố | InstructRAG, ICLR 2025 (CORE A\*) | Đạt. Cần ảnh chụp tra cứu portal.core.edu.au cho phiếu đề cương |
| Thời gian | ICLR 2025 (sau 10/2023), tính theo ngày xuất bản chính thức | Đạt |
| Khả năng tái lập | Code chính thức https://github.com/weizhepei/InstructRAG, giấy phép MIT, có checkpoint `meng-lab/*-InstructRAG-FT` | Đạt |
| Vừa sức tính toán | Chạy checkpoint Llama-3-8B fp16 trên Kaggle 2×T4 bằng vLLM, tập con sao cho ≤ 10 GPU-giờ | Một phần: chưa chạy thử để xác nhận GPU-giờ |
| Tính ứng dụng | "Ở Việt Nam, bài toán này xuất hiện khi người dân tra luật bằng lời thường, và khác bài gốc ở chỗ câu trả lời phải dẫn đúng điều luật tiếng Việt và phải từ chối khi không có căn cứ." | Đạt |
| Không trùng | Đăng ký trên Classroom | Chưa rõ |
| Bẫy "paper đã lỗi thời" | Chưa kiểm các bài trích dẫn InstructRAG | Chưa rõ |

### 2.3. Báo cáo thẩm định

- Yêu cầu: 2-3 trang, bốn trục Novelty, Assumptions, Bottlenecks, Limitations, mỗi trục có bằng chứng trích từ paper.
- ULex: bằng chứng đã có ở [instructrag.md](../paper/phan-tich/instructrag.md) mục 5-6. Các hạn chế ở [thiet-ke.md](../system/thiet-ke.md#6-cải-tiến-so-với-instructrag) mục 6 là kết luận của báo cáo này.
- Trạng thái: Một phần. Chưa viết thành `NXX_Audit.pdf`.

### 2.4. Tái lập kết quả

Kế hoạch:

- Dùng checkpoint chính thức `meng-lab/PopQA-InstructRAG-FT`, `meng-lab/TriviaQA-InstructRAG-FT` (Llama-3-8B-Instruct) và bản InstructRAG-ICL không train. Không train lại, vì bản gốc cần 4 H100.
- Môi trường: cài đúng phiên bản thư viện trong repo gốc trước. Chỉ đổi phiên bản khi không chạy được trên T4; khi đổi, lập bảng "phiên bản gốc / phiên bản dùng / lý do". T4 không hỗ trợ bf16 nên buộc chạy fp16; đây là khác biệt do phần cứng, ghi rõ trong báo cáo.
- Chạy trên Kaggle 2×T4 (vLLM chia mô hình ra hai GPU, fp16). Tập con PopQA và TriviaQA chốt trong đề cương, sao cho cả lần chạy vừa 10 GPU-giờ. Tập con PopQA này dùng lại ở mục 3.6 để so Full với InstructRAG-FT.
- Dùng đúng passage tìm sẵn (top 5 Contriever), prompt Table 10 (ICL, 2 ví dụ) và Table 11 (FT, không ví dụ), giải mã greedy như bài, accuracy theo substring như repo gốc. Llama-3 cần xin quyền tải trên Hugging Face.
- Bảng Reported vs Reproduced gồm bốn dòng Llama-3-8B ở Table 3. Sai số tương đối phải ≤ 5%:

  | Dòng            | Tập      | Reported | Khoảng đạt    | Reproduced | Trạng thái |
  | --------------- | -------- | -------- | ------------- | ---------- | ---------- |
  | InstructRAG-FT  | PopQA    | 66,2     | 62,89 - 69,51 | -          | Chưa chạy  |
  | InstructRAG-FT  | TriviaQA | 78,5     | 74,58 - 82,43 | -          | Chưa chạy  |
  | InstructRAG-ICL | PopQA    | 64,2     | 60,99 - 67,41 | -          | Chưa chạy  |
  | InstructRAG-ICL | TriviaQA | 76,8     | 72,96 - 80,64 | -          | Chưa chạy  |

- Lệch quá 5% thì tìm nguyên nhân. Các nguồn lệch đã biết trước: fp16 thay bf16, có thể phải đổi phiên bản vLLM, và ULex chạy tập con thay vì đủ tập test.
- Ghi seed, phiên bản thư viện, phần cứng, thời gian chạy.

Trạng thái: Chưa đạt.

### Sản phẩm Giai đoạn 1

| Sản phẩm | Trạng thái |
| --- | --- |
| Phiếu đề cương 1 trang (Phụ lục A) | Chưa đạt. Xem các ô còn thiếu ở [Phụ lục A](#phụ-lục-a-phiếu-đề-cương) |
| Báo cáo thẩm định 2-3 trang | Một phần |
| Notebook/script tái lập kèm log và bảng Reported vs Reproduced | Chưa đạt |

## 3. Giai đoạn 2 - Nâng cấp mô hình và bản địa hoá

### 3.1. Nguyên tắc

| Yêu cầu | ULex | Trạng thái |
| --- | --- | --- |
| ≥ 2 cải tiến kỹ thuật, không chỉ đổi siêu tham số | M1 (bộ chấm QLoRA), M2 (tìm lại một lần), M3 (kiểm chứng từng câu, code quyết định) | Một phần: có thiết kế |
| Chuỗi hạn chế → giả thuyết → thiết kế → bằng chứng | Có đủ ba bước đầu ở [thiet-ke.md](../system/thiet-ke.md#6-cải-tiến-so-với-instructrag) mục 6; bằng chứng là các cặp ablation ở mục 3.6 | Một phần: chưa có bằng chứng |
| ≥ 1 cải tiến gắn với dữ liệu Việt Nam | M1 train trên NLI luật tiếng Việt | Một phần |

Bằng chứng dự kiến cho từng cải tiến:

| Cải tiến | So sánh | Thêm |
| --- | --- | --- |
| M1 | C so với B trên ALQAC | Accuracy, F1 của bộ chấm trên tập test NLI: `qwen-base`, `qwen` (3 seed), `qwen-8b` |
| M2 | B2 so với B, Full so với C | Báo riêng 30 câu nhiều điều |
| M3 | B so với A trên ALQAC | Ma trận nhầm lẫn của quyết định cuối |

### 3.3. Dữ liệu tại Việt Nam

Kế hoạch:

- Train M1: khoảng 2.000 mẫu Có/Không ([module.md](../system/module.md#training)).
  - `ISREL` lấy từ VLSP 2025 NLI, cặp điều luật và câu hỏi.
  - `ISSUP` lấy từ ViLegalNLI, cặp điều luật và phát biểu.
  - Giữ riêng một tập test NLI từ cùng nguồn để chấm accuracy, F1 của bộ chấm.
  - Loại mẫu trùng hoặc gần trùng với 220 câu ALQAC bên dưới.
- Train Baseline-FT: câu train của ALQAC 2025 có đáp án chuẩn, loại câu trùng hoặc gần trùng với 220 câu đánh giá. Lý do do Llama-3-8B-Instruct tự sinh, không dùng mô hình đóng ([module.md](../system/module.md#training)).
- Đánh giá: 200 câu ALQAC 2025, gồm 120 câu một điều, 30 câu nhiều điều và 50 câu bẫy. Thêm 20 câu khác để chỉnh prompt và làm ví dụ ICL. 20 câu này không nằm trong 200 câu chấm điểm. Không tải được ALQAC 2025 thì dùng Zalo Legal 2021, giữ nguyên cách chia.
- Kho luật: nạp văn bản luật của ALQAC vào một sổ qua `ingest`. Câu bẫy chạy trên sổ thứ hai, giống hệt sổ đầu nhưng bỏ các điều đúng của 50 câu bẫy. Hai sổ dùng chung bộ tìm.
- Nhãn đúng: câu thường là `answered` và danh sách điều đúng; câu bẫy là `refused`.
- Dữ liệu nhóm tự làm gồm 50 câu bẫy và 100 mẫu train kiểm tay:
  - có hướng dẫn gán nhãn viết thành văn bản;
  - 20% số mẫu do hai người gán độc lập, báo Cohen's κ (mục tiêu ≥ 0,6);
  - có data card gồm nguồn, giấy phép, số mẫu, phân phối nhãn, cách chia;
  - chỉ dùng văn bản luật công khai, không có dữ liệu cá nhân.

| Yêu cầu | Trạng thái |
| --- | --- |
| Kiểm giấy phép bộ dữ liệu | Chưa rõ: quyền tải VLSP 2025, ViLegalNLI, ALQAC 2025 còn phải xác nhận; chưa rõ tập train ALQAC 2025 có đáp án đủ để sinh lý do |
| Tuân thủ Luật 91/2025/QH15 | Đạt về thiết kế: chỉ dùng văn bản luật công khai, không có dữ liệu cá nhân |
| Hướng dẫn gán nhãn bằng văn bản | Chưa đạt |
| 10-20% mẫu gán kép, báo κ ≥ 0,6 | Chưa đạt |
| Data card | Chưa đạt |

### 3.4. Yêu cầu về kết quả

| Tập | Yêu cầu của môn | Cách ULex đo | Trạng thái |
| --- | --- | --- | --- |
| Benchmark gốc | ≥ bài gốc, hoặc ngang (trong độ lệch chuẩn) nhưng giảm ≥ 30% FLOPs hoặc bộ nhớ | Full (3 seed) trên tập con PopQA so với InstructRAG-FT đã tái lập | Chưa đạt |
| Dữ liệu VN | Vượt trội rõ rệt so với paper gốc chạy trên cùng dữ liệu VN, có kiểm định | Full so với Baseline-FT (kết luận chính, cùng ngân sách huấn luyện) và so với Baseline (ICL): p < 0,05 ở cả từ chối đúng (McNemar) và trích đúng điều (paired bootstrap), ở cả 3 cặp seed | Chưa đạt |

Ghi chú cho tập con PopQA:

- Mỗi câu dùng đúng 5 passage của mục 2.4 làm 5 điều, không tìm trong sổ. Vì thế vòng tìm lại không lấy được tài liệu mới. Trên PopQA, Full thực chất chỉ đo M1 và M3.
- Prompt viết yêu cầu trả lời bằng ngôn ngữ của câu hỏi. Accuracy tính theo substring trên chuỗi nối các câu trả lời. Câu `refused` tính là sai.
- Qwen train trên luật tiếng Việt, còn PopQA là tiếng Anh, lấy từ Wikipedia. Đây là dữ liệu ngoài miền, phải nêu khi diễn giải.
- Bên InstructRAG dùng số tái lập greedy đúng giao thức bài, nên chỉ có một giá trị. "Ngang" nghĩa là chênh lệch nằm trong độ lệch chuẩn 3 seed của Full.
- Báo thêm tỷ lệ từ chối và accuracy trên các câu đã trả lời, vì InstructRAG không từ chối. Accuracy theo substring thiên vị câu dài (Phụ lục A của paper), nên Full trả lời ngắn hoặc từ chối sẽ bị thiệt.
- Bộ nhớ và FLOPs: Full gồm Qwen3-8B Q4_K_M và Qwen3-1.7B Q8. So với InstructRAG-FT fp16 như bài thì VRAM giảm nhiều, nhưng chủ yếu nhờ lượng tử hoá, báo cáo phải nói rõ. So thêm ở cùng mức lượng tử (Llama-3-8B Q4_K_M): khi đó Full nặng hơn vì có thêm bộ chấm và nhiều lời gọi hơn, nên điều kiện giảm 30% khó đạt và Full phải đạt bằng accuracy.
- Rủi ro: đây là yêu cầu dễ trượt nhất. Không đạt thì báo cáo trung thực.

### 3.5. Giao thức thực nghiệm

Kế hoạch:

- Mọi cấu hình dùng chung: kho luật và bge-m3 Q8, `k = 8`; kết quả tách câu hỏi (greedy, tách một lần rồi lưu); cùng phần cứng đánh giá.
- 3 seed cho mọi cấu hình trên ALQAC:
  - Bộ viết lấy mẫu với `WRITER_SEED` = 1, 2, 3. Qwen3-8B dùng tham số khuyên dùng cho chế độ không suy nghĩ (`temperature` 0.7, `top_p` 0.8, `top_k` 20); model card của Qwen3 khuyên không dùng greedy. Llama-3-8B-Instruct (Baseline, Baseline-FT) dùng `generation_config` mặc định của nó.
  - Cấu hình có mô hình train (C, Full, Baseline-FT) ghép seed train i với seed bộ viết i.
  - Bộ chấm luôn `temperature` 0.
  - Báo trung bình ± độ lệch chuẩn qua 3 seed, không chọn seed đẹp nhất.
- Cùng ngân sách huấn luyện: thêm Baseline-FT. Llama-3-8B-Instruct train QLoRA kiểu InstructRAG-FT trên câu train ALQAC, trần GPU-giờ mỗi seed bằng GPU-giờ thực đo của QLoRA bộ chấm ([module.md](../system/module.md#training)). Ghi GPU-giờ của mọi lần train, so với ngân sách của InstructRAG-FT gốc (4 H100).
- Lưu kết quả của mô hình viết theo nội dung đầu vào và seed. Các cấu hình cùng đầu vào, cùng seed dùng chung kết quả. Ví dụ lượt một của B2 trùng với B, lượt một của Full trùng với C.
- Mọi lần chạy đánh giá đặt `CACHE=off`, `JUDGE_FALLBACK=none`.
- Kiểm định: McNemar cho quyết định từ chối; paired bootstrap 10.000 lần cho trích đúng điều và tìm đủ điều; ngưỡng p < 0,05. Kiểm từng cặp seed (seed i với seed i) và báo cả ba kết quả. Các cặp cần kiểm: Full so với Baseline-FT và Full so với Baseline (kết luận chính), B so với A (M3), C so với B (M1), B2 so với B (M2).
- Chỉ số trên ALQAC:
  - Trích đúng điều: trong các điều câu trả lời trích, bao nhiêu phần là điều đúng. Tính trên câu thường có trả lời.
  - Tìm đủ điều: trong các điều đúng, bao nhiêu phần được trích.
  - Từ chối đúng: tỷ lệ câu bẫy có `refused`.
  - Từ chối nhầm: tỷ lệ câu thường có `refused`.
  - `partial` tính là có trả lời. Mọi chỉ số báo thêm riêng cho 30 câu nhiều điều.
- Chỉ số bộ chấm: accuracy và F1 của `ISREL`, `ISSUP` trên tập test NLI, chạy trên chính bản GGUF.
- Phân tích lỗi:
  - Đường cong loss train/val của cả 3 seed, cho bộ chấm và Baseline-FT.
  - Ma trận nhầm lẫn cho `ISREL` trên ALQAC (nhãn đúng là điều có thuộc danh sách điều đúng không), `ISSUP` trên tập test NLI, và quyết định cuối so với nhãn `answered` hoặc `refused` mong đợi.
  - Đọc trace của 10-20 câu Full sai, xếp theo nguyên nhân: tìm sót (điều đúng không có trong 8 điều), chấm sai (`ISREL` hoặc `ISSUP` sai), viết sai (Qwen3-8B gắn nhầm điều hoặc viết sai nội dung).
- Mọi con số truy được về `eval/results/<cấu hình>/seed-<n>/`: config, log, kết quả và trace từng câu.
- Chạy hàng loạt phải ước lượng GPU-giờ và báo trước:
  - Trên 200 câu ALQAC, mỗi seed, nhờ lưu kết quả, Qwen3-8B có trần khoảng 2.600 lời gọi (200 viết lại câu tìm, 2.200 viết; 200 lời gọi tách chỉ chạy một lần). Ba seed: khoảng 7.600 lời gọi.
  - D thêm tối đa 16 lời gọi `ISREL` mỗi câu và một lời gọi `ISSUP` cho mỗi câu được viết, đều trên Qwen3-8B, nhân 3 seed.
  - Baseline và Baseline-FT: 200 lời gọi Llama-3-8B mỗi seed mỗi cấu hình, tổng 1.200 lời gọi.
  - Đo tốc độ thật trên 20 câu chỉnh prompt rồi nhân lên, đối chiếu hạn mức GPU-giờ hằng tuần của Kaggle. PopQA tính riêng theo kích thước tập con.

| Yêu cầu của môn | Trạng thái |
| --- | --- |
| Cùng cách chia dữ liệu, cùng phần cứng đánh giá | Một phần: có kế hoạch |
| Cùng ngân sách huấn luyện | Một phần: có kế hoạch (Baseline-FT cùng trần GPU-giờ) |
| ≥ 3 seed, trung bình ± độ lệch chuẩn | Một phần: có kế hoạch cho mọi cấu hình trên ALQAC |
| Kiểm định thống kê | Một phần: có kế hoạch |
| Đường cong hội tụ | Một phần: có kế hoạch |
| Phân tích lỗi: ma trận nhầm lẫn, 10-20 ví dụ sai | Một phần: có kế hoạch |
| Mọi con số truy được về log | Một phần: có kế hoạch |

### 3.6. Ma trận ablation

Lộ trình từ InstructRAG lên ULex. Mỗi bậc chỉ đổi một thành phần so với bậc trước, nên chênh lệch giữa hai bậc liền nhau là tác dụng của thành phần đó. Baseline-FT là mốc so sánh cùng ngân sách huấn luyện.

```
InstructRAG gốc ─> Baseline ─> A ─> B (+M3) ─┬─> C  (+M1) ─┬─> Full (M1 + M2 + M3)
(PopQA, TriviaQA)  (ALQAC)                   └─> B2 (+M2) ─┘
                   Baseline-FT (ALQAC, cùng trần GPU-giờ với M1)
```

| Cấu hình | M1 | M2 | M3 | Bộ viết | Bộ chấm | Cách chạy |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline | | | | Llama-3-8B-Instruct, ICL | Không có, lọc ngay trong lượt sinh | `WRITER=instructrag-icl JUDGE=none RETRY=0` |
| Baseline-FT | | | | Llama-3-8B-Instruct, QLoRA kiểu InstructRAG-FT | Không có, lọc ngay trong lượt sinh | `WRITER=instructrag-ft JUDGE=none RETRY=0` |
| A | không | không | không | Qwen3-8B | Không | `WRITER=qwen JUDGE=none RETRY=0` |
| B | không | không | có | Qwen3-8B | Qwen3-1.7B gốc | `JUDGE=qwen-base RETRY=0` |
| C | có | không | có | Qwen3-8B | Qwen3-1.7B đã train | `JUDGE=qwen RETRY=0` |
| B2 | không | có | có | Qwen3-8B | Qwen3-1.7B gốc | `JUDGE=qwen-base RETRY=1` |
| Full | có | có | có | Qwen3-8B | Qwen3-1.7B đã train | `JUDGE=qwen RETRY=1`, sản phẩm chính |
| D | | | | Qwen3-8B | Qwen3-8B (chính bộ viết) | `JUDGE=qwen-8b RETRY=1`, tham khảo: mô hình lớn tự chấm so với mô hình nhỏ đã train |

Mọi cấu hình chạy 3 seed. Bậc A không tính là cải tiến: chỉ đổi mô hình viết sang Qwen3-8B cùng cỡ. A có dòng riêng để tách tác dụng của việc đổi mô hình viết khỏi ba cải tiến.

Có ba cải tiến nên thêm các dòng "Full − Mi":

| Dòng | Cấu hình | Ghi chú |
| --- | --- | --- |
| Full − M1 | B2 | |
| Full − M2 | C | |
| Full − M3 | `JUDGE=none RETRY=1` | Không chấm thì không câu nào bị bỏ, nên vòng tìm lại không chạy và kết quả trùng A. Chạy một lần mỗi seed để xác nhận, trùng thì báo chung với A |

Cách chạy Baseline trên ALQAC:

- Prompt Table 10 dịch sang tiếng Việt. Giữ câu "trả lời bằng kiến thức riêng", vì đó là hành vi gốc cần so.
- Hai ví dụ ICL làm theo đúng cách của bài. Llama-3-8B sinh lý do bằng prompt Table 7, có đáp án chuẩn, trên 20 câu chỉnh prompt. Nhóm chọn hai lý do đúng.
- Tám điều đánh số [1]-[8] trong prompt. Điều được trích là các số mà lý do nêu là hữu ích, lấy bằng regex.
- Baseline và Baseline-FT không có trạng thái từ chối, nên mọi câu tính là trả lời.
- Cả hai chạy qua cùng pipeline `qa`, nên cùng cách đo latency, token và GFLOPs với các cấu hình khác.

Cột của bảng:

- Bốn chỉ số trên ALQAC (mục 3.5), trung bình ± độ lệch chuẩn qua 3 seed.
- Accuracy trên tập con PopQA, chỉ cho Baseline và Full (bên Baseline lấy số InstructRAG-FT và ICL đã tái lập ở mục 2.4).
- Params (M): tổng tham số các mô hình chạy tại chỗ trong cấu hình.
- GFLOPs mỗi câu hỏi = Σ trên mọi lời gọi mô hình của câu đó 2 × N × (token vào + token ra) / 10⁹, với N là số tham số không tính embedding theo model card, token lấy từ trace. Đây là xấp xỉ 2N FLOPs mỗi token của Kaplan et al. (2020), bỏ qua phần attention tăng theo độ dài ngữ cảnh; ghi rõ khi báo cáo. MACs = FLOPs / 2.
- VRAM đỉnh, latency P95 (đo theo mục 4).
- Số lời gọi mô hình viết trung bình mỗi câu.

| Yêu cầu của mẫu ablation | Trạng thái |
| --- | --- |
| Mỗi cải tiến có dòng riêng | Một phần: có thiết kế |
| Dòng "Full − Mi" khi có 3 cải tiến | Một phần: có thiết kế |
| Cột Params (M), GFLOPs, Latency P95 | Một phần: có thiết kế |
| Mọi ô metric là trung bình ± độ lệch chuẩn qua ≥ 3 seed | Một phần: có thiết kế |
| Có số liệu | Chưa đạt |

## 4. Giai đoạn 3 - Đánh giá dưới góc độ vận hành thực tế

### 4.1-4.2. Hai hệ chỉ số và quy trình đo

Kế hoạch:

- Môi trường đo: một Kaggle 2×T4 cho mọi mô hình và mọi phép đo. Ghi CPU, GPU, RAM, phiên bản driver/CUDA, phiên bản `llama-server`. Bộ viết (Qwen3-8B hoặc Llama-3-8B, cùng Q4_K_M) trên GPU 0; bộ chấm Qwen3-1.7B Q8 và bge-m3 Q8 trên GPU 1. Nếu InstructRAG không chuyển được sang GGUF thì dùng vLLM như repo gốc, và ghi rõ.
- So sánh: Baseline, Baseline-FT và Full. Bảng đối đầu lấy Baseline-FT làm "paper gốc" vì đó là phương pháp chính của bài; Baseline (ICL) báo kèm.
- Model-only (`eval/bench/latency.py`): gọi thẳng từng `llama-server`, warm-up 50 request, sau đó đo 1.000 request thật lấy từ tập đánh giá cho mỗi mô hình. Báo P50, P95, P99.
- End-to-end: Locust (`eval/bench/locustfile.py`) gọi `/ask` qua Nginx, đọc luồng NDJSON đến dòng `result`. Kaggle không chạy được Docker, nên cài PostgreSQL + pgvector, Redis và Nginx bằng `apt`, chạy backend và ba `llama-server` trực tiếp với đúng cấu hình của `compose.yaml`, và ghi rõ khác biệt (ví dụ phiên bản PostgreSQL). Không cài được thì thuê một máy GPU theo giờ chạy `docker compose up`, đo cả ba cấu hình trên máy đó, ghi giá thuê. Warm-up 20 request, sau đó ≥ 1.000 request `/ask` tính gộp các bậc tải, câu hỏi lấy vòng trong 200 câu đánh giá, `CACHE=off`. Ước lượng thời gian trên 20 câu trước, vượt hạn mức GPU-giờ thì báo nhóm trước khi chạy.
- Throughput: Locust tăng dần số người dùng đồng thời 1, 2, 4, 8, 16. Ghi RPS cao nhất mà P99 end-to-end còn dưới SLO; SLO chốt trong đề cương sau khi đo 20 câu chỉnh prompt. Báo thêm tokens/giây của bộ viết. Chạy thêm một lượt `CACHE=on` để báo tỷ lệ trúng cache và latency khi trúng.
- Bộ nhớ: VRAM đỉnh (`nvidia-smi`), RAM tiến trình, dung lượng file GGUF.
- Năng lượng (`eval/bench/power.py`): đọc `power.draw` của cả hai GPU từ `nvidia-smi` mỗi 100 ms trong lúc đo throughput; Wh/request = Σ (công suất × Δt) / 3.600 / số request.
- Efficiency: GFLOPs và MACs mỗi câu hỏi như mục 3.6.
- Chi phí cho 10⁶ request = giá thuê máy theo giờ ÷ (RPS bền vững × 3.600) × 10⁶. Không có tiền token vì mọi mô hình chạy tại chỗ. Ghi nguồn giá tại thời điểm viết.

| Bước đo của môn | Trạng thái |
| --- | --- |
| 1. Cùng một máy cho mọi mô hình, ghi CPU, GPU, RAM, driver/CUDA | Một phần: có kế hoạch |
| 2. Warm-up 20-50 request | Một phần: có kế hoạch |
| 3. ≥ 1.000 request dữ liệu thật, báo P50/P95/P99 | Một phần: có kế hoạch cho cả model-only và end-to-end |
| 4. Tách model-only và end-to-end | Một phần: có kế hoạch |
| 5. Throughput bằng Locust, RPS cao nhất mà P99 dưới SLO | Một phần: có kế hoạch; SLO chưa chốt |
| 6. VRAM đỉnh, RAM tiến trình, kích thước file mô hình | Một phần: có kế hoạch |
| 7. Năng lượng (khuyến khích) | Một phần: có kế hoạch |
| Efficiency: MACs/FLOPs | Một phần: có kế hoạch |
| Chi phí / 10⁶ request, ghi nguồn giá | Một phần: có kế hoạch |
| Có số liệu cho cả hai mô hình | Chưa đạt |

### 4.3. Kiến trúc triển khai

Bối cảnh giả định: cổng tra cứu luật của một cơ quan hoặc văn phòng luật, chạy on-prem trên một máy một GPU.

| Thành phần của Hình 2 | ULex | Xây thật |
| --- | --- | --- |
| Client | Web React | Có |
| API Gateway | Nginx: phục vụ web, chuyển `/api`, giới hạn tần suất; đăng nhập do backend làm | Có |
| Inference API | FastAPI modular monolith | Có |
| Model Serving | Ba `llama-server` | Có |
| Cache | Redis, cache câu trả lời theo sổ và phiên bản tài liệu | Có |
| Monitoring | Prometheus + Grafana, một dashboard dựng sẵn | Có |
| Fallback model | `FallbackJudge`: bộ chấm lỗi hoặc quá thời gian thì chấm bằng Qwen3-8B; thiếu căn cứ thì từ chối và gợi ý hỏi người có chuyên môn | Có |
| Drift detector | `eval/drift.py` chạy theo tuần trên `qa_logs` | Có (script) |
| Message Queue | Không cần: nạp tài liệu đã chạy bằng worker nền, database là hàng đợi | Chỉ mô tả |
| Model Registry | GGUF đặt tên theo phiên bản và seed, ghi SHA-256 trong config của `eval/results/`; không dùng MLflow | Chỉ mô tả |

- Cần vẽ sơ đồ triển khai theo khung Hình 2 cho bảng trên. Sơ đồ hệ thống hiện có: [tong-quat.html](../system/diagram/tong-quat.html).
- Trạng thái: Một phần (có thiết kế, chưa có sơ đồ triển khai, chưa xây).

### 4.4. Phân tích rủi ro vận hành

| Rủi ro | Kế hoạch ULex | Trạng thái |
| --- | --- | --- |
| Data drift / concept drift | Biến dễ trôi: luật mới thay luật cũ, cách hỏi mới. `eval/drift.py` so từng tuần với tuần tham chiếu (tập đánh giá): PSI và kiểm định KS trên điểm cosine của điều top-1 và độ dài câu hỏi; theo dõi tỷ lệ `refused` và tỷ lệ câu bị `ISSUP` bỏ. Cảnh báo khi PSI > 0,2 hoặc KS p < 0,01. Chính sách huấn luyện lại: PSI > 0,2 hai tuần liền hoặc tỷ lệ `refused` tăng quá 10 điểm so với tham chiếu thì gán nhãn 50 câu gần nhất; bộ chấm sai trên các câu đó nhiều hơn 5 điểm so với tập test NLI thì bổ sung mẫu và train lại; chỉ thay bản mới khi không kém trên tập test cũ | Một phần: có kế hoạch |
| A/B testing & canary | Hai dịch vụ `app` khác `JUDGE`, Nginx `split_clients` chuyển dần 5% -> 25% -> 100%. Chỉ số quyết định: tỷ lệ `refused`, tỷ lệ lỗi, P99 và tỷ lệ fallback. Rollback khi tỷ lệ lỗi hoặc P99 vượt bản cũ quá 20%, hoặc tỷ lệ `refused` lệch quá 10 điểm | Một phần: có kế hoạch, chỉ mô tả |
| Fallback | Như mục 4.3. Ngưỡng `JUDGE_TIMEOUT` = 10 giây: một lời gọi chấm dự kiến dưới 1 giây, nên 10 giây nghĩa là server treo hoặc quá tải; sau khi đo đặt lại bằng 3 × P99 model-only. Lỗi mô hình vẫn báo là lỗi, không đổi thành từ chối. Bộ viết không có bản dự phòng | Một phần: có thiết kế |
| Bảo mật & quyền riêng tư | Chỉ nhận văn bản luật công khai; chạy on-prem; cache và `qa_logs` gắn với sổ đã kiểm chủ; chỉ chủ sổ và quản trị viên xem được; `qa_logs` giữ 90 ngày, cache 24 giờ | Một phần: có kế hoạch |

### 4.5. Bảng chấm sẵn sàng triển khai

Chưa chấm, vì chưa có số đo. Bảng sẽ điền sau khi đo.

| # | Tiêu chí | InstructRAG (Baseline-FT) | ULex (Full) | Bằng chứng sẽ dùng |
| --- | --- | --- | --- | --- |
| 1 | Latency P99 đạt SLO của bài toán VN | - | - | Đo model-only và end-to-end, SLO trong đề cương |
| 2 | Throughput đủ cho tải dự kiến | - | - | RPS tại P99 < SLO |
| 3 | Chạy được trên phần cứng mục tiêu | - | - | VRAM đỉnh, dung lượng GGUF |
| 4 | Chi phí / 10⁶ request chấp nhận được | - | - | Công thức chi phí, nguồn giá |
| 5 | Bền vững với nhiễu và dữ liệu VN | - | - | Chỉ số ALQAC, câu bẫy, câu nhiều điều |
| 6 | Có cơ chế giám sát drift và fallback | - | - | Dashboard Grafana, `eval/drift.py`, `FallbackJudge` |
| 7 | Tái lập bằng một lệnh (Docker) | - | - | `docker compose up` trên máy khác |
| 8 | Tuân thủ bảo vệ dữ liệu cá nhân | - | - | Chỉ văn bản luật công khai |
| | Tổng (/16) | - | - | |

Câu khuyến nghị triển khai bắt buộc: Chưa đạt.

## 5. Giai đoạn 4 - Sản phẩm phải nộp

### 5.1. Paper IEEE

| Yêu cầu | Trạng thái |
| --- | --- |
| Mẫu IEEE Conference, 6-8 trang | Chưa đạt |
| Abstract 150-250 từ có con số | Chưa đạt |
| Related Work: paper gốc và 8-15 công trình | Một phần: đã có 10 bài trong `docs/paper/` và 9 bản phân tích |
| Methodology có sơ đồ, công thức từng cải tiến, dữ liệu VN | Một phần: có thiết kế |
| Experiments, Production Feasibility, Conclusion | Chưa đạt |
| References chuẩn IEEE, có paper gốc | Chưa đạt |

### 5.2. Báo cáo nâng cấp và vận hành (8-15 trang)

| Thành phần bắt buộc | Trạng thái |
| --- | --- |
| 1. Bảng Head-to-head (Phụ lục B) | Chưa đạt |
| 2. Ma trận ablation | Một phần: có thiết kế |
| 3. Bảng chỉ số vận hành cho cả hai mô hình | Chưa đạt |
| 4. Bảng chấm sẵn sàng triển khai cho cả hai mô hình | Chưa đạt |
| 5. Kết luận định lượng 3-5 câu có số | Chưa đạt |
| 6. Khuyến nghị triển khai và những gì chưa làm được | Chưa đạt |

### 5.3. Repository mã nguồn

Kế hoạch Docker: một lệnh `docker compose up` chạy `db`, `redis`, `app`, `nginx`, ba `llama-server`, `prometheus`, `grafana`; dịch vụ `eval` (profile riêng) chạy đánh giá từ checkpoint. Checkpoint GGUF chỉ chia sẻ riêng cho giảng viên. Chi tiết ở [module.md](../system/module.md#database-và-cấu-hình).

| Yêu cầu | Trạng thái |
| --- | --- |
| Repo GitHub công khai hoặc mời giảng viên | Đạt: repo GitHub đã có |
| `docker-compose up` một lệnh cho đánh giá từ checkpoint và API, kèm gateway, cache, monitoring | Chưa đạt: chưa có `compose.yaml` |
| README có cách chạy một lệnh, kết quả chính, link checkpoint | Một phần: README có, chưa có kết quả và link checkpoint |
| `requirements.txt` khoá phiên bản `==` | Một phần: kế hoạch khoá mọi file bằng `uv pip compile`; hiện `requirements.txt` ở gốc chưa khoá, các file khác chưa có |
| Config cho baseline, upgraded, ablation | Một phần: cấu hình qua biến `WRITER`, `JUDGE`, `RETRY`, `WRITER_SEED`; mỗi lần chạy ghi config vào `eval/results/` |
| `data/README.md`: cách tải dữ liệu, data card | Chưa đạt |
| Notebook tái lập, phân tích lỗi | Chưa đạt |
| `bench/`: latency, locustfile, chi phí | Một phần: kế hoạch đặt ở `eval/bench/` |
| `results/` sinh tự động từ script | Chưa đạt: dự kiến `eval/results/` |
| Không commit dữ liệu nhạy cảm | Đạt: `.gitignore` chặn `data/`, `datasets/`, `*.gguf`, `*.safetensors`, `*.parquet`, `.env` |

### 5.4. Slide bảo vệ và vấn đáp

- Yêu cầu: 12 phút trình bày + 8 phút hỏi đáp, theo trình tự gợi ý; vấn đáp từng thành viên. Với nhóm 5 người, hiểu là cả 5 thành viên cùng trình bày và mỗi người giải thích được phần mình phụ trách.
- Trạng thái: Chưa đạt.

### 5.5. Danh mục nộp

Hạn chung 15/01/2027. NXX là mã nhóm.

| Sản phẩm | File | Trạng thái |
| --- | --- | --- |
| Phiếu đề cương (Phụ lục A) | `NXX_DeCuong.pdf` | Chưa đạt |
| Báo cáo thẩm định, kèm bảng tái lập và notebook | `NXX_Audit.pdf` + notebook | Chưa đạt |
| Paper IEEE 6-8 trang | `NXX_Paper.pdf` kèm `.docx` hoặc `.tex` | Chưa đạt |
| Báo cáo nâng cấp và vận hành, 8-15 trang | `NXX_UpgradeReport.pdf` | Chưa đạt |
| Link repo và checkpoint | `NXX_Repo.txt` | Chưa đạt |
| Slide bảo vệ | `NXX_Slides.pptx` / `.pdf` | Chưa đạt |
| PDF paper gốc | `NXX_PaperGoc.pdf` | Một phần: đã có [instructrag.pdf](../paper/instructrag.pdf), chưa đổi tên theo quy tắc |

## 7. Thang điểm: điều kiện điểm 0 và điểm cộng

| Điều kiện điểm 0 | Cách ULex tránh | Trạng thái |
| --- | --- | --- |
| Bịa hoặc chỉnh sửa số liệu | Mọi số truy về `eval/results/`; không đạt thì báo trung thực | Chưa có số để kiểm |
| Sao chép, hoặc nộp kết quả của tác giả gốc như của nhóm | Tách số Reported và Reproduced; không chép code Trust-Align (không có giấy phép) | Đạt về quy tắc |
| Không giải thích được code của mình | Mỗi người giải thích phần mình làm | Chưa rõ |

| Điểm cộng | Khả năng |
| --- | --- |
| Bộ dữ liệu VN tự xây dựng, có data card, nhãn kiểm định chéo | Có thể: 50 câu bẫy + 100 mẫu kiểm tay, κ, data card. Quy mô nhỏ |
| Demo triển khai thật (web/API công khai) | Chưa có kế hoạch demo công khai |
| Gửi bài tới hội nghị/tạp chí | Chưa có kế hoạch |

## 8. Liêm chính học thuật và công cụ AI

| Yêu cầu | Trạng thái |
| --- | --- |
| Phụ lục khai báo công cụ AI (công cụ, phần, mục đích) | Chưa đạt. Repo có dùng Claude Code (`.claude/`), phải khai báo |
| Tài liệu tham khảo có thật và đã đọc | Một phần: 10 PDF và 9 bản phân tích trong `docs/paper/` |
| Không dùng dữ liệu do Gemini sinh để train | Đạt về quy tắc: lý do của Baseline-FT do Llama-3-8B-Instruct sinh |

## Phụ lục A. Phiếu đề cương

| Mục | Nội dung ULex | Trạng thái |
| --- | --- | --- |
| Mã nhóm · Thành viên (MSSV) | - | Chưa có |
| Paper gốc | InstructRAG: Instructing Retrieval-Augmented Generation via Self-Synthesized Rationales, ICLR 2025, https://arxiv.org/abs/2406.13629 | Đủ |
| Bằng chứng hạng | ICLR, CORE A\* | Thiếu ảnh chụp tra cứu |
| Mã nguồn | https://github.com/weizhepei/InstructRAG, MIT, có checkpoint | Đủ |
| Bài toán tại Việt Nam | Hỏi đáp luật Việt Nam có trích dẫn, phải từ chối khi thiếu căn cứ; InstructRAG không từ chối và không biết luật Việt Nam | Đủ |
| Dữ liệu | PopQA, TriviaQA (gốc); ALQAC 2025, VLSP 2025 NLI, ViLegalNLI (VN) | Thiếu kích thước tập con, giấy phép |
| Cải tiến M1, M2 (+M3) | [thiet-ke.md](../system/thiet-ke.md#6-cải-tiến-so-với-instructrag) mục 6 | Đủ |
| Chỉ số | Trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm; P50/P95/P99, VRAM, RPS, Wh/request, GFLOPs, chi phí | Thiếu SLO mục tiêu |
| Tài nguyên tính toán | Kaggle 2×T4; máy dev GTX 1650 4GB | Thiếu ước tính GPU-giờ (gồm 3 seed và Baseline-FT) |
| Phân công | 5 mảng ở [thiet-ke.md](../system/thiet-ke.md#7-nhóm-hạn-nộp-và-lịch) mục 7 | Thiếu tên người phụ trách |

## Phụ lục B. Bảng đối đầu

| Khía cạnh | InstructRAG (Baseline-FT) | ULex (Full) | Trạng thái |
| --- | --- | --- | --- |
| Bài toán & ngữ cảnh | Hỏi đáp miền mở tiếng Anh, đưa sang luật VN | Hỏi đáp luật Việt Nam, có từ chối | Có |
| Dữ liệu huấn luyện / đánh giá | Lý do tự sinh trên câu train ALQAC / ALQAC 2025, tập con PopQA | NLI luật tiếng Việt / ALQAC 2025, tập con PopQA | Có |
| Kiến trúc & điểm khác biệt | Một mô hình 8B vừa lọc vừa viết | Qwen3-8B viết, Qwen3-1.7B chấm, code quyết định, tìm lại một lần | Có |
| Số tham số (M) · GFLOPs | ~8.000 (Llama-3-8B) · - | ~8.000 + ~1.700 (Qwen3-8B + Qwen3-1.7B) · - | GFLOPs chưa đo |
| Metric chính - benchmark gốc | - | - | Chưa đo |
| Metric chính - dữ liệu VN | - | - | Chưa đo |
| Latency P50 / P95 / P99 | - | - | Chưa đo |
| Throughput | - | - | Chưa đo |
| VRAM đỉnh · RAM · kích thước mô hình | - | - | Chưa đo |
| Năng lượng (Wh/request) | - | - | Chưa đo |
| Chi phí / 10⁶ request | - | - | Chưa đo |
| Độ bền vững | - | - | Chưa đo |
| Khả năng giải thích / kiểm soát lỗi | Lý do văn bản tự do | Trích điều theo ID, nhãn `ISREL`/`ISSUP` từng câu, trạng thái từ chối, fallback bộ chấm | Có về thiết kế |
| Điểm sẵn sàng triển khai (/16) | - | - | Chưa chấm |

## Phụ lục C. Checklist trước khi nộp

| Mục | Trạng thái |
| --- | --- |
| Paper gốc Q1 / CORE A-A\*, từ 10/2023, có bằng chứng tra cứu | Một phần: thiếu ảnh chụp tra cứu |
| Bảng Reported vs Reproduced, giải thích chênh lệch > 5% | Chưa đạt |
| ≥ 2 cải tiến, mỗi cải tiến có dòng riêng trong ablation | Một phần: có thiết kế |
| Mọi kết quả trung bình ± độ lệch chuẩn qua ≥ 3 seed; có kiểm định | Một phần: có kế hoạch |
| P50/P95/P99, throughput, VRAM, kích thước mô hình cho cả hai mô hình, cùng phần cứng | Chưa đạt |
| Sơ đồ triển khai, drift, A/B, fallback, câu khuyến nghị định lượng | Một phần: có kế hoạch, chưa có sơ đồ và câu khuyến nghị |
| Paper đúng mẫu IEEE, 6-8 trang, tài liệu tham khảo có thật | Chưa đạt |
| Clone repo về máy khác, `docker-compose up` thành công | Chưa đạt |
| Dữ liệu cá nhân đã ẩn danh; không commit dữ liệu nhạy cảm | Đạt |
| Phụ lục khai báo công cụ AI và bảng phân công | Chưa đạt |
| Mỗi thành viên giải thích được 5 dòng code ngẫu nhiên và mọi con số | Chưa rõ |

## Điểm lệch đã sửa

Mười điểm kế hoạch cũ chưa khớp [topic.md](topic.md), đã sửa ngày 02/01/2027. Cột cuối là phần còn khác hướng dẫn, phải giải thích trong báo cáo.

| # | Yêu cầu của môn | Kế hoạch mới | Còn phải giải thích |
| --- | --- | --- | --- |
| 1 | Mọi ô ablation là trung bình ± độ lệch chuẩn qua ≥ 3 seed | Bộ viết lấy mẫu theo `WRITER_SEED` 1, 2, 3 cho mọi cấu hình trên ALQAC; seed train ghép với seed bộ viết | Cột PopQA của Baseline là số tái lập greedy đúng giao thức bài, chỉ một giá trị; tách câu hỏi greedy, dùng chung |
| 2 | Cùng ngân sách huấn luyện | Thêm Baseline-FT: Llama-3-8B-Instruct QLoRA kiểu InstructRAG-FT, cùng trần GPU-giờ với QLoRA bộ chấm, 3 seed | Bài gốc full fine-tune, ở đây QLoRA; dữ liệu train hai bên khác loại (lý do so với NLI) dù cùng ngân sách |
| 3 | GFLOPs trong ablation và Head-to-head; MACs/FLOPs | GFLOPs mỗi câu tính từ số token trong trace, xấp xỉ 2N mỗi token | Xấp xỉ bỏ qua phần attention |
| 4 | Throughput bằng Locust hoặc k6 | Locust, thư viện riêng của `eval/` | - |
| 5 | Tách latency model-only và end-to-end | End-to-end trên cùng Kaggle 2×T4, cài dịch vụ bằng `apt`; không được thì thuê máy GPU chạy `docker compose up` | Trên Kaggle không qua Docker, phiên bản PostgreSQL có thể khác |
| 6 | Fallback khi timeout hoặc độ tin cậy thấp, ghi ngưỡng | `FallbackJudge` tự chuyển sang Qwen3-8B sau 10 giây hoặc khi lỗi; thiếu căn cứ thì từ chối và gợi ý hỏi người | Bộ viết không có bản dự phòng |
| 7 | Drift: PSI, KS, chính sách huấn luyện lại | `eval/drift.py`: PSI, KS trên điểm cosine top-1 và độ dài câu hỏi, ngưỡng và chính sách ở mục 4.4 | `ISSUP` là nhãn Có/Không nên theo dõi bằng tỷ lệ, không bằng PSI |
| 8 | Gateway + cache + monitoring (mức Khá - Giỏi), kiến trúc serving bài bản | Nginx, Redis, Prometheus + Grafana trong `compose.yaml` | Không có hàng đợi ngoài, không MLflow; A/B chỉ mô tả |
| 9 | Đúng phiên bản thư viện tác giả | Cài đúng phiên bản gốc trước, đổi thì lập bảng phiên bản | T4 buộc fp16 thay bf16 |
| 10 | `requirements.txt` khoá `==` | Mọi file khoá bằng `uv pip compile`; image ghi rõ phiên bản | - |
