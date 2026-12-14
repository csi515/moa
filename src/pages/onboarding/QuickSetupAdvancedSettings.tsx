import React from 'react';
import type { UseFormRegister } from 'react-hook-form';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Plus,
  Settings2,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  OPERATION_TOOL_SETS,
  type OperationToolSetId,
} from '@/core/presets/operationBundles';
import type {
  IndustryQuestionField,
  PresetOperatingHoursConfig,
  PresetRoleConfig,
  PresetRoomConfig,
} from '@/app/presets/presetQuestionEngine';
import { formatCapabilityLabel } from './quickSetupConstants';

export interface QuickSetupAdvancedSettingsProps {
  selectedIndustry: string;
  selectedToolSetIds: OperationToolSetId[];
  onToggleToolSetOption: (setId: OperationToolSetId) => void;
  roles: PresetRoleConfig[];
  addingRole: boolean;
  setAddingRole: (val: boolean) => void;
  newRoleName: string;
  setNewRoleName: (val: string) => void;
  onAddRole: () => void;
  onMoveRole: (index: number, direction: 'up' | 'down') => void;
  onRemoveRole: (index: number) => void;
  needsSpace: boolean;
  spaceTerm: string;
  rooms: PresetRoomConfig[];
  addingRoom: boolean;
  setAddingRoom: (val: boolean) => void;
  newRoomName: string;
  setNewRoomName: (val: string) => void;
  newRoomCapacity: number;
  setNewRoomCapacity: (val: number) => void;
  onAddRoom: () => void;
  onRemoveRoom: (index: number) => void;
  needsLocker: boolean;
  lockerCount: number;
  setLockerCount: (val: number) => void;
  operatingHours: PresetOperatingHoursConfig;
  setOperatingHours: React.Dispatch<React.SetStateAction<PresetOperatingHoursConfig>>;
  dynamicQuestions: IndustryQuestionField[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: UseFormRegister<any>;
}

export const QuickSetupAdvancedSettings: React.FC<QuickSetupAdvancedSettingsProps> = ({
  selectedIndustry,
  selectedToolSetIds,
  onToggleToolSetOption,
  roles,
  addingRole,
  setAddingRole,
  newRoleName,
  setNewRoleName,
  onAddRole,
  onMoveRole,
  onRemoveRole,
  needsSpace,
  spaceTerm,
  rooms,
  addingRoom,
  setAddingRoom,
  newRoomName,
  setNewRoomName,
  newRoomCapacity,
  setNewRoomCapacity,
  onAddRoom,
  onRemoveRoom,
  needsLocker,
  lockerCount,
  setLockerCount,
  operatingHours,
  setOperatingHours,
  dynamicQuestions,
  register,
}) => (
  <div className="space-y-6 pt-4 border-t border-slate-100 animate-in fade-in duration-200">
    {/* [우리 매장 맞춤 세트] */}
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-800" />
            <h3 className="text-sm font-bold text-slate-900">[추천 운영 기능] 세트 선택</h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            필요한 도구 세트를 자유롭게 추가·해제하세요.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200">
          {selectedToolSetIds.length}개 세트 선택됨
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {OPERATION_TOOL_SETS.map((set) => {
          const isSelected = selectedToolSetIds.includes(set.id);
          const isRecommended =
            set.recommendedFor.includes('*') || set.recommendedFor.includes(selectedIndustry);

          return (
            <button
              key={set.id}
              type="button"
              onClick={() => onToggleToolSetOption(set.id)}
              className={`p-3.5 text-left rounded-2xl border-2 transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-slate-900 bg-slate-50/30 shadow-2xs'
                  : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <span className="font-bold text-xs sm:text-sm text-slate-900">
                    {set.displayName}
                  </span>
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition shrink-0 ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-300'
                    }`}
                  >
                    {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
                  {set.description}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isRecommended && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      추천
                    </span>
                  )}
                  {set.badge && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                      {set.badge}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {set.capabilities.slice(0, 3).map((capId) => (
                    <span
                      key={capId}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-white text-slate-600 border border-slate-200/80"
                    >
                      {formatCapabilityLabel(capId)}
                    </span>
                  ))}
                  {set.capabilities.length > 3 && (
                    <span className="text-[10px] text-slate-400">
                      +{set.capabilities.length - 3}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>

    {/* A. 직급 구성 칩 */}
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
          <Shield className="w-3.5 h-3.5 text-slate-800" />
          <span>직급 및 계급도 ({roles.length}개)</span>
        </label>
        {!addingRole && (
          <button
            type="button"
            onClick={() => setAddingRole(true)}
            className="text-xs font-semibold text-slate-800 hover:text-slate-700 flex items-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>직급 추가</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {roles.map((r, idx) => (
          <div
            key={`${r.name}-${idx}`}
            className="h-9 pl-2.5 pr-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold flex items-center space-x-1.5 border border-slate-200/60"
          >
            <span className="text-[10px] font-bold text-slate-800 bg-white px-1.5 py-0.5 rounded shadow-2xs">
              #{idx + 1}
            </span>
            <span>{r.name}</span>
            {idx === 0 && (
              <span className="text-[9px] font-medium bg-slate-50 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                최종결재
              </span>
            )}
            {idx === roles.length - 1 && roles.length > 1 && (
              <span className="text-[9px] font-medium bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded">
                일반실무
              </span>
            )}
            <span className="text-[10px] text-slate-400">({r.rank_order})</span>
            <div className="flex items-center space-x-0.5 ml-1">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => onMoveRole(idx, 'up')}
                className="w-4 h-4 rounded hover:bg-slate-200 disabled:opacity-30 disabled:hover:bg-transparent text-slate-500 flex items-center justify-center transition"
                title="순서 올리기"
              >
                <ChevronUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={idx === roles.length - 1}
                onClick={() => onMoveRole(idx, 'down')}
                className="w-4 h-4 rounded hover:bg-slate-200 disabled:opacity-30 disabled:hover:bg-transparent text-slate-500 flex items-center justify-center transition"
                title="순서 내리기"
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onRemoveRole(idx)}
              className="w-5 h-5 rounded-md hover:bg-slate-200/80 text-slate-400 hover:text-slate-600 flex items-center justify-center transition ml-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        {addingRole && (
          <div className="flex items-center space-x-1.5">
            <input
              type="text"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="신규 직급명"
              className="h-9 px-3 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none"
              autoFocus
            />
            <button
              type="button"
              onClick={onAddRole}
              className="h-9 px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
            >
              추가
            </button>
            <button
              type="button"
              onClick={() => setAddingRole(false)}
              className="h-9 px-2 text-slate-400 hover:text-slate-600"
            >
              취소
            </button>
          </div>
        )}
      </div>
    </div>

    {/* B. 공간 (${spaceTerm}) 구성 */}
    {needsSpace && (
      <div className="pt-2">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-1.5">
            <Layers className="w-3.5 h-3.5 text-slate-800" />
            <span>
              {spaceTerm} 목록 ({rooms.length}개)
            </span>
          </label>
          {!addingRoom && (
            <button
              type="button"
              onClick={() => setAddingRoom(true)}
              className="text-xs font-semibold text-slate-800 hover:text-slate-700 flex items-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{spaceTerm} 추가</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          {rooms.map((rm, idx) => (
            <div
              key={`${rm.name}-${idx}`}
              className="h-9 pl-3 pr-2 rounded-xl bg-slate-50 text-slate-900 text-xs font-semibold flex items-center space-x-1.5 border border-slate-200/60"
            >
              <span>{rm.name}</span>
              {rm.capacity && <span className="text-[10px] text-slate-700">({rm.capacity}인)</span>}
              <button
                type="button"
                onClick={() => onRemoveRoom(idx)}
                className="w-5 h-5 rounded-md hover:bg-slate-100 text-slate-500 hover:text-slate-700 flex items-center justify-center transition"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}

          {addingRoom && (
            <div className="flex items-center space-x-1.5">
              <input
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={`${spaceTerm}명`}
                className="h-9 px-3 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none"
                autoFocus
              />
              <input
                type="number"
                min="1"
                value={newRoomCapacity}
                onChange={(e) => setNewRoomCapacity(Number(e.target.value) || 1)}
                className="h-9 w-16 px-2 rounded-xl border border-slate-300 text-xs text-center"
                title="수용 정원"
              />
              <button
                type="button"
                onClick={onAddRoom}
                className="h-9 px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
              >
                추가
              </button>
              <button
                type="button"
                onClick={() => setAddingRoom(false)}
                className="h-9 px-2 text-slate-400 hover:text-slate-600"
              >
                취소
              </button>
            </div>
          )}
        </div>
      </div>
    )}

    {/* C. 락커/사물함 수량 구성 */}
    {needsLocker && (
      <div className="pt-2">
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          {selectedIndustry === 'sauna' ? '남탕/여탕 락커 수량 (개)' : '사물함/락커 수량 (개)'}
        </label>
        <div className="flex items-center space-x-3">
          <input
            type="number"
            min="1"
            max="500"
            value={lockerCount}
            onChange={(e) => setLockerCount(Number(e.target.value) || 1)}
            className="h-12 w-32 px-4 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <p className="text-xs text-slate-500">
            {selectedIndustry === 'sauna'
              ? `남탕 1~${lockerCount}번, 여탕 1~${lockerCount}번 사물함이 자동 벌크 생성됩니다.`
              : `1번부터 ${lockerCount}번까지 락커가 자동 생성됩니다.`}
          </p>
        </div>
      </div>
    )}

    {/* D. 운영 및 상담 시간 */}
    <div className="pt-2">
      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
        <Clock className="w-3.5 h-3.5 text-slate-800" />
        <span>운영 / 상담 시간대</span>
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <span className="text-[11px] text-slate-400 block mb-1">시작 시각</span>
          <input
            type="time"
            value={operatingHours.start_time}
            onChange={(e) =>
              setOperatingHours((prev) => ({ ...prev, start_time: e.target.value }))
            }
            className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <span className="text-[11px] text-slate-400 block mb-1">종료 시각</span>
          <input
            type="time"
            value={operatingHours.end_time}
            onChange={(e) =>
              setOperatingHours((prev) => ({ ...prev, end_time: e.target.value }))
            }
            className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <span className="text-[11px] text-slate-400 block mb-1">시간 간격 (슬롯)</span>
          <select
            value={operatingHours.slot_minutes}
            onChange={(e) =>
              setOperatingHours((prev) => ({
                ...prev,
                slot_minutes: Number(e.target.value) || 30,
              }))
            }
            className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value={30}>30분 단위</option>
            <option value={50}>50분 단위</option>
            <option value={60}>60분 (1시간) 단위</option>
            <option value={90}>90분 단위</option>
          </select>
        </div>
      </div>
    </div>

    {/* E. Capability 동적 질문 필드 (선언형 조립) */}
    {dynamicQuestions.length > 0 && (
      <div className="pt-4 border-t border-slate-100 space-y-4">
        <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
          <Settings2 className="w-3.5 h-3.5 text-slate-800" />
          <span>세부 Capability 정책 (선택 조정)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {dynamicQuestions.map((q) => (
            <div key={q.id} className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">{q.label}</label>
              {q.type === 'select' && q.options ? (
                <select
                  {...register(q.id)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  {q.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : q.type === 'boolean' ? (
                <div className="flex items-center space-x-2 pt-2">
                  <input
                    type="checkbox"
                    id={q.id}
                    {...register(q.id)}
                    className="w-4 h-4 rounded text-slate-800 focus:ring-slate-900 border-slate-300"
                  />
                  <label htmlFor={q.id} className="text-xs text-slate-600 cursor-pointer">
                    {q.description || '활성화'}
                  </label>
                </div>
              ) : q.type === 'number' ? (
                <input
                  type="number"
                  {...register(q.id, { valueAsNumber: true })}
                  placeholder={q.placeholder}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              ) : (
                <input
                  type="text"
                  {...register(q.id)}
                  placeholder={q.placeholder}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              )}
              {q.description && q.type !== 'boolean' && (
                <p className="text-[11px] text-slate-400">{q.description}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);
