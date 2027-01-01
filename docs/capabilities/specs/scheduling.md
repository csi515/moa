# Capability 스펙: 스케줄링 · 가용성 · 캘린더 (`scheduling`)

- **Capability ID**: `scheduling` (`src/capabilities/scheduling/manifest.ts`)
- **성숙도 등급**: `VERIFIED` (`docs/capabilities/CAPABILITY_CATALOG.md`)
- **적용 대상**: 전 업종 공통 (시간표, 예약 가능 시간, 수용량, 사업장/개인 캘린더)

---

## 1. 책임과 경계 (Core–Capability–Preset)
- **단일 책임**: 반복 수업 시간표, 가용 시간(Availability) 규칙·예외 슬롯 생성, 공간/강사 수용량(Capacity) 계산, 구글 캘린더 스타일 통합 캘린더 UX를 업종 중립적으로 제공합니다.
- **UI/엔진 분리**:
  - 공통 렌더링 엔진은 `src/shared/components/calendar/` (`UnifiedScheduleCalendar`)에 위치합니다.
  - 도메인 로직·캘린더 뷰·가용성/수용량 서비스는 `src/capabilities/scheduling/`에 위치합니다.

---

## 2. 하위 모듈 구성 (`src/capabilities/scheduling/`)

| 하위 폴더 | 핵심 파일 | 책임 |
| :--- | :--- | :--- |
| **`calendar/`** | `WorkplaceCalendarView.tsx`, `calendarMembersService.ts`, `StaffFilterContent.tsx`, `publicHolidayService.ts`, `usePublicHolidays.ts` | 사업장·개인 일정 CRUD, 직원별 URL 필터(`?staff=`), 공휴일 Edge Function(`get-public-holidays`) 연동, 생일 표시 |
| **`availability/`** | `availabilityService.ts`, `AvailabilitySettingsView.tsx`, `materializeAvailabilitySlots.ts`, `windows.ts` | 요일별 운영 규칙(`availability_rules`) 및 날짜별 예외(`availability_overrides`) 관리, 예약 가능 슬롯(`schedules`) 실체화 |
| **`capacity/`** | `bookingCapacity.ts`, `capacityMath.ts`, `resourceOccupancy.ts` | 정원 계산, 잔여석 산출, 공간/강사 점유율 검증 |
| **`domain/`** | `calendarRecurringEngine.ts`, `calendarConstraintEngine.ts`, `timelineGridEngine.ts`, `timetablePlacementEngine.ts` | 반복 규칙(RRULE) 전개·공휴일 이월, 충돌 제약 검증, 절대 좌표 타임라인 계산, 시간표 배치 |
| **`components/`** | `ClassManagementView.tsx`, `ClassScheduleHubView.tsx`, `WeeklyTimetableView.tsx`, `TimetableDayTimeline.tsx` | 반·강좌 관리 및 주간/일간 시간표 뷰 |

---

## 3. 구글 캘린더 UX 규격 (`UnifiedScheduleCalendar` + `WorkplaceCalendarView`)

1. **6종 뷰 모드**: `month`(월간), `week`(주간), `3day`(3일 — 모바일 가로 스크롤 방지 기본값), `day`(일간), `agenda`(일정 목록), `timeline`(자원별 타임라인)
2. **반응형 3티어 레이아웃**:
   - 데스크탑 (`>=1024px`): 접이식 좌측 사이드바(`+ 일정 등록`, 미니 월간 달력, 직원 필터, 이달 일정/공휴일 요약) + 메인 그리드
   - 태블릿 (`768~1023px`) / 모바일 (`<768px`): 상단 접이식 미니 달력, 7일 퀵 스트립(`CalendarWeekStrip`), 월간+하단 일정 분할
3. **구글 캘린더 상호작용**:
   - **시간 지정 + 종일 일정**: `core.events.metadata`에 `isAllDay`, `startTime`, `endTime` 저장(기존 일정은 `isAllDay: true` 하위호환)
   - **드래그 이동 & 리사이즈**: 관리 권한(`canManageEvent`)이 있는 일정은 주간·일간 그리드에서 드래그(`onEventMove`) 및 하단 핸들 리사이즈(`onEventResize`)로 즉시 DB 갱신
   - **슬롯 클릭 & 범위 드래그 생성**: 빈 시간 클릭(`onSlotClick`) 또는 마우스 드래그 범위 선택(`onRangeSelect`) 시 날짜·시작/종료 시간이 생성 모달에 자동 프리필
   - **인라인 편집 & 검색**: 상세 팝오버 내 `[수정]` 모달 지원 및 상단 실시간 검색(`제목·내용`)
   - **키보드 단축키** (`input`/`textarea`/`select` 포커스 시 비활성): `T`(오늘), `D`/`1`(일간), `W`/`2`(주간), `M`/`3`(월간), `A`/`4`(일정 목록), `J`/`←`(이전), `K`/`→`(다음), `C`(새 일정), `Esc`(팝오버 닫기)

---

## 4. DB 테이블 및 권한/보안 규칙

| 테이블 (`core.*`) | 용도 | 테넌트 격리 및 보안 |
| :--- | :--- | :--- |
| `schedules` | 수업·예약 슬롯 및 정원(`max_capacity`) | `organization_id` RLS + `materializeAvailabilitySlots` 조직 필터 |
| `availability_rules` | 요일별 가용 시간 규칙 | `organization_id` RLS |
| `availability_overrides` | 특정 일자 휴무/단축 예외 | `organization_id` RLS (`upsertOverride`·`deactivateOverride` 조직 필터) |
| `events` | 사업장 공용 및 개인 캘린더 일정 (`visibility`: `public` \| `private`) | `organization_id` RLS + 비공개(`private`) 일정은 `owner_user_id` 본인만 조회·수정 |
| `schedule_temporary_moves` | 당일/특정일 임시 수업 이동 및 맞교환 (`UNIQUE(org, student, target_date)`) | `organization_id` RLS (`core.is_org_staff_actor`) + 원자적 RPC `upsert_schedule_temporary_move`, `swap_schedule_temporary_moves` (`20261231120000_schedule_temporary_moves.sql`) |

---

## 5. 검증 및 단위 테스트
- `npm run test:calendar-layout` ([timeGridLayout.test.ts](../../../src/shared/components/calendar/utils/timeGridLayout.test.ts))
- `npx tsx src/capabilities/scheduling/domain/calendarConstraintEngine.test.ts`
- `npx tsx src/capabilities/scheduling/domain/calendarRecurringEngine.test.ts`
- `npx tsx src/capabilities/scheduling/domain/timelineGridEngine.test.ts`
- `npx tsx src/capabilities/scheduling/availability/availabilityCapability.test.ts`
- `npx tsx src/capabilities/scheduling/capacity/capacityCapability.test.ts`
- `npx tsx src/capabilities/scheduling/infrastructure/temporaryMovesService.test.ts`
