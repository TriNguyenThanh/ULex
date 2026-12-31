# Thiết kế ULex

Tài liệu này nêu định hướng và mục tiêu chung. Chi tiết từng module ở [module.md](module.md).

## 1. Mục tiêu và cơ sở khoa học

Đóng góp chính: huấn luyện một mô hình nhỏ biết kiểm tra căn cứ pháp lý tiếng Việt, để hệ thống từ chối thay vì trả lời bừa.

- Nền: Self-RAG (ICLR 2024, A\*) https://arxiv.org/abs/2310.11511, code MIT https://github.com/AkariAsai/self-rag
- Mô hình chấm riêng: SIM-RAG (SIGIR 2025, A\*) https://arxiv.org/abs/2505.02811
- Từ chối và trích dẫn: Trust-Align (ICLR 2025, A\*) https://arxiv.org/abs/2409.11242
- Câu hỏi nhiều điều luật: SearchFireSafety (ACL 2026, A\*) https://aclanthology.org/2026.acl-long.2112/

Gọi là "Self-RAG rút gọn, có thêm một vòng tìm lại", vì mô hình viết và mô hình chấm là hai mô hình riêng. Không gọi là Agentic RAG.

## 2. Sản phẩm

Người dùng tự thêm văn bản luật công khai vào sổ rồi hỏi. Câu trả lời kèm trích dẫn điều luật gốc; thiếu căn cứ thì từ chối.

Ưu tiên đơn giản, chạy được, đo được. Không thêm tính năng vận hành thực tế.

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

## 6. Huấn luyện và đánh giá

- Train Qwen3-1.7B bằng QLoRA để chấm `ISREL` và `ISSUP`.
- So sánh bốn bản để đo tác dụng của việc chấm và của việc train:

| Bản | `JUDGE`     | Mô hình chấm                   |
| --- | ----------- | ------------------------------ |
| A   | `none`      | Không chấm                     |
| B   | `qwen-base` | Qwen gốc                       |
| C   | `qwen`      | Qwen đã train, sản phẩm chính  |
| D   | `gemini`    | Gemini, dùng khi dev và dự phòng |

Chỉ số: trích đúng điều, tìm đủ điều, từ chối đúng, từ chối nhầm.

## 7. Lịch

| Ngày     | Mốc                                                        |
| -------- | ---------------------------------------------------------- |
| 28-31/12 | Khung FastAPI, web, database; `ingest`; train thử 100 mẫu       |
| 1/1      | Nghỉ                                                       |
| 2-4/1    | Luồng hỏi đáp chạy trọn với Gemini; chuẩn bị dữ liệu train |
| 5-7/1    | Train, gắn Qwen; quyết định ngày 7/1                       |
| 8-9/1    | Sửa, train lại nếu cần                                     |
| 10-11/1  | Chạy đánh giá, khóa code                                   |
| 12-14/1  | Báo cáo, slide, tổng duyệt                                 |
| 15/1     | Nộp                                                        |

Nếu trễ, cắt theo thứ tự: BM25, kho luật có sẵn, nhãn hiệu lực, tách câu hỏi. Nếu train không kịp, dùng `JUDGE=gemini` làm sản phẩm và báo cáo trung thực kết quả train.
