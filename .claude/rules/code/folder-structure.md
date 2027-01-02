# Cấu trúc thư mục

File mới đặt đúng chỗ theo layout này (thiết kế mục 2, 3). Không tự thêm thư mục ở gốc.

```
compose.yaml
infra/                    # cấu hình Nginx, Prometheus, dashboard Grafana
backend/
  requirements.txt
  migrations/             # yoyo, file SQL
  tests/                  # pytest
  ulex/
    main.py               # nơi DUY NHẤT chọn bản cài đặt, tạo app FastAPI
    auth/                 # tài khoản, phiên          (users, sessions)
    notebook/             # sổ, tài liệu, điều luật   (notebooks, documents, articles, catalog_laws)
    ingest/               # đọc file, tách điều, tạo vector
    retrieval/            # tìm điều, điều dẫn chiếu
    qa/                   # hỏi đáp, quyết định       (qa_logs)
    httpapi/              # nhận request, trả JSON
    platform/             # gemini, llamacpp, pdftext, postgres, redis
web/app/
  routes.ts, routes/
  components/             # chỉ hiển thị
  lib/api.ts              # nơi DUY NHẤT gọi backend
training/                 # notebook QLoRA
eval/                     # script Python đánh giá, drift.py; thư viện riêng ở eval/requirements.txt
  bench/                  # đo vận hành: latency.py, locustfile.py, power.py, flops.py
docs/
```

## Chiều phụ thuộc

```
httpapi ─> auth, notebook, ingest, qa
qa ─> retrieval ─> notebook
ingest ─> notebook
```

Gói có bảng nào thì chỉ gói đó đọc ghi bảng ấy. Guard (`.claude/hooks/guards/py.mjs`) kiểm cả hai luật.
