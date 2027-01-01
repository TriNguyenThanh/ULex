# Thiết kế ULex

Tài liệu này nêu định hướng và mục tiêu chung. Chi tiết từng module ở [module.md](module.md).

## 1. Mục tiêu và cơ sở khoa học

Đồ án cuối kỳ môn Học máy cơ bản, làm theo [hướng dẫn của môn](../topic/HD_DoAnCuoiKy_HocMayCoBan_HK1_2026-2027.pdf). Giữ mọi yêu cầu của hướng dẫn, trừ hai điểm: nhóm 5 người, hạn nộp 15/01/2027.

Đồ án phải trả lời ba câu hỏi: paper gốc làm được và chưa làm được gì; nhóm nâng cấp được gì, bằng số liệu; nếu triển khai thì dùng mô hình nào, với chi phí bao nhiêu.

Đóng góp chính: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt, để hệ thống từ chối thay vì trả lời bừa.

- Nền, cũng là paper gốc để tái lập: InstructRAG (ICLR 2025, A\*) https://arxiv.org/abs/2406.13629, code MIT https://github.com/weizhepei/InstructRAG
- Nhãn chấm `ISREL`, `ISSUP`: Self-RAG (ICLR 2024, A\*) https://arxiv.org/abs/2310.11511
- Mô hình chấm riêng: SIM-RAG (SIGIR 2025, A\*) https://arxiv.org/abs/2505.02811
- Từ chối và trích dẫn: Trust-Align (ICLR 2025, A\*) https://arxiv.org/abs/2409.11242
- Câu hỏi nhiều điều luật: SearchFireSafety (ACL 2026, A\*) https://aclanthology.org/2026.acl-long.2112/

Gọi là "InstructRAG có kiểm chứng, thêm một vòng tìm lại": thay lý do tự do của InstructRAG bằng mô hình chấm riêng cho nhãn Có/Không, và để code quyết định. Không gọi là Agentic RAG.

## 2. Sản phẩm

Người dùng tự thêm văn bản luật công khai vào sổ rồi hỏi. Câu trả lời kèm trích dẫn điều luật gốc; thiếu căn cứ thì từ chối.

Ưu tiên đơn giản, chạy được, đo được. Đo đủ chỉ số vận hành (mục 7). Không xây thêm hạ tầng vận hành như gateway, cache, hàng đợi hay giám sát; những phần này chỉ mô tả trong báo cáo.

## 3. Tổng thể

```
React (web) ──HTTP──> FastAPI modular monolith
                        ├─> llama-server :8080  Qwen (chấm)
                        ├─> llama-server :8081  bge-m3 (vector)
                        ├─> Gemini API          (tách, viết)
                        └─> PostgreSQL + pgvector
```

```
ulex/
  compose.yaml
  backend/
    requirements.txt
    migrations/   # yoyo, file SQL
    ulex/
      main.py     # nơi duy nhất chọn bản cài đặt
      auth/ notebook/ ingest/ retrieval/ qa/
      platform/   # gemini, llamacpp, pdftext, postgres
      httpapi/
    tests/
  web/
    app/
      routes.ts
      routes/
      components/
      lib/api.ts
  training/
  eval/
  docs/
```

## 4. Module

| Module      | Trách nhiệm                     | Bảng sở hữu                                  |
| ----------- | ------------------------------- | -------------------------------------------- |
| `auth`      | Tài khoản, phiên, quản trị      | users, sessions                              |
| `notebook`  | Sổ, tài liệu, điều luật         | notebooks, documents, articles, catalog_laws |
| `ingest`    | Đọc file, tách điều, tạo vector | -                                            |
| `retrieval` | Tìm điều, điều dẫn chiếu        | -                                            |
| `qa`        | Hỏi đáp, quyết định             | qa_logs                                      |
| `httpapi`   | Nhận request, trả JSON          | -                                            |
| `platform`  | Adapter ra bên ngoài            | -                                            |

```
httpapi ─> auth, notebook, ingest, qa
qa ─> retrieval ─> notebook
ingest ─> notebook
```

Pattern: Ports & Adapters, Strategy (`Judge`), Pipeline, Observer dạng callback (`Emit`), Repository theo module, worker nền.

## 5. Định hướng hỏi đáp

- Gemini lo ngôn ngữ (tách, viết). Qwen lo kiểm chứng. Code backend quyết định trả lời hay từ chối.
- Luồng: tách câu hỏi -> tìm điều -> lọc điều liên quan -> viết -> kiểm chứng từng câu -> thiếu thì tìm lại đúng một lần -> `answered`, `partial` hoặc `refused`.

## 6. Tái lập, nâng cấp và đánh giá

### 6.1. Tái lập InstructRAG

