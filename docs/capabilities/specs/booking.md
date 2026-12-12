# Capability 스펙: 예약 (`booking`) & 스케줄링 (`scheduling`)

- **Capability ID**: `booking` (`src/capabilities/booking/`, 37파일), `scheduling` (`src/capabilities/scheduling/`, 37파일)
- **성숙도 등급**: `VERIFIED`
- **제품 범위**: Moa 핵심

---

## 1. 업무 목적
- **`booking`**: 예약 요청·확정·취소·리스케줄, 충돌 감지, 턴어라운드 브릿지, 대기열(`waitlist_entries`) 연계.
- **`scheduling`**: 가용 시간 규칙(`availability_rules`), 예외 휴무(`availability_overrides`), 캘린더, 수용량 관리.

## 2. 데이터 모델 및 경계 주의사항
- **참조 테이블**: `core.schedules`, `core.reservations`, `core.availability_rules`, `core.availability_overrides`, `core.waitlist_entries`
- **Core 경계 주의 (`docs/PRODUCT_SCOPE.md` 결정 2)**: 현재 `src/core/schedules/`가 `schedules`, `reservations` 및 9개 RPC(`book_schedule_slot`, `schedule_makeup`, `request_reservation` 등)를 직접 소유하고 있으며 `core/booking/bookingLogic.ts`와 `capabilities/booking/domain/bookingLogic.ts`가 중복되어 있습니다. 신규 예약/스케줄 기능은 반드시 `capabilities/booking`·`scheduling`에 작성합니다.
