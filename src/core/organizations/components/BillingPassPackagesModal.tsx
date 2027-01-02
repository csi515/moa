import type { FC } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, FormModal } from '@/shared/components/ui';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import type { SessionPassPackage } from '../settingsTypes';

interface BillingPassPackagesModalProps {
  isOpen: boolean;
  dirty: boolean;
  isSubmitting: boolean;
  packages: SessionPassPackage[];
  onAdd: () => void;
  onUpdate: (id: string, patch: Partial<SessionPassPackage>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

export const BillingPassPackagesModal: FC<BillingPassPackagesModalProps> = ({
  isOpen,
  dirty,
  isSubmitting,
  packages,
  onAdd,
  onUpdate,
  onDelete,
  onClose,
  onSubmit,
}) => (
  <FormModal
    isOpen={isOpen}
    onClose={onClose}
    title="회차권(이용권) 상품 및 가격 관리"
    maxWidth="2xl"
    dirty={dirty}
    isSubmitting={isSubmitting}
    submitLabel="저장"
    onSubmit={onSubmit}
  >
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          이용권 발급 시 선택할 수 있는 표준 패키지입니다.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          leftIcon={<Plus className="w-3.5 h-3.5" />}
          onClick={onAdd}
        >
          상품 추가
        </Button>
      </div>

      <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
        <div className="hidden sm:flex items-center gap-3 px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
          <div className="flex-1">상품명</div>
          <div className="w-28 shrink-0">이용 횟수</div>
          <div className="w-44 shrink-0">판매 금액</div>
          <div className="w-10 shrink-0 text-center">삭제</div>
        </div>

        <div className="divide-y divide-slate-100">
          {packages.map((pkg, idx) => (
            <div
              key={pkg.id || idx}
              className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 hover:bg-slate-50/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <span className="sm:hidden block text-xs font-semibold text-slate-500 mb-1">
                  상품명
                </span>
                <input
                  type="text"
                  placeholder="예: 1:1 레슨 4회권"
                  value={pkg.name}
                  onChange={(e) => onUpdate(pkg.id, { name: e.target.value })}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 font-medium"
                />
              </div>
              <div className="w-full sm:w-28 shrink-0">
                <span className="sm:hidden block text-xs font-semibold text-slate-500 mb-1">
                  이용 횟수
                </span>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    value={pkg.sessions}
                    onChange={(e) =>
                      onUpdate(pkg.id, {
                        sessions: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg pr-7 focus:outline-none focus:border-slate-900 font-bold"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                    회
                  </span>
                </div>
              </div>
              <div className="w-full sm:w-44 shrink-0">
                <span className="sm:hidden block text-xs font-semibold text-slate-500 mb-1">
                  판매 금액
                </span>
                <CurrencyInput
                  value={pkg.price}
                  onChange={(val) => onUpdate(pkg.id, { price: val })}
                  className="text-xs"
                />
              </div>
              <div className="sm:w-10 shrink-0 flex sm:justify-center justify-end">
                <button
                  type="button"
                  onClick={() => onDelete(pkg.id)}
                  title="상품 삭제"
                  className="p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  </FormModal>
);
