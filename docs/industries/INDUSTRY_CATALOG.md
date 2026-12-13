# 업종 및 프리셋 전수 카탈로그 (`INDUSTRY_CATALOG`)

이 문서는 `src/app/presets/presetRegistry.ts` (`INDUSTRY_PRESETS`)를 단일 진실 공급원(SSOT)으로 하여 **실제 등록된 49개 Moa 프리셋**의 노출 상태, UI 셸, 성숙도 및 제품 범위를 정리합니다. (기업형 6종 제거 완료, `rotation_dating` 추가)

---

## 1. 레지스트리 3원화 및 노출 괴리 실측

1. **런타임 통합 레지스트리 (`INDUSTRY_PRESETS`, `src/app/presets/presetRegistry.ts`)**: **총 49개**
   - TS 카테고리 파일 **48개** + JSON 데이터 **1개**(`craft_workshop_data`, `hiddenInMoa: true`)
   - `PRESET_ALIASES`: **17개**
2. **사용자 온보딩 노출 경로 괴리**:
   - `QuickSetupPage` (`listMoaVisiblePresets()`): **48개** 노출
   - `CreateOrganizationWizard` (`PUBLIC_SELECTABLE_INDUSTRY_IDS`): **8개**만 노출 (`piano`, `pilates`, `gym`, `skin_clinic`, `sauna_jjimjilbang`, `daycare`, `first_birthday_party`, `retail`)
3. **레거시 미등록 카탈로그 (`src/core/presets/definitions.ts`)**:
   - `PRESET_DEFINITIONS` 32개 중 **27개**는 `INDUSTRY_PRESETS`에 미등록되어 런타임 UI가 동작하지 않습니다.
4. **삭제 완료된 프리셋**: `personal_plant_ops` (코드 및 테스트에서 완전 제거됨).

---

## 2. UI 구현 형태 및 성숙도 분포 (49개 기준)

| 구분 | 수량 | 해당 프리셋 |
| :--- | :---: | :--- |
| **전용 UI 모듈 (`src/industries/`)** | **8** | `piano`(`verified`), `retail`(`verified`), `sauna_jjimjilbang`(`bath/`, `persisted`), `daycare`(`persisted`), `skin_clinic`(`skin/`, `persisted`), `pilates`(`verified`), `gym_fitness`(`gym/`, `persisted`), `rotation_dating`(`configured`) |
| **`retail` 전용 모듈 공유** | **3** | `apparel_store`(`isolated`), `convenience_store`(`isolated`), `pet_supplies`(`basic_ui`) |
| **순수 `GenericIndustryShell` (Moa 소상공인)** | **37** | `culture_center`(`verified`) + 교육 8, 피트니스 6, 뷰티 5, 공간/숙박 8, 케어 2, 리테일/서비스 8 (`basic_ui`) |
| **숨김 JSON 검증용** | **1** | `craft_workshop_data` (`hiddenInMoa: true`, `configured`) |

*(참고: 기업형 6종 `general_enterprise`, `manufacturing_light`, `procurement_distribution`, `iso_ims_enterprise`, `iso_human_capital`, `rnd_lab_management`은 `EP_Apps` 분리 방침에 따라 Moa 코드·DB에서 제거 완료)*

---

## 3. 업종별 스펙 바로가기

- **산업군 공통 규칙**: [`groups/INDUSTRY_GROUPS_OVERVIEW.md`](groups/INDUSTRY_GROUPS_OVERVIEW.md)
- **전용/핵심 업종 스펙**:
  - [`specs/piano.md`](specs/piano.md) — 피아노 학원 (`verified`)
  - [`specs/retail.md`](specs/retail.md) — 소매/매장 + 고객·포인트 모듈 (`verified`)
  - [`specs/rotation_dating.md`](specs/rotation_dating.md) — 오프라인 로테이션 소개팅 (`rotation_dating`)
  - [`specs/pilates.md`](specs/pilates.md) — 필라테스 스튜디오 (`verified`)
  - [`specs/daycare.md`](specs/daycare.md) — 어린이집·유치원 (`persisted`)
  - [`specs/skin_clinic.md`](specs/skin_clinic.md) — 피부관리실·에스테틱 (`persisted`)
  - [`specs/sauna_jjimjilbang.md`](specs/sauna_jjimjilbang.md) — 사우나·찜질방 (`persisted`)
  - [`specs/gym_fitness.md`](specs/gym_fitness.md) — 헬스장·피트니스 센터 (`persisted`)
  - [`specs/culture_center.md`](specs/culture_center.md) — 문화센터·평생교육원 (`verified`)
- **전체 매트릭스 (자동 생성)**: [`docs/PRESET_CAPABILITY_MATRIX.md`](../PRESET_CAPABILITY_MATRIX.md)
