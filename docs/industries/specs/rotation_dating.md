# 업종 스펙: 오프라인 로테이션 소개팅 (`rotation_dating`)

- **Preset ID**: `rotation_dating` (`src/app/presets/categories/spacePresets.ts`, 별칭 `rotation-dating`)
- **UI 형태**: 전용 업종 모듈 (`src/industries/rotation_dating/` + `GenericIndustryShell` / `genericDefaultViewMap` 라우팅) — ERP 백오피스 전용
- **외부 고객 PWA**: 별도 리포지토리(`www.브랜드도메인.com`)에서 동일 Supabase의 **허용된 RPC 및 Realtime만 호출**
- **상태**: Phase 1(DB/RLS/RPC) + Phase 2(ERP 모듈·로테이션 엔진·프리셋 등록) 완료

---

## 1. 아키텍처 경계 및 2-Tier 분리 원칙

1. **하위 계층 무수정**: Core(`auth`, `organizations`, `credit_wallet`)와 기존 Capability(`booking`, `passes`, `scheduling`, `attendance`)의 공용 스키마·RPC를 수정하지 않고, `core.dating_*` 확장 테이블 및 전용 RPC로 조합합니다.
2. **테넌트 격리 SSOT**: 모든 `dating_*` 테이블은 `organization_id REFERENCES core.organizations(id) ON DELETE CASCADE`를 기본 격리 키로 사용합니다(다지점 확장 시 `location_id` 병행).
3. **외부 메시징 API 배제**: 카카오 알림톡·SMS 연동 없이 고객 PWA 상태 트래커와 Supabase Realtime(`core.dating_events`)으로 현장 안내 및 매칭 공개를 완결합니다.

---

## 2. Preset 고유 비즈니스 룰

### Rule 1. 선(先)신청 · 후(後)승인 · 입금 확정 상태 머신
`pending`(신청/서류제출) → `approved`(서류·성비 승인 → 입금 계좌 노출) / `waitlist`(성별 정원 초과 대기) → `confirmed`(입금/이용권 확정 → 좌석코드 `M-01`, `F-01` 부여) → `checked_in`(현장 QR/이름 체크인) / `rejected` / `cancelled`

### Rule 2. 로테이션 테이블 자동 배정 및 예외 처리
- 여성 고정 착석, 남성 라운드별 시계 방향 이동
- 전체 라운드 내 동일 이성 중복 매칭 금지, 동일 직장(`company_name`) 및 차단 키워드 회피
- 당일 결원(No-show) 발생 시 잉여 인원에게 휴식 라운드(`Bye`)를 자동 배정해 즉시 재계산

### Rule 3. 현장 실시간 동기화 및 개인 메모 보안
- ERP MC 콘솔의 `[라운드 시작]`, `[다음 이동]`, `[투표 오픈]` 제어 시 `core.dating_events`(`status`, `current_round`, `round_ends_at`)가 갱신되어 Supabase Realtime으로 전 참가자 PWA에 동기화됩니다.
- `core.dating_memos`는 `author_app_id` 본인만 `access_token` 기반 RPC로 조회·수정할 수 있습니다.

### Rule 4. 시간차 매칭 공개 (`Time-Gated Reveal`)
- 1~3지망 투표 제출 시 쌍방 선택(`is_matched = true`) 자동 판정.
- 연락처(`dating_customer_contacts.contact_id`)는 별도 테이블로 분리하고, `core.get_dating_match_results(p_access_token)` RPC가 **`now() >= event.reveal_at AND is_matched = true`** 인 경우에만 반환합니다.

---

## 3. DB 스키마 및 하드닝 마이그레이션
- `supabase/migrations/20261213100000_rotation_dating_schema.sql` — 8개 `core.dating_*` 테이블, RLS, `process_dating_application_atomic`
- `supabase/migrations/20261213110000_rotation_dating_pwa_rpcs.sql` — 외부 고객 PWA 전용 `SECURITY DEFINER` RPC 6종
- `supabase/migrations/20261213120000_rotation_dating_hardening.sql` — 상태 전이 가드, `MAX` 좌석코드 충돌 방지, `save_dating_rotations_atomic` RPC
- `supabase/migrations/20261213130000_rotation_dating_submit_idor_fix.sql` — 동일 회차 중복 신청 시 기존 `access_token` 재반환 및 프로필 덮어쓰기 차단 (`ALREADY_APPLIED`)

| 테이블 (`core.*`) | 핵심 컬럼 | 보안 / 격리 |
| :--- | :--- | :--- |
| `dating_venues` | `organization_id`, `name`, `address`, `capacity`, `rental_fee`, `snack_cost_per_person` | ERP 멤버 RLS |
| `dating_customers` | `organization_id`, `name`, `gender` (`M`/`F`), `birth_year`, `phone`, `job_title`, `company_name`, `verify_doc_url`, `verify_status`, `noshow_count`, `is_blacklisted` | ERP 멤버 RLS (anon 직접 SELECT 금지) |
| `dating_customer_contacts` | `organization_id`, `customer_id`, `contact_id` | ERP 멤버 RLS (`reveal_at` 이후 RPC로만 공개) |
| `dating_events` | `organization_id`, `venue_id`, `title`, `event_date`, `max_male`, `max_female`, `price`, `bank_info`, `status`, `current_round`, `round_ends_at`, `reveal_at` | ERP 멤버 RLS + Realtime 구독 |
| `dating_applications` | `organization_id`, `event_id`, `customer_id`, `status`, `seat_code`, `voucher_id`, `access_token` | ERP 멤버 RLS (`access_token` 해시/토큰 RPC) |
| `dating_rotations` | `organization_id`, `event_id`, `round_no`, `table_no`, `male_app_id`, `female_app_id` | ERP 멤버 RLS |
| `dating_memos` | `organization_id`, `event_id`, `author_app_id`, `target_app_id`, `rating`, `note` | 본인 RPC 전용 |
| `dating_votes` | `organization_id`, `event_id`, `voter_app_id`, `target_app_id`, `rank`, `message`, `is_matched` | 본인 RPC 전용 |

---

## 4. 별도 고객 PWA 저장소용 Supabase API 계약

외부 고객 PWA(`www.브랜드도메인.com`)는 테이블 직접 쿼리 대신 아래 **`SECURITY DEFINER` RPC**만 호출합니다:
1. `core.get_public_dating_events(p_organization_id uuid)` → 모집 중/진행 중 회차 목록 및 남녀 잔여석
2. `core.submit_dating_application(...)` → 지원서·서류 경로·연락처 제출, `access_token` 반환
3. `core.get_dating_participant_board(p_access_token text)` → 신청 상태 트래커, 확정 시 좌석·장소, 현재 라운드 배정 테이블 및 본인 메모
4. `core.upsert_dating_memo(p_access_token text, p_target_app_id uuid, p_rating int, p_note text)` → 라운드별 개인 메모 저장
5. `core.submit_dating_votes(p_access_token text, p_votes jsonb)` → 1~3지망 투표 및 쌍방 매칭 판정
6. `core.get_dating_match_results(p_access_token text)` → `now() >= reveal_at` 이후 매칭 상대 프로필·연락처(`contact_id`) 조회
