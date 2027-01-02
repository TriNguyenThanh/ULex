# Thiết kế ULex

Tài liệu này nêu ý tưởng, mục tiêu và thiết kế hệ thống. Chi tiết từng module ở [module.md](module.md). Yêu cầu của môn ở [topic.md](../topic/topic.md); kế hoạch tái lập, thực nghiệm, đo vận hành và mức đạt hiện tại ở [tieu-chi-danh-gia.md](../topic/tieu-chi-danh-gia.md).

## 1. Ý tưởng và mục tiêu

Đồ án cuối kỳ môn Học máy cơ bản. Làm theo mọi yêu cầu trong [topic.md](../topic/topic.md), trừ số thành viên và hạn nộp (mục 7).

Bài toán: người Việt tra luật thường hỏi bằng lời thường, còn câu trả lời phải dựa đúng điều luật. Hệ thống hỏi đáp trả lời bừa khi thiếu căn cứ thì nguy hiểm hơn là không trả lời.

Ý tưởng chính: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt, để hệ thống từ chối thay vì trả lời bừa. Gọi là "InstructRAG có kiểm chứng, thêm một vòng tìm lại": thay lý do tự do của InstructRAG bằng mô hình chấm riêng cho nhãn Có/Không, và để code quyết định. Không gọi là Agentic RAG.

Mục tiêu:

- Trả lời kèm trích dẫn điều luật gốc; thiếu căn cứ thì từ chối.
- Từ chối đúng nhiều hơn InstructRAG trên luật Việt Nam, mà không tăng nhiều từ chối nhầm.
- Chạy tại chỗ trên phần cứng phổ thông, không dùng API mô hình đóng, để kết quả tái lập được.

Cơ sở khoa học:

- Nền, cũng là paper gốc để tái lập: InstructRAG (ICLR 2025, A\*) https://arxiv.org/abs/2406.13629, code MIT https://github.com/weizhepei/InstructRAG
- Nhãn chấm `ISREL`, `ISSUP`: Self-RAG (ICLR 2024, A\*) https://arxiv.org/abs/2310.11511
- Mô hình chấm riêng: SIM-RAG (SIGIR 2025, A\*) https://arxiv.org/abs/2505.02811
- Từ chối và trích dẫn: Trust-Align (ICLR 2025, A\*) https://arxiv.org/abs/2409.11242
- Câu hỏi nhiều điều luật: SearchFireSafety (ACL 2026, A\*) https://aclanthology.org/2026.acl-long.2112/

## 2. Sản phẩm

Người dùng tự thêm văn bản luật công khai vào sổ rồi hỏi. Câu trả lời kèm trích dẫn điều luật gốc; thiếu căn cứ thì từ chối.

Ưu tiên đơn giản, chạy được, đo được. Đo đủ chỉ số vận hành. Hạ tầng vận hành chỉ gồm ba phần, chạy trong `compose.yaml`: Nginx làm gateway, Redis làm cache câu trả lời, Prometheus + Grafana làm giám sát. Không thêm hàng đợi ngoài (nạp tài liệu đã chạy bằng worker nền, database là hàng đợi) và không dùng MLflow; hai phần này chỉ mô tả trong báo cáo.

## 3. Tổng thể

```
React (web) ──HTTP──> Nginx (gateway, web tĩnh, giới hạn tần suất)
                        └─> FastAPI modular monolith ──/metrics──> Prometheus ─> Grafana
                              ├─> llama-server :8080  Qwen (chấm)
                              ├─> llama-server :8081  bge-m3 (vector)
                              ├─> llama-server :8082  Qwen3-8B (tách, viết; dự phòng chấm)
                              ├─> Redis (cache câu trả lời)
                              └─> PostgreSQL + pgvector
```

Khi đánh giá còn thêm một `llama-server` chạy Llama-3-8B-Instruct cho Baseline và Baseline-FT, thay chỗ Qwen3-8B.

