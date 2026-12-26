import { type FC } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import type { NavTab } from '@/shared/navigation/navigationTypes';
import { SettingsNavTile } from '@/shared/components/ui';
import { DESKTOP_CONTAINERS, RESPONSIVE_GRIDS } from '@/shared/styles/density';
import {
  DoorOpen,
  Music,
  ClipboardList,
  Users,
  Clock,
  BookOpen,
  GraduationCap,
  FolderOpen,
  Sparkles,
  Trophy,
  Medal,
  BarChart3,
  BellRing,
  Bus,
  Network,
  Package,
  Ticket,
  LucideIcon,
  Layers,
} from 'lucide-react';

interface ToolTileItem {
  tab: NavTab;
  label: string;
  description: string;
  icon: LucideIcon;
}

const LESSON_MANAGEMENT_TOOLS: ToolTileItem[] = [
  {
    tab: 'practice-rooms',
    label: '연습실·공간 예약',
    description: '개인 연습실·공간 예약 현황 및 공실 확인',
    icon: DoorOpen,
  },
  {
    tab: 'practice',
    label: '연습 기록',
    description: '원생별 자율 연습 일지 및 주간 누적 시간',
    icon: Music,
  },
  {
    tab: 'assignments',
    label: '주간 과제',
    description: '이번 주 연습할 곡 배정 및 레슨 피드백',
    icon: ClipboardList,
  },
  {
    tab: 'classes',
    label: '반 관리',
    description: '레슨 정원 및 요일·시간대별 그룹 반 편성',
    icon: Users,
  },
  {
    tab: 'bookings',
    label: '상담 가능시간',
    description: '학부모 및 신규 원생 방문 상담 슬롯 설정',
    icon: Clock,
  },
];

const TEXTBOOK_CURRICULUM_TOOLS: ToolTileItem[] = [
  {
    tab: 'textbooks',
    label: '교재 관리',
    description: '사용 중인 교재·악보 등록 및 판매가 관리',
    icon: BookOpen,
  },
  {
    tab: 'curriculum',
    label: '커리큘럼·진도',
    description: '단계별 표준 진도표 및 학습 이수 관리',
    icon: GraduationCap,
  },
  {
    tab: 'resources',
    label: '악보·연습 자료실',
    description: '악보, 연습 음원, 동영상 학습 자료 보관함',
    icon: FolderOpen,
  },
];

const ACHIEVEMENT_MOTIVATION_TOOLS: ToolTileItem[] = [
  {
    tab: 'song-stamps',
    label: '완곡 스탬프',
    description: '완성한 곡마다 스탬프와 칭찬 뱃지 지급',
    icon: Sparkles,
  },
  {
    tab: 'recitals',
    label: '연주회·콩쿠르',
    description: '정기 연주회 일정 및 콩쿠르 참가 등록',
    icon: Trophy,
  },
  {
    tab: 'achievements',
    label: '시험·등급',
    description: '급수 시험 결과 및 레벨업 인증 관리',
    icon: Medal,
  },
  {
    tab: 'reports',
    label: '학습 리포트',
    description: '월간 학습 태도와 연주 성장 분석표',
    icon: BarChart3,
  },
];

const EXTRA_KNOWN_TOOLS: Record<string, Omit<ToolTileItem, 'tab'>> = {
  passes: {
    label: '회차권 관리',
    description: '회차권 상품 발급, 잔여 회차 및 차감 이력 관리',
    icon: Ticket,
  },
  retention: {
    label: '리텐션·만료 알림',
    description: '수강 만료 예정 원생 자동 알림 및 재등록 관리',
    icon: BellRing,
  },
  shuttle: {
    label: '통학·셔틀',
    description: '차량 운행 노선 및 승하차 시간표 안내',
    icon: Bus,
  },
  'family-tree': {
    label: '추천·패밀리',
    description: '형제·자매 원생 및 지인 추천 네트워크',
    icon: Network,
  },
  supplies: {
    label: '소모품 재고',
    description: '학원 운영 소모품 및 부교재 재고 관리',
    icon: Package,
  },
};

function ToolSection({
  title,
  description,
  icon: SectionIcon,
  tools,
  onNavigate,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  tools: ToolTileItem[];
  onNavigate: (tab: NavTab) => void;
}) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
        <div className="w-8 h-8 rounded-xl bg-slate-50 text-slate-800 flex items-center justify-center">
          <SectionIcon className="w-4 h-4" aria-hidden />
        </div>
        <div>
          <h4 className="text-sm font-bold text-slate-900">{title}</h4>
          <p className="text-[11px] text-slate-500">{description}</p>
        </div>
      </div>

      <nav className={RESPONSIVE_GRIDS.settingsTools} aria-label={title}>
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <SettingsNavTile
              key={tool.tab}
              title={tool.label}
              hint={tool.description}
              icon={<Icon className="w-5 h-5" aria-hidden />}
              onClick={() => onNavigate(tool.tab)}
            />
          );
        })}
      </nav>
    </section>
  );
}

