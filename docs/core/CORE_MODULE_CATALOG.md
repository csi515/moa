# Core 모듈 전수 카탈로그 (`CORE_MODULE_CATALOG`)

`src/core/` 하위 **76개 전체 디렉터리**의 책임, 소유 DB 테이블/RPC, 테스트 현황 및 동명 Capability와의 관계 매트릭스입니다.

---

## 1. 기반·인프라·설정·보조 모듈 (53개)

| 디렉터리 | 파일(소스/테스트) | 핵심 책임 | 주요 DB 테이블 / RPC |
| :--- | :---: | :--- | :--- |
| `auth` | 38 / 13 | Supabase Auth, OAuth, 스토어 클레임, 가장(Impersonation), 로그아웃 코디네이터 | `organizations`, `onboarding_tokens` / `admin_get_tenant_for_impersonation`, `consume_customer_qr`, `sync_auth_providers_on_login` 등 |
| `account` | 5 / 0 | 개인 계정 관리 및 탈퇴 UI/서비스 | RPC: `delete_my_account` |
| `accounts` | 3 / 1 | 로그인 부트스트랩 동기화(`runLoginAccountSync`) 및 상태 배지 | 하위 서비스 위임 |
| `organizations` | 38 / 8 | 테넌트 컨텍스트, 부서 격리, 가입 요청, 역할 시딩(`epRoleSeed`), 설정 허브 | `organizations`, `organization_roles`, `organization_members`, `departments` / 15개 RPC |
| `authorization` | 15 / 7 | RBAC 역할 매트릭스, 동적 Grant, Field ACL 마스킹 | `authorization_grants`, `sensitive_field_policies` / `get_customer_masked` |
| `locations` | 16 / 3 | 다지점 관리, 지점 스코프 가드, 본사(HQ) 통합 뷰 | `locations`, `authorization_grants` / `ensure_default_organization_location` |
| `contexts` | 1 / 1 | 테넌트 전환 시 쿼리 캐시 초기화(`switchOrganization`) | 없음 |
| `platformSubscription` | 5 / 1 | SaaS 플랜/기능 플래그 DB 게이트 | RPC: `is_feature_enabled` |
| `application` | 5 / 2 | 부트스트랩 게이트, 커맨드 실행기(멱등+감사+아웃박스), 요청 컨텍스트 | 없음 |
| `audit` | 11 / 2 | 감사 로그, 내보내기 인터셉터, 민감정보 마스킹 | `audit_logs` / `append_audit_log` |
| `idempotency` | 5 / 1 | 커맨드/요청 중복 실행 방지 멱등성 엔진 | 없음 |
| `outbox` | 10 / 1 | Transactional Outbox 이벤트 발행·소비 워커 | `outbox_events` / `claim_outbox_events`, `complete_outbox_event`, `fail_outbox_event` |
| `events` | 7 / 1 | 인메모리 도메인 이벤트 버스 및 표준 이벤트 계약 | 없음 |
| `query` | 3 / 3 | 테넌트 격리 React Query 키 팩토리 및 `crossCacheBridge` | 없음 |
| `storage` | 4 / 2 | Dexie IndexedDB(`moaDexieDb`), 범용 엔티티 저장소, 영속성 정책 | `generic_entity_records` |
| `database` | 3 / 0 | 테스트용 인메모리 DB·RLS 정책 시뮬레이션 샌드박스 | 없음 |
| `logging` | 2 / 1 | 구조화 로거 유틸리티 | 없음 |
| `platform` | 15 / 3 | Capacitor 네이티브 브릿지, 딥링크, 네트워크 상태바, 단축키 | 없음 |
| `push` | 5 / 0 | 앱 푸시 토큰 등록·발송 | `push_device_tokens` |
| `notifications` | 7 / 2 | 웹 푸시 구독, 공지 배너, 알림 드로어 | `customer_notifications`, `web_push_subscriptions` |
| `webhooks` | 1 / 1 | HMAC 서명 검증 및 외부 리드 웹훅 게이트웨이 | 없음 |
| `capabilities` | 4 / 3 | Capability 의존성 그래프 해결, 런타임 준비도 확인 | 없음 |
| `presets` | 5 / 2 | 프리셋 정의·조립기·리졸버 메타엔진 | 없음 |
| `industry` | 31 / 9 | 업종 레지스트리(72종), 플러그인 호스트, 매니페스트, `bookingIndustryAdapter` | 없음 |
| `fields` | 3 / 2 | 테넌트별 동적 커스텀 필드 정의/시딩 | `field_definitions` / `seed_field_definitions_from_preset` |
| `metadata` | 5 / 1 | 메타데이터 듀얼 리드 및 스케줄 확장 필드 | 없음 |
| `flags` | 4 / 1 | 기능 플래그 평가 엔진 및 `FeatureGate` | 없음 |
| `policies` | 4 / 1 | 배정·예약 라이프사이클·세금·반올림 정책 DB 조회/시딩 | `allocation_policies`, `lifecycle_transitions`, `tax_policies`, `rounding_policies` 등 |
| `domain` | 2 / 2 | 선언적 `StateMachine` 및 공통 비즈니스 술어 | 없음 |
| `fsm` | 1 / 1 | 유한 상태 머신(`StateMachineDefinition`, role/guard) | 없음 |
| `terminology` | 6 / 2 | 다업종 용어 사전 및 `useTerminology()` | 없음 |
| `i18n` | 3 / 1 | 테넌트 동적 용어 치환 엔진 | 없음 |
| `labels` | 3 / 0 | 모듈 라벨 컨텍스트 (`terminology` 래핑) | 없음 |
| `terms` | 1 / 0 | 테넌트 용어 훅 (`organizations`+`i18n`+`industry`) | 없음 |
| `activities` | 3 / 2 | 범용 활동 타임라인 엔진·뷰 | `activities` |
| `search` | 4 / 3 | 옴니 서치 모달·엔진 | `customers`, `products`, `workplace_policies` |
| `operations` | 10 / 1 | 범용 체크리스트·운영 태스크·시설 유지보수 엔진 | `checklist_templates`, `checklist_items`, `ops_tasks`, `ops_task_checks`, `maintenance_issues` |
| `sessions` | 8 / 1 | 범용 `customer_sessions` 상태 관리 | `customer_sessions` |
| `address` | 7 / 2 | 다음 우편번호 검색 및 주소 포맷팅 UI | 없음 |
| `brand` | 2 / 0 | 앱 브랜드 상수 | 없음 |
| `legal` | 8 / 0 | 이용약관·개인정보처리방침 UI | 없음 |
| `feedback` | 2 / 1 | 낙관적 상태 헬퍼 및 햅틱/사운드 피드백 | 없음 |
| `utils` | 6 / 5 | 날짜, CSV 내보내기, 폼 에러 어댑터, 전화번호 정규화, 공유 링크 | 없음 |
| `types` | 1 / 0 | 스케줄/예약 공용 타입 (`schedule.ts`) | 없음 |
| `demo` | 1 / 0 | 데모 샌드박스 시드 엔진 | 없음 |
| `diagnostics` | 1 / 1 | 업종별 경영 건전성 진단(KPI 코칭) 엔진 | 없음 |
| `dashboard` | 2 / 0 | 업종 대시보드 공통 셸 UI | 없음 |
| `onboarding` | 1 / 1 | `@deprecated` no-op 호환 스텁 (`null` 반환) | 없음 |
| `help` | 8 / 3 | 상황별 기능 도움말·가이드 패널 | 없음 |
| `notices` | 14 / 1 | 고객/학부모 공지사항 CRUD·발송 | `notifications` |
| `public` | 9 / 2 | 비로그인 공개 사업장 랜딩·상담 신청·공개 예약 | `tenant_operating_hours` / 공개 RPC 3종 |
| `resource_locks` | 1 / 1 | 분산/낙관적 리소스 락 에러 매핑 | 없음 |
| `invariants` | 0 / 3 | 아키텍처·권한·포인트 불변식 테스트 전용 | 없음 |

