# Hướng dẫn đồ án kết thúc học phần - Học máy cơ bản

Bản rút gọn của [HD_DoAnCuoiKy_HocMayCoBan_HK1_2026-2027.pdf](HD_DoAnCuoiKy_HocMayCoBan_HK1_2026-2027.pdf). Giữ nguyên mọi yêu cầu, thang điểm, mẫu bảng và checklist; bỏ phần gợi ý, ví dụ và danh sách tham khảo (mục 2.2, 3.2, danh sách dữ liệu ở 3.3, mã mẫu ở 4.2, mục 9). Đánh số mục giữ như bản PDF. Khi có khác biệt, bản PDF là bản gốc.

Học máy cơ bản (IT1.237.3), HK1 2026–2027, GV TS. Lê Ngọc Hiếu. Thành phần A2.1: báo cáo bài tập lớn + vấn đáp, 60% tổng điểm học phần. Nhóm 2 sinh viên. Sản phẩm: paper khoa học của nhóm, báo cáo nâng cấp & vận hành, repository mã nguồn + Docker, slide bảo vệ. Nhóm trưởng nộp trên Google Classroom.

## 1. Ý tưởng và mục tiêu

Mỗi nhóm chọn một công trình Q1 hoặc hội nghị hạng A/A*, hiểu đủ sâu để chạy lại, làm cho nó tốt hơn ở một bài toán có thật tại Việt Nam, rồi trả lời: mô hình có đưa vào vận hành được không, với chi phí bao nhiêu.

Bài báo, báo cáo và vấn đáp đều phải trả lời ba câu hỏi:

- **Q1. Paper gốc làm được gì, và chưa làm được gì?** (giả định nào không còn đúng khi đem sang dữ liệu Việt Nam, điểm nghẽn tính toán nằm ở đâu)
- **Q2. Nhóm đã nâng cấp được gì — bằng số liệu?** (trên benchmark gốc và trên dữ liệu thực tế Việt Nam, có ablation chứng minh từng cải tiến)
- **Q3. Nếu ngày mai phải triển khai, mô hình nào dùng được?** (kiến trúc phục vụ, độ trễ P99, thông lượng, bộ nhớ, chi phí trên 1 triệu request, rủi ro vận hành)

Năm bước: chọn paper → thẩm định & tái lập → nâng cấp & bản địa hoá → đánh giá vận hành → viết paper & báo cáo. Bước 3 và 4 tạo nên khác biệt của nhóm.

### 1.2. Bốn năng lực được đánh giá

| Năng lực | Thể hiện qua | CĐR |
| --- | --- | --- |
| Nghiên cứu | Đọc hiểu, phân tích phản biện và tái lập thành công một công trình Q1 / A–A* | G1.1 · G1.2 |
| Đổi mới & bản địa hoá | Đề xuất cải tiến kiến trúc/thuật toán/dữ liệu, thích ứng với dữ liệu và ràng buộc tài nguyên tại Việt Nam | G1.3 · G2.1 |
| Kỹ nghệ & vận hành | Đo lường song song chỉ số học thuật và chỉ số vận hành; thiết kế kiến trúc triển khai | G1.3 · G2.1 |
| Học thuật | Bài báo hoàn chỉnh theo định dạng IEEE, văn phong khoa học, trích dẫn đúng chuẩn | G2.1 · G2.3 |

### 1.3. Ba mức độ hoàn thành

Nhóm nào cũng có thể đạt **mức Đạt** với Colab/Kaggle miễn phí. Mức đạt được phản ánh vào thang điểm ở Mục 7.

