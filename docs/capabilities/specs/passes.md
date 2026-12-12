# Capability 스펙: 수강권·이용권 (`passes`)

- **Capability ID**: `passes` (`src/capabilities/passes/`)
- **성숙도 등급**: `VERIFIED`
- **제품 범위**: Moa 핵심

---

## 1. 업무 목적
횟수권·기간권·수강권의 발급, 잔여 횟수 차감/복원, 만료 관리, 일시정지/연장을 업종 중립적으로 처리합니다. (`useTerminology()`로 피아노 "수강권", 필라테스 "횟수권", 사우나 "이용권" 등으로 치환)

## 2. 데이터 모델 및 보안
- **소유 테이블**: `core.passes` (`deleted_at` Soft Delete + 부분 유니크 인덱스 + `passes_hide_deleted` RESTRICTIVE RLS 정책 적용)
- **연계 RPC**: `update_attendance_status_with_pass_atomic` (출결과 원자적 차감 연동)