---

## 2. 동결된 Compatibility Shim (10개, Pure Re-export)

자체 DB 호출이나 비즈니스 로직 없이 `@/capabilities/*`를 그대로 re-export합니다. **신규 코드에서 import 금지, 파일 추가 금지.**

`availability`(4), `calendar`(5), `capacity`(5), `commerce`(13), `finance`(6), `inventory`(6), `loyalty`(8), `product`(3), `sales`(6), `waitlist`(8)

---

## 3. 동명 Capability 중첩 및 도메인 혼재 모듈 (13개)

| Core 모듈 | 파일(소스/테스트) | Core 실체 및 데이터 소유권 | 대응 Capability & 관계 |
| :--- | :---: | :--- | :--- |
| `attendance` | 10 / 0 | 9개는 Shim, `offlineAttendanceQueue.ts`만 Core 잔존 | `capabilities/attendance` (실구현 소유) |
| `booking` | 1 / 1 | `bookingLogic.ts` (취소 마감·패스 우선 소진 순수 함수) | `capabilities/booking` (동일 목적 `bookingLogic` 중복) |
| `schedules` | 38 / 11 | `schedules`, `reservations` + 9개 RPC, 예약 상태머신·보강 소유 | `capabilities/scheduling` (Core 비대화·역참조 → **이관 대상**) |
| `services` | 2 / 0 | `scheduleService.ts`, `useScheduleService.ts` (`schedules` 파사드) | `core/schedules` 종속 (**이관 대상**) |
| `ledger` | 1 / 1 | 순수 복식부기 계산 엔진 (`ledgerEngine.ts`) | `capabilities/ledger_simple` (업장용 간이장부 UI) |
| `resources` | 12 / 3 | `room_reservations` + 8개 RPC 직접 호출 | `capabilities/resources` (12개 파일 **중복** → **이관 대상**) |
| `transport` | 4 / 0 | `ShuttleRideRequestView.tsx`, `pickupHelpers.ts`, `types.ts` 잔존 | `capabilities/transport`, `vehicle_shuttle` (**중복** → **이관 대상**) |
| `parent` | 23 / 1 | `parent_student_links` 등 31개 RPC, 학부모 포털 컨텍스트 | `capabilities/parent` (어댑터만 존재 → **이관 대상**) |
| `customer` | 36 / 5 | `customers`, `customer_join_requests` + 10 RPC, 고객 포털 + 연습실 예약 | `capabilities/roster` (연습실 예약 등 업종 UI 혼재) |
| `customers` | 2 / 0 | `bulk_import_customers` RPC, 초성 검색 | `core/customer`, `capabilities/roster` |
| `students` | 12 / 3 | `billingMode`, 학년/레벨, 학생 일괄등록 | `capabilities/roster` (**이관 대상**) |
| `staff` | 10 / 1 | `onboarding_tokens`, 6개 초대 RPC, `TeacherManagementView`, `teacherPayroll` import | `capabilities/roster`, `billing/finance/teacherPayroll` |
| `lessons` | 3 / 0 | `StorageService` 기반 레슨 기록 CRUD | `capabilities/curriculum_progress` (**이관 대상**) |
