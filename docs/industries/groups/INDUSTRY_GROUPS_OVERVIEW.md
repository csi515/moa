# 산업군 공통 규칙 (`INDUSTRY_GROUPS_OVERVIEW`)

Moa-v2의 소상공인 47개 프리셋(기업형 6종 및 숨김 1종 제외)은 아래 5개 산업군 패턴으로 분류됩니다.

| 산업군 | 대표 프리셋 | 공통 핵심 Capability | 공통 용어 치환 (`useTerminology`) |
| :--- | :--- | :--- | :--- |
| **1. 교육·학원** (9종) | `piano`, `general_academy`, `language_academy`, `art_academy`, `taekwondo_academy`, `dance_academy`, `coding_academy`, `exam_tutoring`, `culture_center` | `attendance`, `passes`, `billing`, `roster`, `trial_funnel`, `makeup_lesson_pass` | 고객 → 원생/수강생, 직원 → 강사 |
| **2. 피트니스·운동** (8종) | `pilates`, `yoga_studio`, `gym_fitness`, `pt_fitness`, `indoor_golf`, `swim_school`, `climbing_activity`, `boxing_mma` | `booking`, `passes`, `attendance`, `locker`, `instructor_match` | 고객 → 회원, 이용권 → 수강권/횟수권 |
| **3. 뷰티·스파·케어** (9종) | `hair_salon`, `barber_shop`, `nail_salon`, `skin_clinic`, `massage_spa`, `tattoo_studio`, `pet_grooming`, `pet_hotel`, `daycare` | `booking`, `passes`, `treatment_chart` / `daily_care_report`, `safety_consent` | 고객 → 고객/원아/반려동물 |
| **4. 공간·숙박·스튜디오** (8종) | `photo_studio`, `study_cafe`, `shared_office`, `space_rental`, `locker_storage`, `guesthouse`, `small_hotel`, `first_birthday_party` | `booking`, `seat_room`, `space_turnaround`, `locker`, `entry_pass_ticket` | 자원 → 룸/좌석/공간 |
| **5. 리테일·매장·서비스** (13종) | `retail`, `apparel_store`, `convenience_store`, `pet_supplies`, `cafe`, `restaurant`, `auto_repair`, `cleaning_service`, `equipment_rental`, `craft_repair`, `self_carwash`, `sauna_jjimjilbang`, `baby_food_coop` | `commerce`, `credit_wallet`, `loyalty_stamp`, `pickup_orders`, `ledger_simple` | 고객 → 고객, 상품 → 상품/메뉴 |

> **중요**: `basic_ui` 등급의 43개 Generic 업종은 위 공통 Capability 조합 + `GenericIndustryShell`로 동작하며, 업종별 특화 기능이 필요할 때도 신규 Capability 생성 전 `setupSchema`와 정책 설정을 우선 검토합니다 (`AGENTS.md` §3).