export const LessonToolsSettingsView: FC<{
  extras?: { tab: NavTab; label: string }[];
}> = ({ extras = [] }) => {
  const { setActiveTab } = useApp();
  const { canAccess } = usePermissions();

  const extrasTabSet = extras.length > 0 ? new Set<string>([...extras.map((e) => e.tab), 'bookings']) : null;
  const filterVisible = (list: ToolTileItem[]) =>
    list.filter((t) => canAccess(t.tab) && (!extrasTabSet || extrasTabSet.has(t.tab)));
  const lessonTools = filterVisible(LESSON_MANAGEMENT_TOOLS);
  const curriculumTools = filterVisible(TEXTBOOK_CURRICULUM_TOOLS);
  const achievementTools = filterVisible(ACHIEVEMENT_MOTIVATION_TOOLS);

  const coreTabSet = new Set<string>([
    ...LESSON_MANAGEMENT_TOOLS.map((t) => t.tab),
    ...TEXTBOOK_CURRICULUM_TOOLS.map((t) => t.tab),
    ...ACHIEVEMENT_MOTIVATION_TOOLS.map((t) => t.tab),
  ]);

  const additionalExtras = extras.filter((item) => !coreTabSet.has(item.tab) && canAccess(item.tab));

  const extraTools: ToolTileItem[] = additionalExtras.map((item) => {
    const known = EXTRA_KNOWN_TOOLS[item.tab];
    return {
      tab: item.tab,
      label: known?.label || item.label,
      description: known?.description || '추가 운영 편의 기능',
      icon: known?.icon || Layers,
    };
  });

  const compactCoreTools: ToolTileItem[] = [
    ...(lessonTools.length === 1 ? lessonTools : []),
    ...(curriculumTools.length === 1 ? curriculumTools : []),
    ...(achievementTools.length === 1 ? achievementTools : []),
  ];
  const mergeSingleExtra = extraTools.length === 1 && compactCoreTools.length > 0;
  const mergedSecondaryTools = mergeSingleExtra
    ? [...compactCoreTools, ...extraTools]
    : compactCoreTools;
  const standaloneExtraTools = mergeSingleExtra ? [] : extraTools;

  return (
    <div className={`${DESKTOP_CONTAINERS.content} space-y-6`}>
      <div>
        <h3 className="text-sm font-bold text-slate-800">수업 및 레슨 운영 도구</h3>
        <p className="text-xs text-slate-500 mt-1">
          레슨 일정, 교재, 연습실, 성취 스탬프 등 수업 운영에 필요한 핵심 도구를 모아두었습니다.
          원하는 카드를 클릭하면 해당 화면으로 즉시 이동합니다.
        </p>
      </div>

      {lessonTools.length >= 2 && (
        <ToolSection
          title="레슨 & 공간 관리"
          description="연습실 공실 관리, 자율 연습 일지, 주간 과제 및 반 일정"
          icon={Music}
          tools={lessonTools}
          onNavigate={setActiveTab}
        />
      )}

      {curriculumTools.length >= 2 && (
        <ToolSection
          title="교재 & 진도 과정"
          description="교재 카탈로그, 단계별 커리큘럼 및 교육 자료실"
          icon={BookOpen}
          tools={curriculumTools}
          onNavigate={setActiveTab}
        />
      )}

      {achievementTools.length >= 2 && (
        <ToolSection
          title="성취 & 동기부여"
          description="곡 완성 스탬프 보상, 연주회·콩쿠르 참가 및 월간 리포트"
          icon={Trophy}
          tools={achievementTools}
          onNavigate={setActiveTab}
        />
      )}

      {mergedSecondaryTools.length > 0 && (
        <ToolSection
          title={mergeSingleExtra ? '자료 · 행사 · 부가 도구' : '자료 · 행사 · 성취 도구'}
          description="자료실, 연주회·콩쿠르 및 핵심 운영 도구 바로가기"
          icon={BookOpen}
          tools={mergedSecondaryTools}
          onNavigate={setActiveTab}
        />
      )}

      {standaloneExtraTools.length > 0 ? (
        <ToolSection
          title="부가 운영 도구"
          description="사업장에서 활성화된 추가 확장 기능 바로가기"
          icon={Layers}
          tools={standaloneExtraTools}
          onNavigate={setActiveTab}
        />
      ) : null}
    </div>
  );
};
