# 업종 스펙: 오프라인 로테이션 소개팅 (`rotation_dating`)

- **Preset ID**: `rotation_dating` (`src/app/presets/categories/spacePresets.ts`, 별칭 `rotation-dating`)
- **UI 형태**: 전용 업종 모듈 (`src/industries/rotation_dating/` + `GenericIndustryShell` / `genericDefaultViewMap` 라우팅) — ERP 백오피스
- **외부 고객 신청·참가 화면 (안 1-B 확정)**: 별도 고객 PWA 리포지토리 없이 모노레포 내 **비로그인 공개 웹 링크(`/c/:code/dating`, 피아노 `/c/:code/consultation`과 동일 패턴)**로 완결 (`?token=<access_token>`으로 상태·타이머·투표·매칭공개까지 확장)
- **상태**: Phase 1(DB/RLS/RPC) + Phase 2(ERP MVP·로테이션 엔진·프리셋 등록) 완료 → **Phase A~D 확장 설계 확정 (`2027-01-01`, 구현/DB 변경 전 승인 대기)**

---

## 1. 아키텍처 경계 및 6단계 Capability 검증 (`AGENTS.md` 준수)

### 1.1 3계층 경계 및 공개 링크 단일화 원칙
1. **신규 `dating` Capability 미생성**: 아래 6단계 검증 결과 기존 Capability 재사용과 타 업종 기능 승격으로 충족되므로 독립 Capability를 새로 만들지 않습니다.
2. **테넌트 격리 SSOT**: 모든 `core.dating_*` 테이블은 `organization_id REFERENCES core.organizations(id) ON DELETE CASCADE`를 격리 키로 사용합니다.
3. **외부 메시징 API 배제**: 카카오 알림톡·SMS 없이 공개 웹 링크(`/c/:code/dating?token=...`), Realtime 상태 동기화, **0원 클립보드 안내문 복사 템플릿**으로 운영을 완결합니다.
4. **별도 고객 PWA 미배포 (안 1-B)**: 소비자 포털 제거 정책(`20261229000000_drop_consumer_portal_objects.sql`)과 일관되게, 고객 회원가입/로그인 없이 `access_token` 기반 RPC + 최소 공개 Realtime만 사용합니다.

### 1.2 신규 Capability 불필요 검증 (6단계)
1. **기존 Capability로 해결 가능한가?** 체크인(`entry_pass_ticket`), 노쇼/블랙리스트(`customer_blacklist_guard`), 성비 대기열(`waitlist_queue`), 입금/환불(`deposit_escrow`), 동의서(`safety_consent`/`digital_contract`), 만족도(`nps_survey_collector`), 재방문(`retention_marketing`), 할인권/포인트/정산(`passes`/`credit_wallet`/`billing_invoicing`/`ledger_simple`)이 이미 존재합니다.
2. **기존 데이터 모델·설정으로 표현 가능한가?** `core.dating_*` 8개 테이블과 `businessRules`(`requireGenderBalance`, `timeGatedReveal`, `avoidSameCompany`)가 이미 배치되어 있습니다.
3. **업종 고유 로직만 남는가?** 남녀 로테이션 테이블 자동 배정(`rotationEngine.ts`)과 시간차 상호 매칭 공개(`reveal_at`)만 `rotation_dating` Preset 어댑터에 남겨두면 충분합니다.

---

## 2. Preset 고유 비즈니스 룰

### Rule 1. 선(先)신청 · 후(後)승인 · 입금 확정 상태 머신
`pending`(신청/서류제출) → `approved`(서류·성비 승인 → 입금 계좌 노출) / `waitlist`(성별 정원 초과 대기) → `confirmed`(입금/이용권 확정 → 좌석코드 `M-01`, `F-01` 부여) → `checked_in`(현장 QR/이름 체크인) / `rejected` / `cancelled`

