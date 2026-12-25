-- 학생의 현재 교재(진도) 참조 컬럼 추가 (표시명 level과 함께 SSOT 유지)
ALTER TABLE piano.customers
  ADD COLUMN IF NOT EXISTS current_textbook_id uuid NULL REFERENCES piano.textbooks(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_piano_customers_current_textbook_id
  ON piano.customers(current_textbook_id)
  WHERE current_textbook_id IS NOT NULL;
