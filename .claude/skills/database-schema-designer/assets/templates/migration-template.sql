-- <Migration này làm gì, vì sao>. Module sở hữu: backend/ulex/<module>.
-- Lệnh huỷ đặt ở <số>_<ten>.rollback.sql: DROP TABLE table_names;

CREATE TABLE table_names (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  notebook_id BIGINT NOT NULL REFERENCES notebooks(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'done')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Phục vụ: <truy vấn nào, file nào>.
CREATE INDEX ON table_names (notebook_id);
