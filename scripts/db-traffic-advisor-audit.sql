-- ============================================================================
-- Phase 6-D 운영 트래픽 누적 후 DB 인덱스·RLS 정책 재점검 (읽기 전용 진단 SQL)
-- ============================================================================
-- 용도: 상용 트래픽 14~30일 이상 누적 후 Supabase SQL Editor 또는 psql에서 실행하여
--       실제 미사용 레거시 인덱스 제거 후보와 중복 Permissive RLS 통합 대상을 식별한다.
-- 주의: 이 스크립트는 읽기 전용(SELECT)만 수행하며 DB 상태를 변경하지 않는다.
-- ============================================================================

-- 1. 통계 누적 기간 확인 (stats_reset 이후 14일 미만이면 인덱스 삭제 보류 권장)
SELECT
  datname,
  stats_reset,
  now() - stats_reset AS stats_age,
  CASE
    WHEN stats_reset IS NULL OR now() - stats_reset < interval '14 days'
      THEN 'HOLD: 통계 누적 기간 14일 미만 — 삭제 판단 보류'
    ELSE 'OK: 14일 이상 통계 누적 완료'
  END AS readiness_status
FROM pg_stat_database
WHERE datname = current_database();

-- 2. Phase 5 신설 FK 인덱스(idx_fk_*) 활용 현황
SELECT
  schemaname,
  relname AS table_name,
  indexrelname AS index_name,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch,
  pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes
WHERE schemaname IN ('core', 'bath', 'piano', 'platform')
  AND indexrelname LIKE 'idx_fk_%'
ORDER BY idx_scan DESC, pg_relation_size(indexrelid) DESC
LIMIT 100;

-- 3. 미사용 레거시 인덱스 후보 (PK/UNIQUE/idx_fk_% 제외, idx_scan = 0, 쓰기 부하 순 정렬)
SELECT
  ui.schemaname,
  ui.relname AS table_name,
  ui.indexrelname AS index_name,
  pg_size_pretty(pg_relation_size(ui.indexrelid)) AS index_size,
  pg_relation_size(ui.indexrelid) AS index_bytes,
  ut.seq_scan,
  ut.idx_scan AS table_total_idx_scan,
  (COALESCE(ut.n_tup_ins, 0) + COALESCE(ut.n_tup_upd, 0) + COALESCE(ut.n_tup_del, 0)) AS total_writes,
  pg_get_indexdef(ui.indexrelid) AS index_def
FROM pg_stat_user_indexes ui
JOIN pg_stat_user_tables ut ON ut.relid = ui.relid
JOIN pg_index ix ON ix.indexrelid = ui.indexrelid
WHERE ui.schemaname IN ('core', 'bath', 'piano', 'platform')
  AND ui.idx_scan = 0
  AND ui.indexrelname NOT LIKE 'idx_fk_%'
  AND NOT ix.indisprimary
  AND NOT ix.indisunique
  AND NOT EXISTS (
    SELECT 1 FROM pg_constraint con WHERE con.conindid = ui.indexrelid
  )
ORDER BY total_writes DESC, pg_relation_size(ui.indexrelid) DESC
LIMIT 100;

-- 4. 동일 (schema, table, cmd, roles) 내 다중 Permissive RLS 정책 잔존 현황
SELECT
  schemaname,
  tablename,
  cmd,
  roles,
  count(*) AS policy_count,
  array_agg(policyname ORDER BY policyname) AS policy_names
FROM pg_policies
WHERE schemaname IN ('core', 'bath', 'piano', 'platform')
  AND permissive = 'PERMISSIVE'
GROUP BY schemaname, tablename, cmd, roles
HAVING count(*) > 1
ORDER BY count(*) DESC, schemaname, tablename, cmd;
