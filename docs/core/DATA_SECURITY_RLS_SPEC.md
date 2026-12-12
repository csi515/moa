# 데이터 보안 및 멀티테넌트 RLS 스펙 (`DATA_SECURITY_RLS_SPEC`)

- **관할**: `supabase/migrations/` (241개 SQL 파일 기준 231개 활성 테이블), `src/core/database/` (RLS 시뮬레이션 샌드박스)
- **주의**: 로컬 마이그레이션 파일 기준 실측이며, 원격 운영 DB 적용 상태는 **미확인**입니다.

---

## 1. 스키마 및 테이블 소유권 분포 (활성 231개 테이블)

| 스키마 | 활성 테이블 수 | 성격 |
| :--- | :---: | :--- |
| `core` | **200** | Core 플랫폼 테이블 + 대부분의 Capability 테이블 |
| `piano` | **21** | 피아노 업종 전용 레거시/전용 스키마 |
| `bath` | **6** | 사우나/목욕(`sauna_jjimjilbang`) 전용 스키마 |
| `platform` | **4** | SaaS 플랜·구독·기능 권한 (`plans`, `subscriptions`, `subscription_items`, `feature_entitlements`) |

---

## 2. 테넌트 격리(`organization_id`) 및 RLS 규율

1. **테넌트 컬럼 규율**:
   - 활성 231개 중 **212개**가 `organization_id` (또는 `tenant_id`)를 직접 보유합니다.
   - 미보유 19개는 글로벌/사용자/정책 테이블 13개(`organizations`, `profiles`, `auth_providers`, `parents`, `students`, `permission_catalog`, `permission_key_aliases`, `sensitive_field_policies`, `rate_limit_configs`, `platform.plans` 등)와 부모 FK 상속 자식 테이블 6개(`product_variants`, `sale_items`, `sale_return_items`, `service_staff`, `shuttle_stops`, `learning_journal_comments`)입니다.
2. **RLS 활성화 규율**:
   - 활성 231개 중 **230개**에 `ENABLE ROW LEVEL SECURITY`가 적용되어 있습니다.
   - **알려진 결함 (핫픽스 검토 대상)**: `core.permission_key_aliases` (`20261128220000_phase4_rbac_permission_unification.sql`)에 `ENABLE ROW LEVEL SECURITY`가 누락되어 있습니다.
   - `core.security_profile_email_snapshot`, `core.guardian_link_attempts`는 RLS 활성화 + 정책 0개(service_role 전용 차단) 패턴입니다.
3. **Soft Delete (`deleted_at`) 무결성**:
   - `core.customers`, `core.organization_members`, `core.passes` 등 주요 엔티티는 `deleted_at` + 부분 유니크 인덱스(`WHERE deleted_at IS NULL`) + `RESTRICTIVE` RLS 정책(`customers_hide_deleted`, `passes_hide_deleted`) + `core.soft_delete_record()`를 적용합니다.

---

## 3. 알려진 마이그레이션 주의사항

- `supabase/migrations/20261024100000_separate_rank_and_feature_permissions_down.sql`가 `migrations/` 내부에 혼입되어 있어 실행 순서상 직전 마이그레이션의 `feature_permissions` 및 관련 RPC를 즉시 삭제하는 구조적 위험이 있습니다 ([`DB_MIGRATION_AND_ROLLBACK_GUIDE.md`](../operations/DB_MIGRATION_AND_ROLLBACK_GUIDE.md) 참조).