| Hạng mục | Mức Đạt | Mức Khá – Giỏi | Mức Xuất sắc |
| --- | --- | --- | --- |
| Paper gốc | Q1 / CORE A, có code chính thức | Q1 / CORE A, có code; bài toán gần với VN | Q1 top / CORE A*, công bố 2025–2026 |
| Tái lập | Tái lập trên tập con hoặc biến thể nhỏ nhất, giải thích chênh lệch | Tái lập đầy đủ 1 bảng kết quả chính, sai số ≤ 5% | Tái lập ≥ 2 bảng, phát hiện điểm yếu chưa được tác giả nêu |
| Nâng cấp | 2 cải tiến, có ablation | 2–3 cải tiến, ablation + kiểm định thống kê | Cải tiến có tính mới, đóng góp rõ, có thể gửi hội nghị |
| Dữ liệu Việt Nam | Bộ dữ liệu VN công khai | Dữ liệu công khai + tập kiểm thử tự thu thập nhỏ | Bộ dữ liệu tự xây dựng có data card, nhãn kiểm định chéo |
| Vận hành | Đo P50/P95/P99, VRAM, kích thước mô hình | Thêm throughput, chi phí/1M request, phân tích drift | Load test thực, so sánh 2 serving engine, kế hoạch A/B |
| Triển khai | API FastAPI chạy được bằng Docker | docker-compose có gateway + cache + monitoring | Demo public, dashboard giám sát, fallback hoạt động |

## 2. Giai đoạn 1 — Chọn và thẩm định paper gốc

### 2.1. Tiêu chuẩn chọn paper

| Tiêu chuẩn | Yêu cầu | Cách tự kiểm tra |
| --- | --- | --- |
| Hạng công bố | Tạp chí Scopus/ISI Q1 hoặc hội nghị CORE A/A* | SCImago (đúng chuyên ngành AI/CS, năm gần nhất); portal.core.edu.au |
| Thời gian | Công bố từ tháng 10/2023 trở lại đây | Lấy ngày xuất bản chính thức, không lấy ngày đăng arXiv |
| Khả năng tái lập | Có mã nguồn chính thức hoặc đủ công thức, siêu tham số và dữ liệu để tái lập | Repo còn hoạt động, có README, checkpoint hoặc script huấn luyện; license cho phép dùng học thuật |
| Vừa sức tính toán | Tái lập được trên Colab/Kaggle (GPU T4/P100 16 GB) trong ≤ 10 GPU-giờ | Có biến thể nhỏ hoặc cho phép tái lập trên tập con |
| Tính ứng dụng | Có đường đi rõ ràng sang dữ liệu/ngữ cảnh Việt Nam | Viết được 1 câu: "Ở Việt Nam, bài toán này xuất hiện khi …, và khác bài gốc ở chỗ …" |
| Không trùng | Hai nhóm không được chọn cùng một paper | Đăng ký trên Classroom, ai trước được trước |

Ba cái bẫy: tạp chí "Q1" giả (tra lại SCImago đúng chuyên ngành); paper không tái lập được (không code, dữ liệu riêng, cần quá nhiều GPU); paper đã lỗi thời (kiểm các bài trích dẫn nó, nếu đã có phương pháp vượt xa thì chọn phương pháp đó làm baseline).

### 2.3. Báo cáo thẩm định paper gốc

Báo cáo 2–3 trang, bốn trục, mỗi trục có bằng chứng (trích bảng, hình, công thức trong paper):

| Trục | Câu hỏi định hướng |
| --- | --- |
| Novelty — Đóng góp cốt lõi | Ý tưởng mới nhất là gì, nói trong 2 câu? Bỏ thành phần đó thì kết quả giảm bao nhiêu (theo ablation của tác giả)? |
| Assumptions — Giả định nền tảng | Giả định gì về dữ liệu, phần cứng, người dùng? Giả định nào không còn đúng ở Việt Nam? |
| Bottlenecks — Điểm nghẽn kỹ thuật | Thành phần nào tốn tính toán/bộ nhớ nhất? Bước nào khó song song hoá hoặc khó lượng tử hoá? |
| Limitations — Giới hạn bị bỏ qua | Tác giả thừa nhận hạn chế gì? Hạn chế nào không được nhắc tới (nhạy nhiễu, mất cân bằng, chi phí suy luận, dữ liệu ngoài phân phối)? |