### Rule 2. 로테이션 테이블 자동 배정 및 충돌 최소화
- 여성 고정 착석, 남성 라운드별 시계 방향 이동
- 전체 라운드 내 동일 이성 중복 매칭 금지
- **Phase B 알고리즘 고도화**: 현재 경고(`conflictReason`)만 표시하는 [rotationEngine.ts](../../../src/industries/rotation_dating/domain/rotationEngine.ts)를 **결정론적 스왑/백트래킹 회피 솔버**로 확장해 동일 직장(`company_name`)·차단 키워드 충돌을 최소화하고, 불가피한 충돌만 `conflicts` 경고로 노출
- 당일 결원(No-show) 발생 시 잉여 인원에게 휴식 라운드(`Bye`)를 자동 배정해 즉시 재계산

### Rule 3. 현장 실시간 동기화 (민감 정보 분리)
- 원격 DB(`xlsfnfolrrhxsxazmhjb`) 실사 결과 `core.dating_events`가 `supabase_realtime`에 **미등록**이며, 테이블에 `bank_info`·`price`가 포함되어 있어 직접 공개 구독 시 민감 정보 노출 위험이 있습니다.
- **설계 확정안 (Option R1 — 최소 투영 테이블)**:
  - `core.dating_event_live_states` (`event_id PK REFERENCES core.dating_events(id) ON DELETE CASCADE`, `organization_id`, `status`, `current_round`, `round_ends_at`, `updated_at`) 신설
  - `core.dating_events` `AFTER INSERT/UPDATE` 트리거가 진행 상태 4개 컬럼만 투영 테이블로 동기화
  - `supabase_realtime` publication에는 **`core.dating_event_live_states`만 등록** (`bank_info`·`price`·`title` 노출 원천 차단)
- `core.dating_memos`는 `author_app_id` 본인만 `access_token` 기반 RPC로 조회·수정합니다.

### Rule 4. 시간차 매칭 공개 (`Time-Gated Reveal`)
- 1~3지망 투표 제출 시 쌍방 선택(`is_matched = true`) 자동 판정.
- 연락처(`dating_customer_contacts.contact_id`)는 별도 테이블로 분리하고, `core.get_dating_match_results(p_access_token)` RPC가 **`now() >= event.reveal_at AND is_matched = true`** 인 경우에만 반환합니다.

