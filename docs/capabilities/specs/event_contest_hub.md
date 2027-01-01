# Capability 스펙: 발표회·대회 허브 (`event_contest_hub`) — Phase 2 (2-1 B안) 확정 설계안

> **작성 원칙**: Capability 스펙은 **업종 중립적(Industry-Agnostic) 공통 업무 규칙**만 정의합니다. 특정 업종(`piano`, `taekwondo` 등)의 화면 라벨이나 진입 메뉴 차이는 각 업종 어댑터에 위임합니다.
>
> **상태**: **Phase 2 (2-1 B안) 적용 완료** (`2027-01-01`, 원격 `xlsfnfolrrhxsxazmhjb` 마이그레이션 6건·실DB 검증·Repository/UI 연동 완료).

---

## 1. 메타데이터 및 성숙도
- **Capability ID**: `event_contest_hub` (`src/capabilities/event_contest_hub/`)
- **번들 매핑**: `CAPABILITY_BUNDLES` 등록 완료 (`Y`, 리소스: `event_contests`, `event_contest_entries`)
- **성숙도 등급**: `PARTIAL` → Phase 2 적용 후 `VERIFIED` 목표
- **제품 범위**: Moa 핵심

---

## 2. 아키텍처 결정: Option B + 2-1 B안

### 2.1 단일 진실 공급원(SSOT) 역할 분담
| 데이터 영역 | SSOT 저장소 | 역할 |
| :--- | :--- | :--- |
| **일정 헤더 (캘린더 노출)** | `core.events` | 행사명, 날짜, 유형(`concert`/`competition`), 참가비 기본값, 설명, 캘린더·연주영상 연결 기준 |
| **행사 확장 메타 (허브 헤더)** | `core.event_contests` | `source_event_id`로 `core.events`와 1:1 연결. 장소(`venue_name`), 마감일, 심사 루브릭(`rubric_criteria`), 진행 상태 |
| **참가자·곡명·순번·심사·수상** | `core.event_contest_entries` | 기존 `localStorage` 취합 보드(`pieceTitle`, `status`, `feePaid`)를 대체하는 **행 단위 영속 저장소** (다중 강사 동시 편집 안전) |
| **실제 참가비 수납 원장** | `IncomeEntry` (`sourceType: 'recital'`) | 실제 입금·청구 여부 SSOT (`sourceId: '<eventId>:<customerId>'`). 보드의 `fee_paid_manual`과 명확히 분리 |
| **종료 후 성취도 이력** | `piano.achievements` 등 업종 성취 테이블 | Phase 3에서 `metadata: { eventId, entryId }` 멱등 내보내기로 연결 |

### 2.2 왜 `core.events.metadata`(A안) 대신 `core.event_contest_entries`(B안)인가
1. **동시 편집 충돌 방지**: 원장/강사 여러 명이 동시에 각자 담당 학생의 곡명·상태를 저장해도 행(row) 단위 upsert라 서로 덮어쓰지 않음.
2. **이미 존재하는 테이블 재사용**: `20261017100000_substitute_entry_contest.sql`에 `performance_piece`, `entry_order`, `score_details`, `final_score`, `award_title`, `certificate_issued`, `status`가 이미 구현되어 있음.
3. **업종 중립 재사용**: 태권도 승품심사, 발레 발표회, 어학원 스피치 대회 등에서도 동일 테이블·엔진(`eventContestEngine.ts`)을 공유.
4. **비파괴 보존**: 일정 헤더(`core.events`)가 삭제돼도 `ON DELETE SET NULL`로 참가·수상·상장 기록을 보존.

---

## 3. 데이터 모델 및 보안 설계 (승인 대상 마이그레이션 초안)

### 3.1 스키마 변경 범위 (Additive Only — 기존 데이터 무손실)

#### `core.event_contests` 확장
- `source_event_id UUID NULL REFERENCES core.events(id) ON DELETE SET NULL`
  - 부분 유니크 인덱스: `UNIQUE (organization_id, source_event_id) WHERE source_event_id IS NOT NULL`
- `CHECK` 제약 보강:
  - `event_category IN ('concert', 'contest', 'exhibition', 'tournament')`
  - `status IN ('draft', 'open', 'in_progress', 'completed', 'archived')`
  - `entry_fee >= 0`

