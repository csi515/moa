import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Factory,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { getIndustryPreset } from '@/app/presets/presetRegistry';

type PresetItem = NonNullable<ReturnType<typeof getIndustryPreset>>;
import { OrganizationOnboardingCard } from '@/pages/organization/OrganizationOnboardingCard';
import {
  CATEGORY_TABS,
  CUSTOM_MODE_CATEGORIES,
  formatCapabilityLabel,
} from './quickSetupConstants';

export interface QuickSetupPresetCatalogProps {
  allPresetsCount: number;
  filteredPresets: PresetItem[];
  selectedIndustry: string;
  activePreset: PresetItem | undefined | null;
  isCatalogOpen: boolean;
  setIsCatalogOpen: (open: boolean) => void;
  searchKeyword: string;
  setSearchKeyword: (keyword: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  setupDepartments: string[];
  setSetupDepartments: (departments: string[]) => void;
  customCapabilities: string[];
  setCustomCapabilities: React.Dispatch<React.SetStateAction<string[]>>;
  onSelectIndustry: (industryId: string) => void;
}

export const QuickSetupPresetCatalog: React.FC<QuickSetupPresetCatalogProps> = ({
  allPresetsCount,
  filteredPresets,
  selectedIndustry,
  activePreset,
  isCatalogOpen,
  setIsCatalogOpen,
  searchKeyword,
  setSearchKeyword,
  selectedCategory,
  setSelectedCategory,
  setupDepartments,
  setSetupDepartments,
  customCapabilities,
  setCustomCapabilities,
  onSelectIndustry,
}) => (
  <>
    {/* 전체 업종 토글 & 브라우저 */}
    <div className="mt-4 pt-4 border-t border-slate-100">
      <button
        type="button"
        onClick={() => setIsCatalogOpen(!isCatalogOpen)}
        className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 transition text-sm font-semibold text-slate-700"
      >
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-800" />
          <span>전체 업종 프리셋 카탈로그 ({allPresetsCount}개 업종)</span>
        </div>
        {isCatalogOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {isCatalogOpen && (
        <div className="mt-3 p-4 bg-slate-50/70 rounded-2xl border border-slate-200 space-y-3.5 animate-fade-in">
          {/* 검색창 */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="업종명 또는 키워드로 검색 (예: 태권도, 네일, 골프, 스터디카페, 세차장...)"
              className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* 카테고리 필터 탭 */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`text-xs px-3 py-1 rounded-full font-medium transition inline-flex items-center gap-1.5 ${
                    selectedCategory === tab.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {TabIcon && <TabIcon className="w-3.5 h-3.5" />}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 업종 카드 그리드 */}
          <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredPresets.map((preset) => {
              const isSelected = selectedIndustry === preset.id;
              const isManufacturing = preset.category === 'manufacturing';
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectIndustry(preset.id)}
                  className={`p-3 text-left rounded-xl border transition flex flex-col justify-between ${
                    isSelected
                      ? 'border-slate-900 bg-slate-50 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1 mb-1">
                    <span className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                      {isManufacturing && <Factory className="w-3.5 h-3.5 text-slate-800 shrink-0" />}
                      {preset.name}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-sm shrink-0 font-medium ${
                        isManufacturing
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {isManufacturing ? '제조·가공' : preset.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-1 mb-2">
                    {preset.description}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {preset.capabilities.slice(0, 3).map((cap) => (
                      <span
                        key={cap}
                        className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600"
                      >
                        {formatCapabilityLabel(cap)}
                      </span>
                    ))}
                    {preset.capabilities.length > 3 && (
                      <span className="text-[9px] text-slate-400">
                        +{preset.capabilities.length - 3}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>

    <OrganizationOnboardingCard
      presetId={selectedIndustry}
      category={activePreset?.category}
      departments={setupDepartments}
      onChange={setSetupDepartments}
    />

    {/* 선택된 업종 및 활성화 Capability 요약 배너 */}
    <div className="mt-4 p-4 rounded-2xl bg-slate-50/60 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200">
            현재 선택: {activePreset?.name || (selectedIndustry === 'custom' ? '직접 설정' : selectedIndustry)}
          </span>
          {activePreset?.readinessLevel && (
            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
              {activePreset.readinessLevel === 'verified'
                ? '운영 검증'
                : activePreset.readinessLevel === 'basic_ui'
                  ? '기본 UI 지원'
                  : activePreset.readinessLevel}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-600">
          {activePreset?.description || '사용자 정의 커스텀 설정으로 진행합니다.'}
        </p>
      </div>
      {activePreset?.capabilities && activePreset.capabilities.length > 0 && (
        <div className="flex flex-wrap gap-1.5 sm:max-w-md">
          {activePreset.capabilities.map((cap) => (
            <span
              key={cap}
              className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-white text-slate-700 border border-slate-200 shadow-2xs"
            >
              <Tag className="w-2.5 h-2.5 text-slate-700" />
              {formatCapabilityLabel(cap)}
            </span>
          ))}
        </div>
      )}
    </div>

    {/* [자유 커스텀 모드] 카테고리별 매장 운영 도구 직접 선택 체크박스 리스트 */}
    {selectedIndustry === 'custom' && (
      <div className="mt-4 p-6 rounded-2xl bg-white border-2 border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-slate-800" />
              <h3 className="text-base font-bold text-slate-900">운영 도구 직접 선택</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              매장 운영에 필요한 기능을 카테고리별로 선택하세요.
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-50 text-slate-700 border border-slate-200 shrink-0">
            {customCapabilities.length}개 도구 선택됨
          </span>
        </div>

        <div className="space-y-5">
          {CUSTOM_MODE_CATEGORIES.map((cat) => (
            <div key={cat.categoryName} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-900"></span>
                  <span>{cat.categoryName}</span>
                </h4>
                <span className="text-[11px] text-slate-400">{cat.description}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {cat.tools.map((tool) => {
                  const checked = customCapabilities.includes(tool.id);
                  return (
                    <label
                      key={tool.id}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        checked
                          ? 'border-slate-900 bg-slate-50/40 shadow-xs'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCustomCapabilities((prev) => [...prev, tool.id]);
                          } else {
                            setCustomCapabilities((prev) =>
                              prev.filter((id) => id !== tool.id)
                            );
                          }
                        }}
                        className="mt-0.5 rounded border-slate-300 text-slate-800 focus:ring-slate-900"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 flex items-center justify-between">
                          <span>{tool.label}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                          {tool.desc}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </>
);