### Rule 5. 증빙 서류 비공개 Storage & 파기 정책
- 원격 DB 실사 결과 `storage.buckets`가 **0개**입니다.
- **설계**: 비공개 버킷 `dating-verify-docs` (`public = false`, `file_size_limit = 10MB`, 허용 MIME: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`) 신설
- 경로 규칙: `<organization_id>/<customer_id>/<timestamp>_<uuid>.<ext>`
- 열람: ERP 스태프(`core.is_org_staff_actor(organization_id)`)만 **단기 Signed URL(60초~5분)**로 열람
- 파기 정책 (확정): 행사 종료 후 기본 **30일 경과**(테넌트별 설정 가능) 증빙 서류를 **자동 파기 배치**(Storage 객체 삭제 + `verify_doc_url = NULL` + 파기 이력 기록)로 일괄 삭제합니다.

---

## 3. 기존 DB 현황 및 Phase A 보안·정합성 마이그레이션 계획

### 3.1 기존 마이그레이션 (원격 적용 완료, 전 테이블 0행)
- `20261213100000_rotation_dating_schema.sql` — 8개 `core.dating_*` 테이블, RLS, `process_dating_application_atomic`
- `20261213110000_rotation_dating_pwa_rpcs.sql` — 외부 고객 PWA 전용 `SECURITY DEFINER` RPC 6종
- `20261213120000_rotation_dating_hardening.sql` — 상태 전이 가드, `MAX` 좌석코드 충돌 방지, `save_dating_rotations_atomic` RPC
- `20261213130000_rotation_dating_submit_idor_fix.sql` — 동일 회차 중복 신청 IDOR 차단 (`ALREADY_APPLIED`)

### 3.2 Phase A 마이그레이션 범위 (승인 후 적용)
1. **RLS 최신 기준 상향**: `dating_venues`, `dating_customers`, `dating_customer_contacts`, `dating_events`, `dating_applications`, `dating_rotations`의 레거시 `FOR ALL` + `core.is_org_member` 정책을 `TO authenticated` **4분할(`SELECT/INSERT/UPDATE/DELETE`) + `core.is_org_staff_actor(organization_id)`**로 상향. `anon` 테이블 직접 권한 회수(`dating_memos`, `dating_votes` 포함).
2. **Realtime 투영 테이블**: `core.dating_event_live_states` 생성 + 동기화 트리거 + `ALTER PUBLICATION supabase_realtime ADD TABLE core.dating_event_live_states;`
3. **Storage 버킷/정책**: `dating-verify-docs` 비공개 버킷 및 `storage.objects` 스태프 전용 RLS 정책
4. **신규 원자적 RPC (Phase A~C)**:
   - `core.set_dating_customer_verification(...)` — 서류 `verify_status`(`verified`/`rejected`) + 사유 메모 저장
   - `core.mark_dating_noshow_and_blacklist(...)` — 노쇼 누적(`noshow_count + 1`) 및 임계치 도달 시 `is_blacklisted = true`
   - `core.purge_dating_verify_doc(...)` — 증빙 파기 이력 기록 + `verify_doc_url = NULL`
   - `core.cancel_dating_application_atomic(...)` — 취소/환불 처리 + 성별 대기열(`waitlist`) 1순위 자동 승격 후보 반환
   - `core.list_dating_match_results_admin(...)` — 운영자용 쌍방 매칭 결과 집계 조회 (`dating_votes` 직접 노출 대신 정형 결과 반환)

---

## 4. 공통 Capability 재활용 및 타 업종 공통요소화(승격) 설계

### 4.1 기존 Capability 재활용 매트릭스
| 업무 영역 | 재사용 Capability | 연결 지점 / 데이터 매핑 |
| :--- | :--- | :--- |
| **현장 체크인** | `entry_pass_ticket` | `seat_code`(`M-01`, `F-01`) 기반 0원 W3C SVG QR 티켓 발권 및 중복 체크인 방어 |
| **노쇼·블랙리스트** | `customer_blacklist_guard` | `blacklistGuardEngine.ts` 임계치 정책 → `dating_customers.noshow_count` / `is_blacklisted` |
| **성비 대기열** | `waitlist_queue` | `waitlistEngine.ts` → 취소 발생 시 동성 `waitlist` 1순위 승격 추천 |
| **입금·위약금·환불** | `deposit_escrow` | `depositEscrowEngine.ts` → 승인 후 입금 확인/노쇼 위약금·환불 상태 추적 |
| **법적 동의·서약** | `safety_consent` · `digital_contract` | 개인정보·신분증 파기 동의, 촬영·노쇼 규정 전자 서약 |
| **종료 후 설문** | `nps_survey_collector` | `npsSurveyEngine.ts` → 행사 진행/라운지/매칭 만족도 설문 |
| **재참가 마케팅** | `retention_marketing` | 미매칭자·휴면 참가자 세그먼트 및 재참가 할인 안내 |
| **할인권·패스·정산** | `passes` · `credit_wallet` · `billing_invoicing` · `ledger_simple` | `voucher_id` 실제 차감, 2인 동반 패스, 입금(`IncomeEntry`)·대관료/다과비(`Expense`) 정산 |

### 4.2 타 업종 기능 공통요소화(승격) 계획 4건
1. **0원 안내문 템플릿 복사 엔진 승격**
   - **원천**: 피아노 연주회용 [eventNoticeAndAwardHelpers.ts](../../../src/capabilities/event_contest_hub/domain/eventNoticeAndAwardHelpers.ts)
   - **승격 위치**: `src/shared/notice/noticeTemplateEngine.ts` (또는 `retention_marketing/domain/`)
   - **공통 인터페이스**: 변수 치환(`{{venue}}`, `{{title}}`, `{{date}}`, `{{participant}}`, `{{bankInfo}}`, `{{seatCode}}`, `{{revealAt}}`, `{{coupon}}`) + `useClipboard` 훅 연계
   - **혜택 업종**: 피아노(모집/고민중/순서/축하), 소개팅(서류승인+계좌 / 확정+좌석·오시는 길 / 매칭공개 안내 / 미매칭 재참가 할인), 필라테스·뷰티(예약 리마인드)
2. **수납 3상태 표시 + 회차/월별 정산 마감 패턴 승격**
   - **원천**: `event_contest_hub` Phase 2(`resolveEventFeePaymentState`) + 피아노 `ledger_closings`
   - **승격 위치**: `src/capabilities/billing/` 및 `src/capabilities/ledger_simple/`
   - **적용**: 소개팅 참가비 입금을 `IncomeEntry`(`sourceType: 'dating_event'`, `sourceId: '<eventId>:<applicationId>'`)로 연결해 `원장 확인 / 수동 확인 / 미납` 3상태로 정직하게 표시하고, 대관료·다과비(`Expense`)와 합산해 회차별 실제 P&L 마감 처리
3. **모바일 QR/이름 1터치 현장 체크인 모듈 통합**
   - **원천**: `entry_pass_ticket` (`renderEntryPassSvgTicket`) + 피아노·사우나 체크인 흐름
   - **승격 위치**: `src/capabilities/entry_pass_ticket/ui/` 공통 체크인 컴포넌트
   - **적용**: 소개팅 현장 MC/스태프가 QR 스캔 또는 좌석코드(`M-01`) 1터치로 `checked_in` 처리
4. **포인트/리워드 정책 설정 승격**
   - **원천**: 소매 전용 [pointsSettings.ts](../../../src/industries/retail/points/pointsSettings.ts)
   - **승격 위치**: `src/capabilities/credit_wallet/` 또는 `loyalty_stamp/`
   - **적용**: 소개팅 *미매칭자 재참가 포인트·지인 추천 리워드*에 중복 코드 없이 재사용

---

## 5. ERP UI·서비스 결함 수정 명세 (`src/industries/rotation_dating/`)

1. **[rotationDatingService.ts](../../../src/industries/rotation_dating/services/rotationDatingService.ts)**: `as unknown as { from; rpc: ... any }` 우회를 제거하고 기존 `core.tables.a.types.ts` 및 `core.routines.types.ts` 타입으로 100% 전환.
2. **저장된 배정표 조회**: `listDatingRotations(organizationId, eventId)` 추가 → 새로고침 후에도 확정된 라운드 배정표 유지.
3. **매칭 결과 운영자 탭/뷰**: `list_dating_match_results_admin` 기반 쌍방 매칭 커플·1~3지망 통계·`reveal_at` 카운트다운 표시.
4. **라운드 타이머(`round_ends_at`)**: MC 콘솔에 라운드 소요시간(예: 10분/15분) 설정 + `[라운드 시작]` 시 `round_ends_at` 자동 기록 + 실시간 카운트다운 표시.
5. **서류 심사·노쇼·수정/취소 모달**:
   - 서류 열람(Signed URL) + `승인/반려` + 파기 처리 모달
   - 회차·제휴 라운지 수정/취소/삭제 (`FormModal` + 확인 다이얼로그)
   - 노쇼 마킹(`noshow_count` 증가) 및 블랙리스트 경고 배지
   - `수동 안내문 복사` 버튼 (`useClipboard` + 공통 안내문 엔진)
6. **UI 일관성 및 라우팅 가드**:
   - [RotationDatingHubView.tsx](../../../src/industries/rotation_dating/ui/RotationDatingHubView.tsx)의 raw `<select>` → 공통 `Select`
   - [genericIndustryNav.tsx](../../../src/app/industry/genericIndustryNav.tsx#L185-L187)의 `booking && waitlist_queue` 조건을 명시적 `presetId === 'rotation_dating'` (또는 전용 플래그)으로 정밀화해 타 업종 메뉴 누출 방지
   - `INDUSTRY_CATALOG.md` 성숙도 표기 동기화 (`configured` → `persisted`)

---

## 6. 단계별 개발 로드맵 및 완료 기준

| 단계 | 핵심 작업 | 완료 기준 (Acceptance) |
| :--- | :--- | :--- |
| **Phase A** (기반·보안·결함) | RLS 4분할 상향, `dating_event_live_states` Realtime, `dating-verify-docs` 비공개 버킷, 서비스 타입화(`: any` 제거), `dating_rotations` 재조회, `round_ends_at` 타이머, `Select` 교체, nav 가드 | `get_advisors` 보안/성능 신규 경고 0건, 미인증 `42501` 차단, `bank_info` 비노출 Realtime 수신 검증, `tsc`/`build` 통과 |
| **Phase B** (핵심 운영·승격) | 0원 안내문 엔진 공통 승격, `rotationEngine.ts` 자동 스왑 회피 솔버, 운영자 매칭 결과 뷰, 서류 심사/노쇼/취소/대기열 승격 RPC, `customer_blacklist_guard` · `entry_pass_ticket` · `safety_consent` 연결 | 동일 직장/키워드 테스트 시 자동 회피율 검증, QR 중복 체크인 차단, 서류 Signed URL 열람·파기 동작 확인 |
| **Phase C** (재무·재방문 루프) | `IncomeEntry`/`Expense`/`ledger_closings` 회차별 P&L 마감, `passes`/`credit_wallet` + `retail/points` 승격(`voucher_id` 실제 차감), `nps_survey_collector` 설문 | 수납 3상태(`원장 확인/수동 확인/미납`) 정합성, 할인권 중복 차감 방지, 회차 손익 마감 검증 |
| **Phase D** (공개 웹 링크 — 안 1-B) | **D1**: `/c/:code/dating` 신청·서류 제출(`submit_dating_application`) + QR 코드 공유<br>**D2**: 동일 링크 `?token=<access_token>` 상태 트래커·Realtime 타이머·개인 메모·1~3지망 투표·`reveal_at` 이후 매칭 결과/연락처 공개 | `reveal_at` 이전 연락처 비노출 검증, 동일 회차 중복 신청 차단(`ALREADY_APPLIED`), 별도 PWA 배포 없음, 모바일 44px 터치 타깃 검증 |

---

## 7. 공개 웹 링크(`/c/:code/dating`) Supabase API 계약 (요지)

비로그인 공개 라우트(`/c/:code/dating` 및 `?token=...`)는 테이블 직접 쿼리 대신 아래 **`SECURITY DEFINER` RPC** + **`dating_event_live_states` Realtime**만 사용합니다:
1. `core.get_public_dating_events(p_organization_id uuid)` → 모집 중/진행 중 회차 목록 및 남녀 잔여석
2. `core.submit_dating_application(...)` → 지원서·서류 경로·연락처 제출, `access_token` 반환
3. `core.get_dating_participant_board(p_access_token text)` → 신청 상태 트래커, 확정 시 좌석·장소, 현재 라운드 배정 테이블 및 본인 메모
4. `core.upsert_dating_memo(p_access_token text, p_target_app_id uuid, p_rating int, p_note text)` → 라운드별 개인 메모 저장
5. `core.submit_dating_votes(p_access_token text, p_votes jsonb)` → 1~3지망 투표 및 쌍방 매칭 판정
6. `core.get_dating_match_results(p_access_token text)` → `now() >= reveal_at` 이후 매칭 상대 프로필·연락처(`contact_id`) 조회

---

## 8. 확정 결정 사항 (`2027-01-01`)
1. **증빙 서류 보존 및 파기**: 행사 종료 후 기본 **30일** 보존(테넌트별 조정 가능) + **자동 파기 배치**(Storage 객체 삭제 + `verify_doc_url = NULL` + 파기 이력 기록).
2. **외부 고객 신청·참가 방식 (안 1-B 확정)**: 별도 고객 PWA 리포지토리 없이 모노레포 내 **비로그인 공개 웹 링크(`/c/:code/dating`)**로 신청·서류 접수를 ERP 심사 큐에 즉시 유입하고, 필요 단계(D2)에서 동일 링크(`?token=...`)에 상태 트래커·타이머·투표·`reveal_at` 매칭 공개를 얹는다.
3. **공통 승격 순서**: **Phase B**(0원 안내문 템플릿 엔진 승격) → **Phase C**(`ledger_closings` · `retail/points` 승격).
4. **블랙리스트 임계치**: 기본 노쇼 **2회** 자동 차단 + **테넌트 설정에서 운영자가 수동 변경 가능** (개별 참가자 수동 지정/해제 포함).