```
ulex/
  compose.yaml
  backend/
    requirements.txt
    migrations/   # yoyo, file SQL
    ulex/
      main.py     # nơi duy nhất chọn bản cài đặt
      auth/ notebook/ ingest/ retrieval/ qa/
      platform/   # llamacpp, pdftext, postgres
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

- Qwen3-8B lo ngôn ngữ (tách, viết). Qwen3-1.7B lo kiểm chứng. Mọi mô hình chạy tại chỗ, không dùng API đóng. Code backend quyết định trả lời hay từ chối.
- Luồng: tách câu hỏi -> tìm điều -> lọc điều liên quan -> viết -> kiểm chứng từng câu -> thiếu thì tìm lại đúng một lần -> `answered`, `partial` hoặc `refused`.
- Fallback: bộ chấm quá thời gian hoặc lỗi thì lời gọi đó chấm lại bằng Qwen3-8B; cả hai lỗi thì báo lỗi. Câu không qua `ISSUP` bị bỏ, không còn câu nào thì từ chối và gợi ý hỏi người có chuyên môn.
- Cache: câu hỏi lặp lại trên cùng sổ, cùng tài liệu thì trả câu trả lời đã lưu trong Redis.
- Bộ viết lấy mẫu theo seed (`WRITER_SEED`), để mọi cấu hình đánh giá chạy được 3 seed.
- Bộ chấm chọn bằng `JUDGE` (`mock`, `none`, `qwen-base`, `qwen`, `qwen-8b`), vòng tìm lại bật bằng `RETRY`. Sản phẩm chính là `JUDGE=qwen RETRY=1`. Chi tiết ở [module.md](module.md#qa).

## 6. Cải tiến so với InstructRAG

Mỗi cải tiến xuất phát từ một hạn chế của InstructRAG. Bằng chứng trích từ paper ở [phân tích InstructRAG](../paper/phan-tich/instructrag.md) mục 6.

| Hạn chế của InstructRAG | Bằng chứng trong paper | ULex đổi |
| --- | --- | --- |
| Lọc tài liệu và viết câu trả lời nằm trong một lượt sinh tự do. Không kiểm được từng câu, lý do có thể mâu thuẫn với kết luận | Eq. 1, Table 11; Table 12 (lý do ra Antwerp, kết luận Norwich) | M3 |
| Không từ chối: thiếu căn cứ thì trả lời bằng kiến thức riêng | Prompt Table 7, Table 10 ("respond based on your own knowledge") | M3 |
| Bộ lọc là mô hình 8B, train trên Wikipedia tiếng Anh; full fine-tune cần 4 H100; fp16 cần khoảng 16 GB VRAM | Phụ lục B; Table 3 chỉ có FT trên 8B | M1 |
| Tìm một lần, không tìm lại | Mục 2.1 | M2 |

**M1. Mô hình chấm căn cứ luật tiếng Việt (bản địa hoá)**

- Hạn chế: InstructRAG giao việc lọc tài liệu cho chính mô hình viết, mô hình 8B train trên tiếng Anh, không biết luật Việt Nam.
- Giả thuyết: Qwen3-1.7B train QLoRA trên NLI luật tiếng Việt chấm `ISREL`, `ISSUP` đúng hơn Qwen3-1.7B gốc. Nhờ đó từ chối đúng tăng mà từ chối nhầm không tăng. Mô hình đủ nhẹ để chạy GGUF Q8 trên GPU 4 GB.
- Thiết kế: khoảng 2.000 mẫu Có/Không lấy từ VLSP 2025 NLI (`ISREL`) và ViLegalNLI (`ISSUP`), 3 seed ([module.md](module.md#training)). Prompt chấm trong backend giống hệt lúc train, tắt chế độ suy nghĩ, đầu ra JSON boolean.

**M2. Tìm lại đúng một lần**

- Hạn chế: InstructRAG tìm một lần. Người hỏi thường dùng từ khác văn bản luật, nên lượt đầu dễ sót điều, nhất là câu cần nhiều điều.
- Giả thuyết: khi `ISSUP` bỏ câu hoặc không còn điều nào, tìm lại một lần bằng câu viết lại sẽ tăng tìm đủ điều mà không tăng từ chối nhầm.
- Thiết kế: `RETRY=1`, tối đa hai lượt. Lượt hai vẫn kèm câu hỏi gốc. Chọn lượt tốt hơn rồi mới `decide()`.

**M3. Kiểm chứng từng câu, code quyết định từ chối**

- Hạn chế: lý do của InstructRAG là văn bản tự do, chỉ kiểm bằng substring với đáp án, có thể mâu thuẫn với kết luận. Bài không bao giờ từ chối, prompt còn dặn trả lời bằng kiến thức riêng khi tài liệu không giúp được.
- Giả thuyết: chấm `ISREL` cho từng điều, `ISSUP` cho từng câu với đúng điều được gắn, rồi để code quyết định, sẽ tăng từ chối đúng trên câu hỏi không có căn cứ và tăng trích đúng điều. Cái giá là từ chối nhầm tăng, phải đo được.
- Thiết kế: từ 8 điều giữ tối đa 4 qua `ISREL`. Bỏ câu không qua `ISSUP`, không gửi câu đó ra giao diện. `decide()` viết bằng code trả `answered`, `partial` hoặc `refused`. Nguyên văn điều lấy từ database theo ID. Ý tưởng lấy từ Self-RAG (nhãn) và Trust-Align (từ chối có căn cứ).

Đổi mô hình viết từ Llama-3-8B sang Qwen3-8B cùng cỡ không tính là cải tiến; đầu ra dạng danh sách câu gắn ID điều là điều kiện để làm M3.

## 7. Nhóm, hạn nộp và lịch

- Nhóm 5 người.
- Hạn nộp chung mọi sản phẩm: 15/01/2027.

| Ngày    | Mốc                                                                                                |
| ------- | -------------------------------------------------------------------------------------------------- |
| 1-3/1   | Đề cương (chốt SLO, tập con PopQA); chạy thử InstructRAG trên Kaggle; hướng dẫn gán nhãn; luồng hỏi đáp chạy trọn với Qwen3-8B |
| 4-6/1   | Xong bảng tái lập và báo cáo thẩm định; chuẩn bị dữ liệu train; gán nhãn kép; sinh lý do cho Baseline-FT |
| 5-7/1   | Song song với mốc trên: train bộ chấm 3 seed, rồi Baseline-FT 3 seed cùng trần GPU-giờ; gắn Qwen; quyết định ngày 7/1 |
| 8-9/1   | Chạy Baseline, Baseline-FT trên ALQAC; compose đủ Nginx, Redis, Prometheus, Grafana; fallback bộ chấm; sửa, train lại nếu cần |
| 10-11/1 | Chạy ablation 3 seed, kiểm định; đo vận hành (model-only, Locust, năng lượng, GFLOPs); khoá code |
| 12-14/1 | Paper, báo cáo nâng cấp, slide; clone repo sang máy khác chạy thử `docker compose up`; tổng duyệt  |
| 15/1    | Nộp                                                                                                |

Chia gợi ý thành 5 mảng song song: backend và Docker; web; train QLoRA; tái lập InstructRAG, Baseline và đo vận hành; dữ liệu đánh giá và viết bài.

Nếu trễ, cắt theo thứ tự: điều dẫn chiếu, BM25, kho luật có sẵn, nhãn hiệu lực, tách câu hỏi, dashboard Grafana (giữ Prometheus). Không cắt: tái lập, Baseline-FT, ablation, 3 seed, kiểm định, đo vận hành, fallback bộ chấm, Docker. Nếu train không kịp, dùng `JUDGE=qwen-8b` làm sản phẩm và báo cáo trung thực kết quả train.
