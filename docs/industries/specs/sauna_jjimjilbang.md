# 업종 스펙: 사우나·찜질방 (`sauna_jjimjilbang`)

- **Preset ID**: `sauna_jjimjilbang` (`src/app/presets/categories/spacePresets.ts`)
- **UI 형태**: 전용 모듈 (`src/industries/bath/`)
- **성숙도 (`readinessLevel`)**: `persisted`
- **노출 경로**: `QuickSetupPage` + `CreateOrganizationWizard` 모두 노출

---

## 1. 사업 모델 및 사용자 역할
- **사업 모델**: 남녀 락커(신발장/옷장) 배정, 일일 입장권/정기권, 선불 예치금 크레딧(`credit_wallet`), 시설 위생·안전 점검 및 분실물 관리
- **용어 (`terms`)**: 고객 → `고객`, 직원 → `카운터/스태프`, 공간 → `사물함`, 상품 → `입장권/정기권`, 요금 → `입장료`

## 2. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: `locker`, `passes`
- **기본 활성 (`capabilities`)**: `locker`, `passes`, `maintenance_checklist`, `credit_wallet`, `lost_found`
- **선택 (`optionalCapabilities`)**: `maintenance_checklist`, `credit_wallet`, `lost_found`

## 3. 전용 서비스, DB 스키마 및 미구현 영역
- **전용 서비스 (`src/industries/bath/services/`)**:
  - `visitService.ts` + `visitTransition.ts`: 입장·체류·퇴장 상태 머신 전이 처리.
  - `roomService.ts`, `offeredServiceService.ts`, `bookingService.ts`: 세신/부가 서비스·룸 예약 및 검증/매퍼 계층.
- **전용 DB 스키마 (`bath.*`, 6개 테이블)**:
  - `bath.visits`, `bath.rooms`, `bath.services`, `bath.service_resources`, `bath.service_staff`, `bath.bookings`
- **단위 테스트**: `visitTransition.test.ts`, `bookingDomain.test.ts`, `roomDomain.test.ts`, `offeredServiceDomain.test.ts`, `plugin.test.ts`
- **미구현 영역**: `src/industries/bath/components/BathPlaceholderView.tsx` 플레이스홀더 뷰가 일부 메뉴에 잔존합니다.
