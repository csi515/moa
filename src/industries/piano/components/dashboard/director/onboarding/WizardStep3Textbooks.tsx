import React from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { Button, Input } from '@/shared/components/ui';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { formatCurrency } from '@/utils/formatters';
import type { Textbook } from '@/capabilities/commerce/textbookTypes';

interface WizardStep3TextbooksProps {
  textbooks: Textbook[];
  tbTitle: string;
  setTbTitle: (v: string) => void;
  tbPrice: number;
  setTbPrice: (v: number) => void;
  tbStock: number;
  setTbStock: (v: number) => void;
  isSavingTextbook: boolean;
  onAddTextbook: () => Promise<void>;
}

export const WizardStep3Textbooks: React.FC<WizardStep3TextbooksProps> = ({
  textbooks,
  tbTitle,
  setTbTitle,
  tbPrice,
  setTbPrice,
  tbStock,
  setTbStock,
  isSavingTextbook,
  onAddTextbook,
}) => {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">
          3단계: 학원에서 사용하는 교재를 먼저 등록해 보세요
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          여기서 등록한 교재만 원생 등록 및 수납 시 선택할 수 있습니다. (나중에 교재 관리에서도 추가할 수 있습니다.)
        </p>
      </div>

      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="sm:col-span-1">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              교재명 *
            </label>
            <Input
              type="text"
              inputSize="sm"
              placeholder="예: 바이엘 상권"
              value={tbTitle}
              onChange={(e) => setTbTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              판매가
            </label>
            <CurrencyInput
              inputSize="sm"
              value={tbPrice}
              onChange={(val) => setTbPrice(val)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              초기 재고 (권)
            </label>
            <Input
              type="number"
              inputSize="sm"
              min={0}
              value={tbStock}
              onChange={(e) => setTbStock(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isSavingTextbook || !tbTitle.trim()}
            onClick={() => void onAddTextbook()}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            {isSavingTextbook ? '등록 중...' : '교재 추가'}
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
          <span className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-500" />
            등록된 교재 ({textbooks.length}종)
          </span>
        </div>
        {textbooks.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl">
            아직 등록된 교재가 없습니다. 위에서 교재를 추가하거나 건너뛰고 진행할 수 있습니다.
          </p>
        ) : (
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {textbooks.map((tb) => (
              <div key={tb.id} className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="font-semibold text-slate-800">{tb.title}</span>
                <span className="text-slate-500 tabular-nums">
                  {formatCurrency(tb.salePrice ?? tb.price ?? 0)} · 재고 {tb.stock ?? 0}권
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
