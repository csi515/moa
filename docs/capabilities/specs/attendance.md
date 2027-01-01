# Capability 스펙: 출결 관리 (`attendance`)

- **Capability ID**: `attendance` (`src/capabilities/attendance/`)
- **성숙도 등급**: `VERIFIED` (37파일, 테스트 9 + 외부 4)
- **제품 범위**: Moa 핵심

---

## 1. 업무 목적
사업장 방문·수업 출결 체크인(키오스크 PIN 옵션 — `piano` 기본 비활성), 출결 원장 기록, 회차권(Pass) 연동 차감 및 오프라인 출결 큐 동기화를 담당합니다.

## 2. 데이터 모델 및 보안
- **소유 테이블**: `core.attendance_sessions` / `core.attendances` 등 (테넌트 `organization_id` 격리 + RLS)
- **원자적 RPC**: `update_attendance_status_with_pass_atomic` (출석 상태 변경 + 회차권 잔여 횟수 원자적 차감/복원)
- **오프라인 복원**: `src/capabilities/attendance/offline/` 및 `src/core/attendance/offlineAttendanceQueue.ts` (IndexedDB `moa-offline-attendance` 큐)

## 3. 주의사항
- `work_attendance_payroll`(`UI_ONLY` 목업)과 혼동하지 않습니다.
- `src/core/attendance/`에는 기존 동결 Shim이 제거되고 3개 파일(`attendanceFeatureFlag.ts`, `features.ts`, `offlineAttendanceQueue.ts`)만 잔존합니다.
