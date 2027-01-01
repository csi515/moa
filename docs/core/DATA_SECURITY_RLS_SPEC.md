# 데이터 보안 및 멀티테넌트 RLS 스펙 (`DATA_SECURITY_RLS_SPEC`)

- **관할**: `supabase/migrations/` (271개 SQL 파일 기준 217개 활성 테이블), `src/core/database/` (RLS 시뮬레이션 샌드박스)
- **주의**: 로컬 마이그레이션 파일 기준 실측이며, 원격 운영 DB 적용 상태는 **미확인**입니다.

---

## 1. 스키마 및 테이블 소유권 분포 (활성 217개 테이블)

| 스키마 | 활성 테이블 수 | 성격 |
| :--- | :---: | :--- |
| `core` | **186** | Core 플랫폼 테이블 + 대부분의 Capability 테이블 |
| `piano` | **21** | 피아노 업종 전용 레거시/전용 스키마 |
| `bath` | **6** | 사우나/목욕(`sauna_jjimjilbang`) 전용 스키마 |
| `platform` | **4** | SaaS 플랜·구독·기능 권한 (`plans`, `subscriptions`, `subscription_items`, `feature_entitlements`) |

---

## 2. 테넌트 격리(`organization_id`) 및 RLS 규율

1. **테넌트 컬럼 규율**:
   - 대부분의 비즈니스 테이블이 `organization_id` (또는 `tenant_id`)를 직접 보유합니다.
   - 예외는 글로벌/사용자/정책 테이블(`organizations`, `profiles`, `auth_providers`, `permission_catalog`, `permission_key_aliases`, `sensitive_field_policies`, `rate_limit_configs`, `platform.plans` 등)과 부모 FK 상속 자식 테이블(`product_variants`, `sale_items`, `sale_return_items`, `service_staff`, `shuttle_stops`, `learning_journal_comments`)입니다.
   - 소비자/학부모 포털 전용 레거시 테이블(`core.parents`, `core.parent_invitations`, `core.org_parent_profiles`, `core.guardian_link_attempts`)은 `20261229000000_drop_consumer_portal_objects.sql`로 제거되었습니다.
2. **RLS 활성화 규율**:
   - `core.permission_key_aliases` RLS 누락은 `20261209200000_permission_key_aliases_rls.sql` 및 `20261227010000_phase1_rls_and_rbac_unification.sql`로 해소되었습니다.
   - `core.security_profile_email_snapshot` 등 내부 테이블은 RLS 활성화 + 정책 0개(service_role 전용 차단) 패턴을 사용합니다.
3. **Soft Delete (`deleted_at`) 무결성**:
   - `core.customers`, `core.organization_members`, `core.passes` 등 주요 엔티티는 `deleted_at` + 부분 유니크 인덱스(`WHERE deleted_at IS NULL`) + `RESTRICTIVE` RLS 정책(`customers_hide_deleted`, `passes_hide_deleted`) + `core.soft_delete_record()`를 적용합니다.

---

## 3. 마이그레이션 정합성 이력

- 과거 `migrations/` 내부에 혼입됐던 `20261024100000_separate_rank_and_feature_permissions_down.sql`은 제거 완료되었습니다.
- 신규 롤백 SQL은 반드시 `supabase/rollbacks/` 하위에 분리 보관합니다 ([`DB_MIGRATION_AND_ROLLBACK_GUIDE.md`](../operations/DB_MIGRATION_AND_ROLLBACK_GUIDE.md) 참조).
