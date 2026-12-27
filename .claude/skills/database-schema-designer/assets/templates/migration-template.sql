-- <Migration này làm gì, vì sao>. Module sở hữu: backend/internal/<module>.

-- +goose Up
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

-- +goose Down
DROP TABLE table_names;
