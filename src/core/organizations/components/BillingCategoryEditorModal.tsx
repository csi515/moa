import type { FC } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button, FormModal } from '@/shared/components/ui';
import type { FinanceCategoryOption } from '../settingsTypes';

interface CategoryEditorPanelProps {
  title: string;
  description: string;
  placeholder: string;
  categories: FinanceCategoryOption[];
  draftLabel: string;
  onDraftLabelChange: (val: string) => void;
  onAdd: () => void;
  onUpdate: (value: string, label: string) => void;
  onRemove: (value: string) => void;
  onReset: () => void;
}

const CategoryEditorPanel: FC<CategoryEditorPanelProps> = ({
  title,
  description,
  placeholder,
  categories,
  draftLabel,
  onDraftLabelChange,
  onAdd,
  onUpdate,
  onRemove,
  onReset,
}) => (
  <div className="space-y-3 rounded-xl bg-slate-50/70 p-4">
    <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
      <div>
        <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <span>{title}</span>
          <span className="text-xs font-normal text-slate-400">({categories.length}개)</span>
        </h4>
        <p className="text-[11px] text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <RotateCcw className="w-3 h-3" />
        <span>기본값 복원</span>
      </button>
    </div>

    <div className="flex items-center gap-2">
      <input
        type="text"
        placeholder={placeholder}
        value={draftLabel}
        onChange={(e) => onDraftLabelChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onAdd();
          }
        }}
        className="flex-1 h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
      />
      <Button
        type="button"
        variant="primary"
        size="sm"
        leftIcon={<Plus className="w-3.5 h-3.5" />}
        onClick={onAdd}
      >
        추가
      </Button>
    </div>

    <div className="border border-slate-200 rounded-lg bg-white overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto">
      {categories.map((cat) => (
        <div
          key={cat.value}
          className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50/70 transition-colors"
        >
          <input
            type="text"
            value={cat.label}
            onChange={(e) => onUpdate(cat.value, e.target.value)}
            className="flex-1 h-8 px-2 text-xs bg-transparent border-0 font-medium text-slate-800 focus:bg-white focus:ring-1 focus:ring-slate-900 rounded"
          />
          <button
            type="button"
            onClick={() => onRemove(cat.value)}
            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
            title="카테고리 삭제"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  </div>
);

interface BillingCategoryEditorModalProps {
  isOpen: boolean;
  dirty: boolean;
  isSubmitting: boolean;
  incomeCategories: FinanceCategoryOption[];
  expenseCategories: FinanceCategoryOption[];
  newIncomeLabel: string;
  newExpenseLabel: string;
  onNewIncomeLabelChange: (val: string) => void;
  onNewExpenseLabelChange: (val: string) => void;
  onAddIncome: () => void;
  onUpdateIncome: (value: string, label: string) => void;
  onRemoveIncome: (value: string) => void;
  onResetIncome: () => void;
  onAddExpense: () => void;
  onUpdateExpense: (value: string, label: string) => void;
  onRemoveExpense: (value: string) => void;
  onResetExpense: () => void;
  onClose: () => void;
  onSubmit: () => void;
}

export const BillingCategoryEditorModal: FC<BillingCategoryEditorModalProps> = ({
  isOpen,
  dirty,
  isSubmitting,
  incomeCategories,
  expenseCategories,
  newIncomeLabel,
  newExpenseLabel,
  onNewIncomeLabelChange,
  onNewExpenseLabelChange,
  onAddIncome,
  onUpdateIncome,
  onRemoveIncome,
  onResetIncome,
  onAddExpense,
  onUpdateExpense,
  onRemoveExpense,
  onResetExpense,
  onClose,
  onSubmit,
}) => (
  <FormModal
    isOpen={isOpen}
    onClose={onClose}
    title="학원 장부 카테고리 관리 (수입 · 지출)"
    maxWidth="4xl"
    dirty={dirty}
    isSubmitting={isSubmitting}
    submitLabel="저장"
    onSubmit={onSubmit}
  >
    <div className="p-4 sm:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CategoryEditorPanel
          title="수입 카테고리"
          description="학원 장부 수입 등록 시 사용할 분류"
          placeholder="새 수입 카테고리명 입력"
          categories={incomeCategories}
          draftLabel={newIncomeLabel}
          onDraftLabelChange={onNewIncomeLabelChange}
          onAdd={onAddIncome}
          onUpdate={onUpdateIncome}
          onRemove={onRemoveIncome}
          onReset={onResetIncome}
        />
        <CategoryEditorPanel
          title="지출 카테고리"
          description="운영비·임대료·강사료 등 지출 등록 시 분류"
          placeholder="새 지출 카테고리명 입력"
          categories={expenseCategories}
          draftLabel={newExpenseLabel}
          onDraftLabelChange={onNewExpenseLabelChange}
          onAdd={onAddExpense}
          onUpdate={onUpdateExpense}
          onRemove={onRemoveExpense}
          onReset={onResetExpense}
        />
      </div>
    </div>
  </FormModal>
);
