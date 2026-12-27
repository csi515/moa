# 8. Moa-v2 프론트엔드 성능 최적화 규칙 (Performance Optimization Rules)

> **문서 버전:** 1.0.0  
> **상위 헌법:** [AGENTS.md](../../AGENTS.md)  
> **연계 가이드:** [3_COMMERCIAL_UX.md](./3_COMMERCIAL_UX.md) · [4_DESIGN_AND_MOTION.md](./4_DESIGN_AND_MOTION.md)

Moa-v2의 모든 AI 에이전트와 개발자는 신규 기능·화면 구현 및 리팩터링 시 아래 **6대 프론트엔드 성능 표준**을 준수하여, 보급형 태블릿과 대량 데이터(원생·수납·출결 수천 건) 환경에서도 일관된 반응 속도와 적은 번들 크기를 유지한다.

---

## 1. 디바운스 (Debounce)

1. **검색 입력·필터·자동완성 디바운스 의무화**:
   - 목록 검색창에는 반드시 `@/shared/components/ui`의 `<SearchField debounceMs={200} />` 또는 `@/shared/hooks`의 `useDebounce` / `useDebounceCallback`을 사용한다.
   - 로컬 필터링은 `150~250ms`, 원격 Supabase 검색·중복 검사는 `200~300ms`를 표준으로 한다.
2. **입력 반응성 분리**:
   - 사용자의 타이핑 표시(`input.value`)는 즉시 동기 반영하고, 무거운 필터링·정렬·API 호출만 디바운스한다.
3. **콜백 의존성 안정화**:
   - 디바운스 `useEffect` 내부에서 부모 콜백(`onChange`)을 호출할 때는 `useRef`로 최신 콜백을 참조해, 부모 리렌더 시 타이머가 불필요하게 초기화되지 않도록 한다.

---

## 2. 스로틀 (Throttle) 및 고빈도 이벤트 제어

1. **포인터 드래그·스크롤·리사이즈 제어**:
   - `pointermove`, `mousemove`, `touchmove`, `scroll`, `resize` 이벤트 리스너에서 리액트 상태를 직접 갱신할 때는 반드시 `@/shared/hooks/useThrottle` (`useThrottle`, `useThrottleCallback`, `rafThrottle`) 또는 **이전 계산값과 동일할 경우 `setState`를 건너뛰는 가드**를 적용한다.
2. **결제·등록 중복 클릭 방지**:
   - 결제·저장·삭제 등 단발성 액션의 연타 방지는 스로틀이 아니라 `useAsyncLock` / `busyRef` 이중 제출 락([`3_COMMERCIAL_UX.md`](./3_COMMERCIAL_UX.md))으로 처리한다.

---

## 3. 메모이제이션 규율 (`React.memo`, `useMemo`, `useCallback`)

1. **필수 적용 대상**:
   - 리스트·테이블에서 반복 렌더링되는 행/카드 컴포넌트(`TodayLessonStudentRow` 등)에는 `React.memo`를 적용한다.
   - 대량 배열의 `.filter()`, `.sort()`, 집계 맵 생성, `StandardDataTable`의 `columns` 정의는 `useMemo`로 캐싱한다.
   - 여러 상태 카운트(`active`, `leave`, `withdrawn` 등)를 구할 때는 `.filter()`를 여러 번 돌리지 말고 단일 루프 `useMemo` 1회 순회로 계산한다.
2. **무력화 방지 (`memo` 계약)**:
   - `React.memo` 자식 컴포넌트에 **매 렌더 새로 생성되는 객체 리터럴(`{}`)** 이나 **인라인 화살표 함수(`() => ...`)** 를 넘기지 않는다. 빈 폴백 객체는 모듈 상수(`EMPTY_*`)로 분리하고, 핸들러는 `useCallback`으로 고정한다.
3. **과최적화 금지**:
   - 단순 문자열 결합, 불리언 비교, 2~3개 원소의 사칙연산에는 `useMemo`를 남용하지 않는다.

---