- Dùng checkpoint chính thức `meng-lab/PopQA-InstructRAG-FT`, `meng-lab/TriviaQA-InstructRAG-FT` (Llama-3-8B-Instruct) và bản InstructRAG-ICL không train. Không train lại, vì bản gốc cần 4 H100.
- Chạy trên Kaggle 2×T4 (vLLM chia mô hình ra hai GPU, fp16) với tập con PopQA và TriviaQA. Dùng đúng passage tìm sẵn (top 5), prompt và độ đo accuracy trong repo gốc. Llama-3 cần xin quyền tải trên Hugging Face.
- Lập bảng Reported vs Reproduced theo dòng Llama-3-8B (FT và ICL) ở Table 3 của paper. Sai số tương đối phải ≤ 5%; lệch hơn thì tìm và giải thích nguyên nhân (ví dụ đổi phiên bản vLLM để chạy trên T4).
- Ghi seed, phiên bản thư viện, phần cứng, thời gian chạy.
- Viết báo cáo thẩm định 2-3 trang theo bốn trục: đóng góp cốt lõi, giả định nền, điểm nghẽn, giới hạn. Mỗi ý có bằng chứng trích từ paper.

### 6.2. Hạn chế và cải tiến

| Cải tiến | Hạn chế của InstructRAG | Giả thuyết | Thiết kế |
| --- | --- | --- | --- |
| M1 (bản địa hoá) | Mô hình 8B vừa đánh giá tài liệu vừa viết; lý do là văn bản tự do, không kiểm được từng câu; train trên tiếng Anh, không biết luật Việt Nam; fp16 cần khoảng 16 GB VRAM | Mô hình nhỏ train riêng trên NLI luật tiếng Việt chấm đúng hơn và nhẹ hơn | Qwen3-1.7B, QLoRA, chấm `ISREL` và `ISSUP`, chạy GGUF Q8 |
| M2 | Không có từ chối: tài liệu không liên quan thì mô hình dùng kiến thức riêng để trả lời; tìm một lần, không tìm lại theo câu khác | Tìm lại đúng một lần bằng câu viết lại, rồi để code quyết định, sẽ giảm trả lời sai mà không tăng từ chối nhầm | Vòng tìm lại khi `ISSUP` bỏ câu (`RETRY=1`); `decide()` viết bằng code |

### 6.3. Ablation

Hai biến `JUDGE` và `RETRY` tách riêng M1 và M2. Tác dụng của M1 là C so với B; tác dụng của M2 là B2 so với B.

| Cấu hình | M1 | M2 | Cách chạy |
| --- | --- | --- | --- |
| Baseline | | | InstructRAG-ICL trên Llama-3-8B-Instruct, nhận cùng 8 điều do bge-m3 tìm |
| A | | | `JUDGE=none RETRY=0`: không chấm |
| B | không | không | `JUDGE=qwen-base RETRY=0` |
| B2 | không | có | `JUDGE=qwen-base RETRY=1` |
| C | có | không | `JUDGE=qwen RETRY=0` |
| Full | có | có | `JUDGE=qwen RETRY=1`, sản phẩm chính |
| D | | | `JUDGE=gemini RETRY=1`, tham khảo |

Cột của bảng: chỉ số trên ALQAC, chỉ số trên benchmark gốc (chỉ Baseline và Full), số tham số, VRAM đỉnh, latency P95.

Yêu cầu kết quả:

- Trên dữ liệu Việt Nam, Full phải vượt Baseline rõ rệt, có kiểm định thống kê.
- Trên tập con PopQA, Full phải bằng hoặc hơn InstructRAG-FT về accuracy, hoặc ngang (chênh trong độ lệch chuẩn) nhưng dùng ít hơn ít nhất 30% bộ nhớ GPU. Báo thêm tỷ lệ từ chối, vì InstructRAG không từ chối. Không đạt thì báo cáo trung thực.

### 6.4. Dữ liệu

