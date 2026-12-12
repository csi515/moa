# 전용 모듈 및 핵심 업종 스펙 요약 (`specialized_industries`)

`piano`와 `retail` 외에 전용 UI 모듈(`src/industries/`)을 보유하거나 `verified` 등급으로 검증된 6개 업종의 핵심 차이점을 정리합니다.

| 업종 (Preset ID) | 전용 모듈 / 셸 | 성숙도 | 필수 Capability | 업종 특화 차이점 및 미구현 참고 |
| :--- | :--- | :---: | :--- | :--- |
| **`pilates`** | `src/industries/pilates/` (20파일) | `verified` | `booking`, `passes`, `instructor_match` | 기구/개인 레슨 예약, 횟수권 차감, 강사 배정, 락커 (`core/types/schedule.ts` 내 `'reformer'` 레거시 참조 주의) |
| **`daycare`** | `src/industries/daycare/` (38파일) | `persisted` | `attendance`, `billing_invoicing` | 원아 등하원, 보육료, 투약/알림장/법정서류(`care/`), 안전동의(`safety_consent`) |
| **`skin_clinic`** | `src/industries/skin/` (29파일) | `persisted` | `booking`, `passes`, `treatment_chart` | 스킨케어 룸 예약, 회차권, 피부 차트, 화장품 판매 (`careIntervalDays` 권장 재방문 간격) |
| **`sauna_jjimjilbang`** | `src/industries/bath/` (40파일) | `persisted` | `locker`, `passes` | 남녀 락커 배정, 이용권, 선불 크레딧, 전용 `bath.*` 6개 테이블. *(`BathPlaceholderView.tsx` 미구현 메뉴 잔존)* |
| **`gym_fitness`** | `src/industries/gym/` (12파일 래퍼) | `persisted` | `passes`, `attendance`, `locker` | 회원권, 출결, 셔틀. `gym`↔`gym_fitness` 별칭 매핑. 얇은 래퍼로 대부분 Core/Capability 뷰 의존 |
| **`culture_center`** | `GenericIndustryShell` | `verified` | `booking`, `instructor_match`, `seat_room`, `commission_payroll`, `digital_contract` | 강의실-강사-시간표, 강사료 RS 정산, 위탁계약 |
