# DB 마이그레이션 및 롤백 운영 가이드 (`DB_MIGRATION_AND_ROLLBACK_GUIDE`)

- **대상 경로**: `supabase/migrations/` (현행 241개 SQL 파일)
- **주의**: 로컬 마이그레이션 파일의 존재가 원격 운영 DB 적용을 보장하지 않습니다.

---

## 1. 마이그레이션 작성 및 검증 규칙

1. **Expand & Contract 패턴**: 기존 컬럼·테이블을 즉시 `DROP`하지 않고 확장(Expand) → 코드 이관 → 수축(Contract) 순서로 진행합니다.
2. **필수 보안 규율 (`docs/rules/2_DATA_AND_SECURITY.md`)**:
   - 모든 테넌트 테이블에 `organization_id REFERENCES core.organizations(id) ON DELETE CASCADE` 포함
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` 및 테넌트 격리 `POLICY` 필수
   - `deleted_at` 사용 시 부분 유니크 인덱스(`WHERE deleted_at IS NULL`) 필수
3. **로컬 사전 검증**:
   ```bash
   npm run check:migration-syntax   # @libpg-query/parser SQL 구문 검증
   npm run check:migrations         # 테넌트 FK, deleted_at, RLS 린트 (-- moa-lint:strict 권장)
   ```

---

## 2. 롤백(`_down.sql`) 및 아카이브 운영 원칙

- **절대 금지**: `supabase/migrations/` 내부에 `_down.sql` 파일을 함께 두지 않습니다. Supabase CLI는 타임스탬프 알파벳 순으로 모든 `.sql`을 정방향 실행합니다.
- **알려진 현행 위험**: `supabase/migrations/20261024100000_separate_rank_and_feature_permissions_down.sql`가 `migrations/` 내부에 혼입되어 있으며, `core.permission_key_aliases` 테이블에 `ENABLE ROW LEVEL SECURITY`가 누락되어 있습니다(별도 코드/DB 핫픽스 단계에서 조치 필요).
- **롤백 원칙**: 운영 DB에 이미 적용된 마이그레이션은 기존 파일을 수정·삭제하지 말고, **새로운 정방향 타임스탬프 마이그레이션(역연산 SQL)**으로 복구합니다.
