import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import React, { useState, useRef } from 'react';
import type { Textbook } from '@/capabilities/commerce/textbookTypes';
import { AlertCircle, Save, Check } from 'lucide-react';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { Modal } from '@/shared/components/ui';
import type { CommerceCatalogToast } from './commerceCatalogDeps';

export interface TextbookFormModalProps {
  showToast: CommerceCatalogToast;
  textbook?: Textbook | null;
  onSave: (data: Partial<Textbook> & { title: string }) => Promise<void> | void;
  onClose: () => void;
}

export const TextbookFormModal: React.FC<TextbookFormModalProps> = ({
  showToast,
  textbook,
  onSave,
  onClose
}) => {
  const isEditing = !!textbook;
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(textbook?.title || '');
  const [publisher, setPublisher] = useState(textbook?.publisher || '');
  const [author, setAuthor] = useState(textbook?.author || '');
  const [salePrice, setSalePrice] = useState<number>(textbook?.salePrice || textbook?.price || 15000);
  const [costPrice, setCostPrice] = useState<number>(textbook?.costPrice !== undefined ? textbook.costPrice : 0);
  const [stock, setStock] = useState<number>(textbook?.stock !== undefined ? textbook.stock : 10);
  const [minStock, setMinStock] = useState<number>(textbook?.minStock !== undefined ? textbook.minStock : 5);
  const [isForSale, setIsForSale] = useState<boolean>(textbook?.isForSale !== undefined ? textbook.isForSale : true);
  const [memo, setMemo] = useState(textbook?.memo || '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const validate = () => {
    const err: Record<string, string> = {};
    if (!title.trim()) {
      err.title = '교재명을 입력해주세요.';
      titleInputRef.current?.focus();
      showToast('교재명을 입력해주세요.', 'warning');
      setErrors(err);
      return false;
    }
    if (salePrice < 0) {
      err.salePrice = '판매가격은 0원 이상이어야 합니다.';
    }
    if (costPrice < 0) {
      err.costPrice = '매입가격은 0원 이상이어야 합니다.';
    }
    if (stock < 0) {
      err.stock = '재고 수량은 0개 이상이어야 합니다.';
    }
    if (minStock < 0) {
      err.minStock = '최소 재고 수량은 0개 이상이어야 합니다.';
    }
    setErrors(err);
    return Object.keys(err).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;
    if (!validate()) return;

    const finalPublisher = publisher.trim() || '기타출판';

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await onSave({
        id: textbook?.id,
        title: title.trim(),
        publisher: finalPublisher,
        author: author.trim(),
        isbn: textbook?.isbn || '',
        level: textbook?.level || '',
        price: salePrice,
        salePrice,
        costPrice,
        stock,
        minStock,
        isForSale,
        memo: memo.trim()
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={isEditing ? '교재 정보 수정' : '신규 교재 등록'}
      description={isEditing ? '교재 정보 및 재고 기준을 수정합니다.' : '고객에게 지급할 새 교재와 초기 재고를 등록합니다.'}
      maxWidth="xl"
    >
        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* 교재명 */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              교재명 <span className="text-rose-500">*</span>
            </label>
            <Input
              ref={titleInputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 피아노 기초 1권, 체르니 100번"
              className={`w-full px-3.5 py-2.5 rounded-xl border ${
                errors.title ? 'border-rose-500 bg-rose-50/30' : 'border-slate-200 bg-white'
              } text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500 text-sm`}
            />
            {errors.title && <p className="text-rose-500 text-[11px] mt-1">{errors.title}</p>}
          </div>

          {/* 출판사 & 저자 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">출판사 (선택)</label>
              <Input
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="예: 세광음악출판사"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">저자 (선택)</label>
              <Input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="예: C. 체르니, 음악교육연구회"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* 판매가격 & 매입가격 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                교재비 <span className="text-rose-500">*</span>
              </label>
              <CurrencyInput
                value={salePrice}
                onChange={setSalePrice}
                showQuickButtons
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                입고가 (선택)
              </label>
              <CurrencyInput
                value={costPrice}
                onChange={setCostPrice}
              />
              <p className="text-[10px] text-slate-400 mt-1">
                {costPrice > 0
                  ? `마진: ₩${(salePrice - costPrice).toLocaleString()} (${salePrice > 0 ? Math.round(((salePrice - costPrice) / salePrice) * 100) : 0}%)`
                  : '입고가를 입력하면 권당 마진이 자동 계산됩니다.'}
              </p>
            </div>
          </div>

          {/* 현재 재고 & 최소 재고 & 판매 여부 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                {isEditing ? '현재 재고' : '입고 수량'}
              </label>
              <Input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 font-bold focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                부족 알림 기준
              </label>
              <Input
                type="number"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">이하 도달 시 재고 부족 알림</p>
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">판매 상태</label>
              <div className="flex items-center h-10">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isForSale}
                    onChange={(e) => setIsForSale(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                  <span className="ml-2 text-xs font-medium text-slate-700">
                    {isForSale ? '지급 가능' : '지급 중단'}
                  </span>
                </label>
              </div>
            </div>
          </div>

          {/* 메모 */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">교재 설명 및 메모</label>
            <textarea
              rows={2}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="예: 초등 저학년 추천, 바이엘 후반 필수 진도"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
            >
              취소
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={isSubmitting}
              isLoading={isSubmitting}
              leftIcon={!isSubmitting ? <Save className="w-4 h-4" /> : undefined}
            >
              {isSubmitting
                ? '저장 중…'
                : isEditing
                  ? '변경사항 저장'
                  : '교재 등록 완료'}
            </Button>
          </div>
        </form>
    </Modal>
  );
};