### 2.4. Tái lập kết quả

1. Dựng môi trường đúng phiên bản thư viện tác giả dùng; ghi lại seed, phiên bản, phần cứng, thời gian chạy.
2. Chạy trên benchmark gốc, cùng cách chia dữ liệu và cùng độ đo như paper.
3. Lập bảng **Reported vs Reproduced** cho ít nhất một bảng kết quả chính; tính sai số tương đối |Reproduced − Reported| / Reported.
4. Sai số ≤ 5% là đạt. Lệch hơn vẫn được điểm khi điều tra và giải thích được nguyên nhân.
5. Không đủ tài nguyên: tái lập trên biến thể nhỏ nhất hoặc tập con, nói rõ phạm vi, so với đúng dòng tương ứng trong paper.

**Sản phẩm Giai đoạn 1:** phiếu đề cương 1 trang (Phụ lục A), báo cáo thẩm định 2–3 trang, notebook/script tái lập kèm log chạy và bảng Reported vs Reproduced.

## 3. Giai đoạn 2 — Nâng cấp mô hình và bản địa hoá

### 3.1. Nguyên tắc

- **Ít nhất 02 cải tiến kỹ thuật** cụ thể so với bài gốc. Chỉ đổi siêu tham số hoặc train lâu hơn **không** được tính.
- Mỗi cải tiến theo chuỗi: **Hạn chế đã phát hiện ở Giai đoạn 1 → Giả thuyết → Thiết kế → Bằng chứng (ablation)**, xuất phát từ điểm yếu đã chỉ ra trong báo cáo thẩm định.
- Ít nhất một cải tiến gắn với bài toán hoặc dữ liệu Việt Nam; cải tiến còn lại có thể về hiệu năng/chi phí.

Hướng nâng cấp tham khảo: kiến trúc, hàm mất mát, dữ liệu & bản địa hoá, chiến lược huấn luyện (gồm QLoRA/LoRA/PEFT, distillation), tối ưu suy luận (lượng tử hoá, ONNX/TensorRT, batching, cache).

### 3.3. Dữ liệu tại Việt Nam

Nhóm tự kiểm tra giấy phép trước khi dùng. Dữ liệu tự thu thập bắt buộc:

- **Pháp lý:** tuân thủ Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 (hiệu lực từ 01/01/2026); có sự đồng ý của chủ thể dữ liệu khi cần; ẩn danh hoá khuôn mặt, biển số, họ tên, số điện thoại trước khi lưu và trước khi đưa vào báo cáo.
- **Gán nhãn:** có hướng dẫn gán nhãn viết thành văn bản; ít nhất 10–20% mẫu được hai người gán độc lập, báo Cohen's κ (mục tiêu κ ≥ 0,6).
- **Data card:** nguồn, thời gian, số mẫu, phân phối nhãn, cách chia train/val/test (theo thời gian hoặc địa điểm để tránh rò rỉ).

### 3.4. Yêu cầu về kết quả

| Tập đánh giá | Yêu cầu tối thiểu |
| --- | --- |
| Benchmark chuẩn của paper gốc | Kết quả **≥ bài báo gốc**, hoặc ngang ngửa (chênh lệch trong độ lệch chuẩn giữa các lần chạy) nhưng giảm ≥ 30% FLOPs hoặc bộ nhớ |
| Dữ liệu thực tế tại Việt Nam | **Vượt trội rõ rệt** so với baseline (paper gốc chạy trên cùng dữ liệu VN), có kiểm định thống kê |

### 3.5. Giao thức thực nghiệm