## 4. 지연 로딩 (`React.lazy` + `Suspense`)

1. **대형 화면·모달·외부 라이브러리 격리**:
   - 라우트 및 업종 `viewMap` 화면은 `React.lazy` + `<Suspense fallback={<PageListSkeleton />}>`로 분리한다.
   - 초기 화면에 즉시 필요하지 않은 무거운 모달(대량 엑셀 업로드 `StudentBulkImportModal`, 일괄 시간표 배정, 통합 수납 `CombinedPaymentModal`, PDF 영수증 출력기 `pdf-lib`, 온보딩 위저드 `OnboardingWizard`, 리치 에디터 `@tiptap`)은 **조건부 마운트 + `React.lazy`** 로 분리한다.
2. **정적/동적 import 혼용 금지**:
   - 한 곳에서 `lazy()`로 분리한 모달이나 유틸을 다른 진입 화면에서 정적 `import`하면 Rollup 청크 분리가 무력화된다. 동일 모듈의 import 방식을 일관되게 유지하고, `vite build` 기준 메인 청크(`600 kB`) 경고를 악화시키지 않는다.

---

## 5. 대용량 리스트 제어 (페이지네이션 vs 가상 스크롤)

| 구분 | 적용 기준 | Moa 표준 구현 |
| :--- | :--- | :--- |
| **페이지네이션** | 검색·정렬·인쇄·페이지 이동이 중심인 업무 대장 (학생, 수납, 상담, 연습 기록, 장부) | `<PaginationBar />` + 서버 `.range(from, to)` (`useTenantPagedInvoices`, `useTenantPagedConsultations` 등) |
| **가상 스크롤** | 페이지 분할이 부자연스러운 연속 스크롤 피커·실시간 100건 이상 리스트 | `<VirtualList />` (`@/shared/components/virtual/VirtualList`) 또는 `@tanstack/react-virtual` (`useVirtualizer`) |

* **금지**: 수백~수천 건이 누적될 수 있는 테이블·목록을 페이지네이션이나 가상 스크롤 없이 `.map()`으로 DOM에 통째로 렌더링하지 않는다.

---

## 6. 이미지 최적화 (`loading="lazy"`, 크기 고정, 압축)

1. **지연 로딩 및 비동기 디코딩**:
   - 목록·탭·카드 내 `<img>` 태그에는 `loading="lazy"`와 `decoding="async"`를 기본 명시한다. (단, 인쇄용 영수증 모달 등 오픈 즉시 보여야 하는 소형 이미지에는 `loading="eager" decoding="async"` 사용)
2. **CLS(레이아웃 흔들림) 방지**:
   - 모든 `<img>`에 명시적 `width`/`height` HTML 속성 또는 `aspect-video`·고정 크기(`w-20 h-20`) 컨테이너를 부여한다.
3. **업로드 이미지 경량화**:
   - 직인·프로필 등 사용자 업로드 이미지는 클라이언트에서 적정 해상도(예: `200×200`, `200KB` 이하)로 리사이즈·압축 후 저장한다.

---

## 7. AI 에이전트 작업 전 자가 점검 체크리스트

- [ ] `<SearchField>`를 추가할 때 `debounceMs={200}`를 지정했는가?
- [ ] `pointermove`·`scroll`·`resize` 리스너에 스로틀/rAF 또는 값 불변 가드가 있는가?
- [ ] `React.memo` 자식에 인라인 `{}` 또는 인라인 화살표 함수를 넘겨 메모이제이션을 깨뜨리지 않았는가?
- [ ] 엑셀·PDF·차트·위저드를 포함한 모달이 초기 번들에 정적 import되지 않고 `React.lazy`로 분리되었는가?
- [ ] 누적성 리스트에 `PaginationBar`(또는 서버 `.range()`) / `VirtualList` 중 하나가 적용되었는가?
- [ ] 모든 `<img>`에 `loading`, `decoding`, 크기(`width`/`height` 또는 `aspect-*`)가 지정되었는가?
