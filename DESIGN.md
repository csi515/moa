# Moa-v2 Design System (`DESIGN.md`)

> 본 문서는 [`src/index.css`](src/index.css), [`src/shared/styles/density.ts`](src/shared/styles/density.ts), [`src/shared/components/ui/Button.tsx`](src/shared/components/ui/Button.tsx), [`docs/rules/4_DESIGN_AND_MOTION.md`](docs/rules/4_DESIGN_AND_MOTION.md)에서 추출한 **실제 프로덕션 디자인 토큰 및 UI 규격 SSOT**입니다. (Stitch `design-md` 규격 호환)

---

## 1. Visual Identity & Atmosphere

- **제품 성격**: 다업종 소상공인·학원·스튜디오·매장 운영을 위한 SaaS ERP + 학부모/고객 포털
- **시각 톤**: High-Trust Slate Neutral + Crisp Indigo/Emerald Accents (종이 장부 대신 신뢰감 있고 눈이 편한 고밀도 업무 UI)
- **접근성 원칙**: 모든 터치 조작 요소 최소 `44px`(`UI_SIZES.md`), 금액·인원·잔여 횟수는 `tabular-nums` 고정폭 숫자 필수, `prefers-reduced-motion` 존중

---

## 2. Color Palette & Semantic Tokens

### CSS Root Tokens (`src/index.css`)
- **Background**: `hsl(0 0% 100%)` (카드/서피스) · Page Canvas `bg-slate-50` (`#f8fafc`)
- **Foreground**: `hsl(222.2 84% 4.9%)` (`slate-950` / `slate-900` 본문)
- **Primary**: `hsl(238.7 83.5% 66.7%)` (Indigo Accent) · Primary Button `bg-slate-900` (`#0f172a`)
- **Secondary / Muted**: `hsl(210 40% 96.1%)` (`slate-100`), Muted Text `hsl(215.4 16.3% 46.9%)` (`slate-500`)
- **Border / Input**: `hsl(214.3 31.8% 91.4%)` (`slate-200`)
- **Destructive**: `hsl(0 84.2% 60.2%)` (`rose-600`)

### Functional Semantics (`docs/rules/4_DESIGN_AND_MOTION.md`)
| Semantic Role | Tailwind Token | 용도 |
| :--- | :--- | :--- |
| **Primary / Brand** | `slate-900` / `indigo-600` | 주요 CTA, 활성 탭, 포커스 링 |
| **Success** | `emerald-600` / `emerald-50` | 등원, 수납 완료, 승인, 정상 상태 |
| **Warning** | `amber-500` / `amber-50` | 만료 임박, 임시 이동, 주의/확인 |
| **Danger** | `rose-600` / `rose-50` | 결석, 미납 경고, 삭제, 오류 |
| **Neutral** | `slate-50..900` | 레이아웃 배경, 카드 테두리, 보조 텍스트 |

---

## 3. Typography & Hierarchy

- **Page Title**: `text-lg sm:text-xl font-bold text-slate-900 tracking-tight` (`DENSITY.pageTitle`)
- **Section Heading**: `text-sm font-bold text-slate-800` / `text-base font-bold text-slate-900`
- **Body / Control Text**: `text-sm` (`UI_SIZES.md`), 보조 설명 `text-xs text-slate-500`
- **Micro Badge / Hint**: `text-[11px]` (중요 정보는 최소 `text-xs` 유지)
- **Numeric Figures**: 금액·통계·잔여 횟수는 반드시 `tabular-nums` 또는 `font-mono` 적용

---

## 4. Layout, Spacing & Viewport Tiers

### 3-Tier Responsive Breakpoints (`VIEWPORT_BREAKPOINTS`)
- **Phone (`< 768px`)**: 단일 컬럼, 하단 고정 내비게이션(`bottom-nav`), `safe-area-inset-bottom` 준수
- **Tablet (`768px – 1023px`)**: 폰과 동일한 크롬 유지 + 2열 그리드 확장
- **Desktop (`>= 1024px`, `lg+`)**: 영구 좌측 사이드바, `MasterDetailLayout` 스플릿 뷰, `max-w-5xl`~`max-w-6xl` 컨테이너

### Density & Radius Tokens (`DENSITY` / `UI_RADIUS`)
- **Page Padding**: `p-3 sm:p-4 lg:p-5`
- **Page Stack**: `space-y-4 pb-4`
- **Card Padding & Radius**: `p-4 sm:p-5`, `rounded-2xl`, `border border-slate-200`
- **Control Radius**: `rounded-lg` / `rounded-xl`

---

## 5. Core Component Specs & Motion

### Interactive Controls (`UI_SIZES` / `Button.tsx`)
- **Standard Touch (`md` / `default`)**: `min-h-[44px] h-11 px-4 py-2.5 text-sm font-semibold`
- **Compact (`sm`)**: `min-h-[36px] h-9 px-3 py-1.5 text-xs font-medium` (보조 필터/툴바 전용)
- **Counter / Primary Mobile (`lg` / `touch`)**: `min-h-[48px] h-12 px-5 py-3 font-bold`
- **Variants**: `primary` (`bg-slate-900`), `secondary` (`bg-slate-100`), `outline` (`bg-white border-slate-200`), `ghost`, `destructive`/`danger` (`bg-rose-600`), `success` (`bg-emerald-600`)

### 4-Tier Motion Contract
- **Tier 1 (0–100ms)**: 버튼 탭 `active:scale-[0.98]`, 토글/탭 전환
- **Tier 2 (150–250ms)**: 모달/드로어/바텀시트 (`--ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1)`)
- **Tier 3 (200–300ms)**: 폼 유효성 오류 `animate-shake`
- **Tier 4 (400–1000ms)**: 온보딩/결제/완강 등 마일스톤에만 `canvas-confetti` 절제 사용