- Train: khoảng 2.000 mẫu Có/Không từ VLSP 2025 NLI và ViLegalNLI ([module.md](module.md#training)).
- Đánh giá: 200 câu ALQAC 2025, gồm 120 câu một điều, 30 câu nhiều điều, 50 câu bẫy. Giữ riêng 20 câu để chỉnh prompt.
- 50 câu bẫy và 100 mẫu kiểm tay là dữ liệu nhóm tự làm:
  - có hướng dẫn gán nhãn viết thành văn bản;
  - 20% số mẫu do hai người gán độc lập, báo Cohen's κ (mục tiêu ≥ 0,6);
  - có data card gồm nguồn, giấy phép, số mẫu, phân phối nhãn, cách chia.

### 6.5. Giao thức

- Mọi cấu hình dùng chung kho luật, bộ tìm kiếm, cách chia dữ liệu và phần cứng đánh giá.
- QLoRA chạy 3 seed. Báo cáo trung bình ± độ lệch chuẩn, không chọn seed đẹp nhất. Cấu hình không train giải mã tham lam (greedy), báo khoảng tin cậy bootstrap.
- Gemini đặt temperature 0. Lưu kết quả theo nội dung đầu vào, để các cấu hình cùng đầu vào dùng chung. Tách câu hỏi một lần.
- Kiểm định: McNemar cho quyết định từ chối; paired bootstrap cho trích đúng điều và tìm đủ điều; ngưỡng p < 0,05.
- Vẽ đường cong loss train/val. Lập ma trận nhầm lẫn cho `ISREL`, `ISSUP` và quyết định cuối. Phân tích 10-20 câu sai theo nguyên nhân: tìm sót, chấm sai, viết sai.
- Mọi con số truy được về `eval/results/<cấu hình>/`: config, log, kết quả từng câu.
- Chạy hàng loạt phải ước lượng số lời gọi Gemini và báo trước.

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm (báo riêng cho câu nhiều điều); accuracy và F1 của mô hình chấm trên tập test NLI.

## 7. Vận hành

Chỉ đo và viết báo cáo. Không xây thêm hạ tầng.

- Đo Baseline và Full trên cùng Kaggle T4, cùng `llama-server` GGUF Q8. Nếu InstructRAG không chuyển được sang GGUF thì dùng vLLM như repo gốc, và ghi rõ.
- Model-only: warm-up 50 request, sau đó đo 1.000 cặp thật lấy từ tập đánh giá. Báo P50, P95, P99.
- End-to-end qua `/ask` trên máy dev: dùng kết quả Gemini đã lưu để không tốn hạn mức. Latency của Gemini đo riêng trên 200 câu.
- Throughput: script `httpx` async, số kết nối đồng thời tăng dần 1, 2, 4, 8. Ghi RPS cao nhất mà P99 còn dưới SLO; SLO chốt trong đề cương.
- Bộ nhớ: VRAM đỉnh (`nvidia-smi`), RAM tiến trình, dung lượng file GGUF.
- Chi phí cho 10⁶ request = giá thuê máy theo giờ ÷ (RPS × 3.600) × 10⁶, cộng tiền token Gemini. Ghi nguồn giá.
- Chấm bảng sẵn sàng triển khai (/16) cho cả Baseline và Full. Viết câu khuyến nghị triển khai bắt buộc.
- Rủi ro (chỉ viết trong báo cáo):
  - Drift: luật mới thay luật cũ; phân phối điểm `ISSUP` và tỷ lệ `refused` theo tuần, lấy từ `qa_logs`.
  - A/B: chuyển dần lưu lượng theo bậc 5% -> 25% -> 100%.
  - Dự phòng: người vận hành tự đổi sang `JUDGE=gemini` khi Qwen hỏng, hệ thống không tự chuyển. Lỗi mô hình vẫn báo là lỗi, không đổi thành từ chối (quy tắc 2).
  - Dữ liệu cá nhân: chỉ nhận văn bản luật công khai.
- Docker: một lệnh `docker compose up` chạy database, backend (phục vụ cả web đã build) và hai `llama-server`; thêm một dịch vụ chạy đánh giá từ checkpoint. Checkpoint GGUF chỉ chia sẻ riêng cho giảng viên.

## 8. Sản phẩm nộp

Hạn nộp chung là 15/01/2027. NXX là mã nhóm.

| Sản phẩm | File |
| --- | --- |
| Phiếu đề cương (phụ lục A của hướng dẫn) | `NXX_DeCuong.pdf` |
| Báo cáo thẩm định, kèm bảng tái lập và notebook | `NXX_Audit.pdf` |
| Paper IEEE 6-8 trang | `NXX_Paper.pdf` kèm `.docx` hoặc `.tex` |
| Báo cáo nâng cấp và vận hành, 8-15 trang | `NXX_UpgradeReport.pdf` |
| Link repo và checkpoint | `NXX_Repo.txt` |
| Slide bảo vệ (12 phút) | `NXX_Slides.pdf` |
| PDF paper gốc | `NXX_PaperGoc.pdf` |

Phải có phụ lục khai báo công cụ AI đã dùng và bảng phân công. Khi vấn đáp, mỗi người phải giải thích được phần code mình làm và mọi con số trong bảng kết quả.

## 9. Lịch

| Ngày    | Mốc |
| ------- | --- |
| 1-3/1   | Đề cương; chạy thử InstructRAG trên Kaggle; hướng dẫn gán nhãn; luồng hỏi đáp chạy trọn với Gemini |
| 4-6/1   | Xong bảng tái lập và báo cáo thẩm định; chuẩn bị dữ liệu train; gán nhãn kép |
| 5-7/1   | Song song với mốc trên: train 3 seed khi dữ liệu train xong, gắn Qwen; quyết định ngày 7/1 |
| 8-9/1   | Chạy Baseline trên ALQAC; Docker compose; sửa, train lại nếu cần |
| 10-11/1 | Chạy ablation, kiểm định, đo vận hành; khoá code |
| 12-14/1 | Paper, báo cáo nâng cấp, slide; clone repo sang máy khác chạy thử `docker compose up`; tổng duyệt |
| 15/1    | Nộp |

Chia gợi ý thành 5 mảng song song: backend và Docker; web; train QLoRA; tái lập InstructRAG, Baseline và đo vận hành; dữ liệu đánh giá và viết bài.

Nếu trễ, cắt theo thứ tự: điều dẫn chiếu, BM25, kho luật có sẵn, nhãn hiệu lực, tách câu hỏi. Không cắt: tái lập, ablation, 3 seed, kiểm định, đo vận hành, Docker. Nếu train không kịp, dùng `JUDGE=gemini` làm sản phẩm và báo cáo trung thực kết quả train.