#### `core.event_contest_entries` 확장
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()` + `core.set_updated_at()` 트리거
- `fee_paid_manual BOOLEAN NOT NULL DEFAULT false` *(수납 원장 미연동 현장 수령/면제 확인 전용 보조 플래그)*
- `fee_note TEXT NULL` *(현금 수령·면제 사유 메모)*
- `participation_memo TEXT NULL` *(고민중/불참 상담 메모)*
- `status` 허용값 확장:
  - `'pending'` (고민 중)
  - `'declined'` (불참)
  - `'registered'` (접수)
  - `'confirmed'` (참가 확정)
  - `'performed'` (발표 완료)
  - `'absent'` (결석)
- 부분 유니크 인덱스 (동일 행사 내 고객 중복 접수 차단, 외부 게스트 `NULL` 허용):
  - `UNIQUE (contest_id, participant_id) WHERE participant_id IS NOT NULL`
- 보조 인덱스:
  - `(organization_id, contest_id, status)` (보드 필터/집계용)

> **상태 매핑 규칙 (`EventQuickBoard` ↔ DB)**
> - 보드 `participating` ↔ DB `'confirmed'` (조회 시 `'registered'`, `'performed'`도 참가 확정 그룹으로 표시)
> - 보드 `pending` ↔ DB `'pending'`
> - 보드 `declined` ↔ DB `'declined'`

### 3.2 RLS 정책 상향 (최신 보안 기준 정렬)
기존 `20261017100000_substitute_entry_contest.sql`의 `core.is_org_member` `FOR ALL` 정책을 최근 마이그레이션(`20261227010000`, `20261231120000`)과 동일한 기준으로 상향합니다.
- 대상: `core.event_contests`, `core.event_contest_entries`
- 정책 분리: `SELECT` / `INSERT` / `UPDATE` / `DELETE` (`TO authenticated`)
- 조건: `core.is_org_staff_actor(organization_id)` (비직원/타 테넌트 차단)

### 3.3 원자적 RPC 명세 (`SECURITY DEFINER`, `SET search_path = core, public, auth`)
모든 RPC는 진입 시 `auth.uid() IS NOT NULL AND core.is_org_staff_actor(p_organization_id)`를 검증하고 위반 시 `42501` 예외를 발생시킵니다.

| RPC 함수 | 책임 | 동시성 / 멱등성 보장 |
| :--- | :--- | :--- |
| `core.ensure_event_contest_for_event(...)` | `core.events` ID에 대응하는 `core.event_contests` 1:1 생성 또는 기존 행 반환 | `UNIQUE (organization_id, source_event_id)` 기반 멱등 upsert |
| `core.upsert_event_contest_entry(...)` | 단일 참가자 상태·곡명·`fee_paid_manual`·메모·심사점수·수상명 저장 | 행 단위 upsert (`contest_id, participant_id`), 기존 `entry_order` 보존 |
| `core.sync_event_contest_participants(...)` | `core.events.metadata.participantIds`와 `event_contest_entries` 확정 목록 동기화 | 강사 스코프(`p_scoped_customer_ids`) 내만 변경해 타 강사 참가자 보존; 기존 곡명·점수·수상·`pending`/`declined` 데이터 삭제 금지 |
| `core.reorder_event_contest_entries(...)` | 큐시트 등번호(`entry_order`) 일괄 재부여 | 대상 행 `FOR UPDATE` 잠금 후 1..N 재정렬 |
| `core.import_local_recital_board_entries(...)` | 기존 `localStorage` 보드 데이터 비파괴 1회성 이관 | `overwrite = false` 기본값으로 DB에 이미 값이 있으면 유지 |

---

## 4. 클라이언트 계층 및 비파괴 이관 설계

### 4.1 Repository 경계 (UI → Supabase 직접 호출 금지)
- `src/capabilities/event_contest_hub/data/eventContestRepository.ts` (신규 예정)
  - UI(`EventManagementView`, `EventQuickBoard`)는 Repository 인터페이스만 의존
  - 구현체:
    1. Supabase RPC/테이블 어댑터 (온라인·DB 연결 환경)
    2. 기존 `localStorage` 어댑터 (오프라인·미연결 폴백 + `LocalStorageNoticeBanner` 정직한 표기)

### 4.2 기존 `localStorage` 데이터 이관 UX
1. `localStorage` 키(`moa_piano_recital_quick_board_<orgId>_<eventId>`)에 데이터가 존재하고 DB 연동이 활성화되면, 보드 상단에 **"기존 로컬 입력 데이터 N건 가져오기"** 배너를 표시.
2. 사용자가 클릭하면 `import_local_recital_board_entries`를 호출(중복 시 DB 최신값 우선, 결과 리포트 토스트 제공).
3. 이관 성공 전까지 기존 `localStorage` 키는 **자동 삭제하지 않음** (롤백 안전).

### 4.3 참가비 납부 표시 3단계 분리 (2-2 연계)
- **수납 완료 (원장 확인)**: `IncomeEntry`에 `sourceType: 'recital'`, `sourceId: '<eventId>:<customerId>'` 존재 → 자동 표시 (수정 불가, 수납 내역으로 연결)
- **수동 확인 (현장/예외)**: 원장 기록은 없지만 `fee_paid_manual = true` → 정직하게 `수동 확인(원장 미연동)` 표시
- **미납**: 둘 다 없음

### 4.4 UI/설계 준수 사항
- 공통 프리미티브(`Modal`, `FormModal`, `StatusBadge`, `Select`, `Textarea`, `CurrencyInput`, `Button`)만 사용
- 심사 점수 입력 시 [`awardContestEntry`](../../../src/capabilities/event_contest_hub/domain/eventContestEngine.ts) 재사용 (자동 평균·수상명 계산, 수동 덮어쓰기 가능)
- 용어 다형성: `useTerminology()` 치환 준수 (`원생` 등 업종 고정 용어 금지)
- `useClipboard` 공용 훅으로 클립보드 복사 통일 (Phase 3 연계)

---

## 5. 단계별 실행 및 검증 계획

### 실행 순서 (마이그레이션 승인 후)
1. **DB 마이그레이션 작성**: `supabase/migrations/<timestamp>_event_contest_b_consolidation.sql` (`-- moa-lint:strict`, `BEGIN`/`COMMIT`, `ROLLBACK` 주석 포함)
2. **타입 갱신**: `src/lib/supabase/schemas/core.tables.b.types.ts` 반영
3. **Repository & 어댑터 구현**: `eventContestRepository.ts`, `EventQuickBoard`/`EventManagementView` 전환
4. **2-2 · 2-3 연결**: `fee_paid_manual` vs `IncomeEntry` 3상태 표시, 심사 점수·수상 확정·등번호 편집 모달
5. **기존 `localStorage` 이관 배너** + 회귀 테스트

### 검증 체크리스트
- **단위 테스트**: 상태 매핑, 스코프 병합, 수납 3상태 판정, 등번호 재정렬, `import` 충돌 정책
- **DB/RLS 검증**: 타 테넌트 차단, 비직원 차단, `source_event_id` 멱등성, 행사 삭제 시 엔트리 보존(`ON DELETE SET NULL`), 동시 upsert 무충돌
- **정적 게이트**: `npm run check:ui`, `npm run check:ssot`, `npm run check:terminology-leak`, `npm run check:type-safety`, `npx tsx scripts/check-architecture.ts`, `npm run build` (배포 전 `npm run check:all`)

---

## 6. 확정 결정 사항 (`2027-01-01`)
1. **`participant_id` 외래키**: `REFERENCES core.customers(id) ON DELETE SET NULL` (nullable FK — 외부 게스트는 `NULL` + `participant_name` 허용, 고객 삭제 시 수상·상장 이력 보존, RPC 내 `organization_id` 일치 검증 병행)
2. **행사 삭제 시 연계 데이터 정책**: `source_event_id ... ON DELETE SET NULL` 확정 (일정 삭제 시 수상·상장·점수 이력 보존)
3. **진행 순서**: **Phase 3 (DB 변경 0건)** 선행 구현·검증 → 이후 Supabase 연결 시점에 **Phase 2 (SQL 마이그레이션 + Repository + 실DB RLS/RPC 검증)** 일괄 적용