- Baseline và mô hình nâng cấp dùng **cùng cách chia dữ liệu, cùng ngân sách huấn luyện** (số epoch hoặc GPU-giờ), cùng phần cứng đánh giá.
- Chạy **tối thiểu 3 seed**; báo cáo trung bình ± độ lệch chuẩn. Không chọn seed đẹp nhất.
- Kiểm định thống kê: McNemar (phân lớp), paired bootstrap (F1, BLEU, mAP), Wilcoxon (nhiều tập/nhiều fold).
- Đường cong hội tụ (loss/metric theo epoch) và phân tích lỗi: ma trận nhầm lẫn, 10–20 ví dụ sai điển hình, phân loại nguyên nhân sai.
- Mọi con số trong paper truy được về một lần chạy có log (MLflow, W&B, hoặc file log + config trong repo).

### 3.6. Ma trận ablation (mẫu)

| Cấu hình | M1 | M2 | Metric benchmark | Metric dữ liệu VN | Params (M) | GFLOPs | Latency P95 (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Baseline (paper gốc) | ✗ | ✗ | | | | | |
| + M1 | ✓ | ✗ | | | | | |
| + M2 | ✗ | ✓ | | | | | |
| Full (M1 + M2) | ✓ | ✓ | | | | | |

Mỗi ô metric ghi trung bình ± độ lệch chuẩn qua ≥ 3 seed. Có 3 cải tiến thì thêm các dòng "Full − Mi".

## 4. Giai đoạn 3 — Đánh giá dưới góc độ vận hành thực tế

Benchmark song song hai hệ chỉ số cho **cả paper gốc và mô hình của nhóm**, rồi trả lời: muốn deploy thực tế thì phải làm thế nào?

### 4.1. Hai hệ chỉ số

- **Học thuật:** độ chính xác trên dữ liệu tĩnh (Accuracy, F1, ROC-AUC, PR-AUC, BLEU/ROUGE/WER, mAP, NDCG@K, MAE/RMSE… tuỳ bài toán).
- **Vận hành:**
  - Latency: P50, P95, P99; end-to-end (inbound → outbound) và model-only (ms).
  - Throughput: RPS/QPS, tokens/giây, FPS.
  - Footprint: kích thước mô hình (MB), GPU VRAM, Host RAM.
  - Efficiency: MACs/FLOPs, năng lượng (Wh/request).
  - Cost: chi phí hạ tầng (cloud/on-prem) trên 10⁶ request.

### 4.2. Quy trình đo chỉ số vận hành

1. Cùng một máy cho mọi mô hình (ghi rõ CPU, GPU, RAM, phiên bản driver/CUDA).
2. Warm-up 20–50 request trước khi đo.
3. Đo ≥ 1.000 request với dữ liệu thật; báo cáo P50, P95, P99, không báo trung bình đơn thuần.
4. Tách hai loại latency: model-only (chỉ forward pass) và end-to-end qua API (gồm tiền xử lý, mạng, hậu xử lý).
5. Throughput: dùng Locust hoặc k6 tăng dần số người dùng đồng thời; ghi RPS cao nhất mà P99 vẫn dưới SLO.
6. Bộ nhớ: VRAM đỉnh, RAM tiến trình, kích thước file mô hình sau khi xuất.
7. Năng lượng (khuyến khích): công suất GPU từ `nvidia-smi` × thời gian, hoặc CodeCarbon.

Chi phí / 10⁶ request = (Giá thuê máy theo giờ) ÷ (RPS bền vững × 3.600) × 10⁶. Ghi rõ nguồn giá thuê máy hoặc cách tính khấu hao máy on-prem.

### 4.3. Kiến trúc triển khai giả định

Mỗi nhóm vẽ sơ đồ triển khai cho chính bài toán của mình. Khung tham chiếu (Hình 2): Client → API Gateway → Inference API (pre/post-process), nối với Message Queue, Cache, Model Serving; Model Serving → Monitoring và Drift detector → Model Registry (retrain, deploy); khi timeout hoặc độ tin cậy thấp → Fallback model (mô hình nhẹ / luật / chuyển người duyệt).

| Thành phần | Vai trò | Gợi ý công cụ |
| --- | --- | --- |
| Model Serving Engine | Nạp mô hình, gom batch động, tối ưu suy luận | Triton, ONNX Runtime, TensorRT, vLLM, CTranslate2 |
| API Gateway | Xác thực, giới hạn tần suất, định tuyến A/B | Nginx, Kong, Traefik |
| Cache | Trả ngay kết quả cho đầu vào lặp lại | Redis |
| Message Queue | Xử lý bất đồng bộ các tác vụ nặng | RabbitMQ, Kafka, Celery |
| Monitoring & Drift | Theo dõi latency, lỗi, phân phối đầu vào/đầu ra | Prometheus + Grafana, Evidently AI |
| Model Registry | Quản lý phiên bản, canary, rollback | MLflow |

### 4.4. Phân tích rủi ro vận hành

- **Data drift / Concept drift:** chỉ ra biến nào dễ trôi; cách phát hiện (PSI, cảnh báo khi > 0,2; kiểm định KS; phân phối độ tin cậy đầu ra) và chính sách huấn luyện lại.
- **A/B testing & canary:** chuyển dần lưu lượng 5% → 25% → 100%; chỉ số quyết định là gì, khi nào rollback.
- **Fallback:** khi timeout hoặc độ tin cậy dưới ngưỡng → mô hình nhẹ, luật nghiệp vụ, hoặc chuyển người duyệt. Ghi rõ ngưỡng và lý do chọn.
- **Bảo mật & quyền riêng tư:** dữ liệu xử lý ở đâu (on-prem hay cloud), lưu bao lâu, ai được xem.

### 4.5. Bảng chấm khả năng sẵn sàng triển khai

Tự chấm **cả paper gốc và mô hình của nhóm**, thang 0–2 mỗi tiêu chí (0 = không đạt, 1 = một phần, 2 = đạt), kèm bằng chứng. Giảng viên chấm lại khi vấn đáp.

| # | Tiêu chí | Paper gốc | Paper nhóm | Bằng chứng |
| --- | --- | --- | --- | --- |
| 1 | Latency P99 đạt SLO của bài toán VN | | | |
| 2 | Throughput đủ cho tải dự kiến | | | |
| 3 | Chạy được trên phần cứng mục tiêu (edge / 1 GPU / CPU) | | | |
| 4 | Chi phí / 10⁶ request chấp nhận được | | | |
| 5 | Bền vững với nhiễu và dữ liệu VN | | | |
| 6 | Có cơ chế giám sát drift và fallback | | | |
| 7 | Tái lập bằng một lệnh (Docker) | | | |
| 8 | Tuân thủ bảo vệ dữ liệu cá nhân | | | |
| | **Tổng (/16)** | | | |

**Câu trả lời bắt buộc cuối Giai đoạn 3:** "Nếu triển khai cho [đơn vị/bối cảnh cụ thể tại VN], nhóm khuyến nghị dùng [mô hình], phục vụ bằng [engine] trên [phần cứng], đạt P99 = … ms ở … RPS, chi phí ≈ … /tháng ở quy mô … request/ngày. Rủi ro lớn nhất là …, được kiểm soát bằng …."

## 5. Giai đoạn 4 — Sản phẩm phải nộp

### 5.1. Paper khoa học của nhóm

Định dạng **IEEE Conference**, **6–8 trang**, tiếng Anh hoặc tiếng Việt.

| Mục | Nội dung bắt buộc | Dung lượng |
| --- | --- | --- |
| Abstract | Bài toán VN · phương pháp · kết quả định lượng chính (con số cụ thể) | 150–250 từ |
| I. Introduction | Bài toán thực tế tại VN, paper gốc và hạn chế khi áp dụng ở VN, các đóng góp (gạch đầu dòng) | ~1 trang |
| II. Related Work | Paper gốc và 8–15 công trình liên quan; định vị đóng góp | 0,5–1 trang |
| III. Methodology | Sơ đồ kiến trúc đề xuất; từng cải tiến (công thức, lý do thiết kế); dữ liệu VN | 1,5–2 trang |
| IV. Experiments & Results | Thiết lập; bảng Baseline vs Upgraded; ablation; đường cong hội tụ; phân tích lỗi | 2 trang |
| V. Production Feasibility | Bảng chỉ số vận hành; kiến trúc triển khai; rủi ro và fallback | 0,5–1 trang |
| VI. Conclusion | Kết luận, hạn chế, hướng phát triển | 0,25 trang |
| References | Chuẩn IEEE; paper gốc bắt buộc có | — |

### 5.2. Báo cáo nâng cấp và vận hành

Báo cáo riêng **8–15 trang**, trả lời "nhóm đã nâng cấp được gì?". Bắt buộc gồm:

1. Bảng đối đầu (Head-to-head) giữa paper gốc và paper của nhóm (Phụ lục B).
2. Ma trận ablation (Mục 3.6).
3. Bảng chỉ số vận hành đo trên cùng phần cứng cho cả hai mô hình (Mục 4.1–4.2).
4. Bảng chấm sẵn sàng triển khai cho cả hai mô hình (Mục 4.5).
5. Kết luận định lượng 3–5 câu, mỗi câu có một con số.
6. Khuyến nghị triển khai (câu trả lời bắt buộc ở Mục 4.5) và những gì chưa làm được.

### 5.3. Repository mã nguồn

Repository GitHub/GitLab (công khai hoặc mời giảng viên), chạy lại được bằng **một lệnh** `docker-compose up` cho cả huấn luyện (hoặc đánh giá từ checkpoint) và API suy luận. Cấu trúc gợi ý:

```
project/
├── README.md                # mô tả, cách chạy 1 lệnh, kết quả chính, link checkpoint
├── docker-compose.yml       # train | eval | api | (gateway, redis, monitoring)
├── Dockerfile
├── requirements.txt         # khoá phiên bản (==)
├── configs/                 # baseline.yaml, upgraded.yaml, ablation_*.yaml
├── data/README.md           # cách tải dữ liệu, data card, KHÔNG commit dữ liệu cá nhân
├── src/                     # models/, data/, train.py, eval.py
├── serving/                 # app.py (FastAPI), export_onnx.py
├── bench/                   # latency.py, locustfile.py, cost.ipynb
├── notebooks/               # reproduce.ipynb, error_analysis.ipynb
└── results/                 # log, bảng kết quả, hình — sinh tự động từ script
```

### 5.4. Slide bảo vệ và vấn đáp

- 12 phút trình bày + 8 phút hỏi đáp, cả hai thành viên cùng trình bày.
- Trình tự gợi ý: Bài toán VN (1′) → Paper gốc & tái lập (2′) → Hạn chế (1′) → Cải tiến & ablation (3′) → Chỉ số vận hành & kiến trúc triển khai (3′) → Demo API (1′) → Kết luận (1′).
- Vấn đáp kiểm tra từng thành viên: công thức cốt lõi của paper gốc, code phần mình phụ trách, vì sao chọn mỗi con số trong bảng kết quả.

### 5.5. Danh mục nộp

| # | Sản phẩm | Tên file | Hạn |
| --- | --- | --- | --- |
| 1 | Phiếu đề cương (Phụ lục A) | NXX_DeCuong.pdf | 21/10/2026 |
| 2 | Báo cáo thẩm định + kết quả tái lập | NXX_Audit.pdf + notebook | 30/10/2026 |
| 3 | Paper khoa học của nhóm (IEEE) | NXX_Paper.pdf (+ .docx hoặc .tex) | 07/11/2026 |
| 4 | Báo cáo nâng cấp & vận hành | NXX_UpgradeReport.pdf | 07/11/2026 |
| 5 | Link repository + checkpoint | NXX_Repo.txt | 07/11/2026 |
| 6 | Slide bảo vệ | NXX_Slides.pptx / .pdf | 07/11/2026 |
| 7 | Bản PDF paper gốc | NXX_PaperGoc.pdf | 07/11/2026 |

NXX là mã nhóm (ví dụ N05).

## 6. Mốc thời gian

| Thời điểm | Việc |
| --- | --- |
| 21/10/2026 | Pitch đề cương 3 phút/nhóm (paper, bài toán VN, 2 hướng cải tiến); nộp phiếu đề cương |
| 23/10/2026 | Giảng viên duyệt; nhóm trùng paper hoặc paper không đạt phải đổi trong 2 ngày |
| 30/10/2026 | Checkpoint 1: báo cáo thẩm định + bảng Reported vs Reproduced |
| 07/11/2026 | Hạn nộp toàn bộ sản phẩm |
| Theo lịch thi | Bảo vệ vấn đáp, cả hai thành viên bắt buộc có mặt |

## 7. Thang điểm (thang 100)

| Tiêu chí | Yêu cầu để đạt điểm tối đa | CĐR | Điểm |
| --- | --- | --- | --- |
| 1. Phân tích & tái lập baseline | • Hiểu sâu kiến trúc toán học, giả định và hạn chế của paper gốc<br>• Tái lập với sai số ≤ 5% (hoặc giải thích được chênh lệch) | G1.1 · G1.2 | 20 |
| 2. Tính đổi mới & nâng cấp kỹ thuật | • ≥ 2 đóng góp rõ ràng (thuật toán, kiến trúc, dữ liệu, phương pháp huấn luyện)<br>• Giải quyết bài toán/dữ liệu thực tế tại VN thuyết phục | G1.3 · G2.1 | 25 |
| 3. Thực nghiệm & phân tích chuyên sâu | • ≥ 3 seed, kiểm định thống kê, ablation tách từng cải tiến<br>• Biểu đồ hội tụ, phân tích lỗi cặn kẽ | G1.3 · G2.1 | 20 |
| 4. Khả năng triển khai & vận hành | • Benchmark đầy đủ P50/P95/P99, throughput, VRAM, chi phí cho cả hai mô hình<br>• Kiến trúc MLOps/serving bài bản; phân tích drift, A/B, fallback | G1.3 · G2.1 | 20 |
| 5. Chất lượng bài viết & repository | • Paper đúng chuẩn IEEE, hình vẽ trực quan, văn phong học thuật, trích dẫn đúng<br>• Code module hoá, Docker hoá, chạy lại được bằng một lệnh | G2.1 · G2.3 | 15 |

Điểm A2.1 của từng sinh viên (thang 10) = (Tổng điểm nhóm ÷ 10) × hệ số vấn đáp cá nhân (0,0–1,0).

| Bị điểm 0 nếu | Được cộng điểm (tối đa +10/100, không vượt 100) nếu |
| --- | --- |
| • Bịa hoặc chỉnh sửa số liệu thực nghiệm<br>• Sao chép đồ án nhóm khác/khoá trước, hoặc nộp kết quả của tác giả gốc như kết quả của nhóm<br>• Không giải thích được code của chính mình khi vấn đáp | • Bộ dữ liệu VN tự xây dựng, có data card và nhãn kiểm định chéo<br>• Demo triển khai thật (web/API công khai, hoặc chạy trên thiết bị edge)<br>• Gửi bài tới một hội nghị/tạp chí khoa học |

## 8. Liêm chính học thuật và công cụ AI

- Được dùng công cụ AI để giải thích khái niệm, gợi ý hướng tiếp cận, gỡ lỗi, cải thiện diễn đạt.
- Phải khai báo trong phụ lục báo cáo: công cụ nào, dùng ở phần nào, cho mục đích gì. Khai báo trung thực không bị trừ điểm.
- Không được nộp nguyên văn nội dung AI sinh mà không hiểu; để AI viết toàn bộ paper hoặc code; dùng AI bịa trích dẫn hoặc số liệu. Mọi tài liệu tham khảo phải tồn tại và đã được nhóm đọc.
- Phân biệt rõ kết quả của tác giả gốc (trích dẫn) và kết quả nhóm tự chạy (có log). Hình, công thức, code từ nguồn khác phải ghi nguồn tại chỗ.
- Phép thử duy nhất là vấn đáp: mọi dòng code, công thức, con số trong bài, sinh viên đều phải giải thích được.

## Phụ lục A. Phiếu đề cương (tối đa 1 trang)

| Mục | Nội dung nhóm điền |
| --- | --- |
| Mã nhóm · Thành viên (MSSV) | |
| Paper gốc | Tên bài, tác giả, nơi công bố, năm, DOI/link |
| Bằng chứng hạng | Quý SJR (năm, chuyên ngành) hoặc hạng CORE; ảnh chụp màn hình đính kèm |
| Mã nguồn | Link GitHub chính thức, license, có checkpoint không |
| Bài toán tại Việt Nam | 1–2 câu: bài toán, người dùng, vì sao paper gốc chưa giải quyết tốt |
| Dữ liệu | Benchmark gốc + bộ dữ liệu VN (nguồn, kích thước, giấy phép) |
| Cải tiến dự kiến M1, M2 | Mỗi cải tiến: hạn chế nhắm tới → ý tưởng → cách chứng minh |
| Chỉ số | Chỉ số học thuật chính + chỉ số vận hành chính + SLO mục tiêu |
| Tài nguyên tính toán | Colab/Kaggle/máy cá nhân; ước tính GPU-giờ |
| Phân công | Ai phụ trách phần nào |

## Phụ lục B. Mẫu bảng đối đầu (Head-to-head)

| Khía cạnh | Paper gốc | Paper của nhóm | Chênh lệch / nhận xét |
| --- | --- | --- | --- |
| Bài toán & ngữ cảnh | | | |
| Dữ liệu huấn luyện / đánh giá | | | |
| Kiến trúc & điểm khác biệt | | | |
| Số tham số (M) · GFLOPs | | | |
| Metric chính — benchmark gốc | | | |
| Metric chính — dữ liệu VN | | | |
| Latency P50 / P95 / P99 (ms) | | | |
| Throughput (RPS / FPS / tokens/s) | | | |
| VRAM đỉnh · RAM · kích thước mô hình | | | |
| Năng lượng (Wh/request) | | | |
| Chi phí / 10⁶ request | | | |
| Độ bền vững (nhiễu, drift, thiếu dữ liệu) | | | |
| Khả năng giải thích / kiểm soát lỗi | | | |
| Điểm sẵn sàng triển khai (/16) | | | |

## Phụ lục C. Checklist trước khi nộp

- [ ] Paper gốc đạt Q1 / CORE A–A*, công bố từ 10/2023, có bằng chứng tra cứu.
- [ ] Có bảng Reported vs Reproduced và giải thích mọi chênh lệch > 5%.
- [ ] Có ít nhất 2 cải tiến, mỗi cải tiến có dòng riêng trong ablation.
- [ ] Mọi kết quả là trung bình ± độ lệch chuẩn qua ≥ 3 seed; có kiểm định thống kê cho kết luận chính.
- [ ] Đã đo P50/P95/P99, throughput, VRAM, kích thước mô hình cho CẢ paper gốc và mô hình nhóm, trên cùng phần cứng.
- [ ] Có sơ đồ triển khai, phân tích drift, A/B và fallback; có câu khuyến nghị triển khai định lượng.
- [ ] Paper đúng mẫu IEEE, 6–8 trang, hình/bảng có đánh số, tài liệu tham khảo có thật.
- [ ] Clone repo về máy khác, chạy docker-compose up thành công.
- [ ] Dữ liệu cá nhân đã ẩn danh; không commit dữ liệu nhạy cảm lên repo.
- [ ] Có phụ lục khai báo sử dụng công cụ AI và bảng phân công công việc.
- [ ] Mỗi thành viên tự giải thích được 5 dòng code ngẫu nhiên và mọi con số trong bảng kết quả.
