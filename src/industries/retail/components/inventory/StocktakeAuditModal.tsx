import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Plus,
  Minus,
  Save,
  Search,
} from 'lucide-react';
import { Modal } from '@/shared/components';
import { AlertBanner, Button, SummaryMetricCard } from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { useBarcodeScanner, playScannerSound } from '@/capabilities/inventory';
import { inventoryService } from '../../services/inventoryService';
import type { InventoryStockRow } from '../../types/inventory';

interface Props {
  isOpen: boolean;
  organizationId: string;
  stockRows: InventoryStockRow[];
  stockLocationId?: string | null;
  onClose: () => void;
  onCompleted: (adjustedCount: number) => void;
  onError: (message: string) => void;
}

interface StocktakeItem {
  key: string;
  productId: string;
  variantId: string | null;
  productName: string;
  variantName: string | null;
  productCode: string | null;
  systemQty: number;
  countedQty: number;
  isCounted: boolean;
}

interface StocktakeApplyReport {
  succeeded: number;
  failed: Array<{ key: string; name: string; error: string }>;
}

export const StocktakeAuditModal: React.FC<Props> = ({
  isOpen,
  organizationId,
  stockRows,
  stockLocationId,
  onClose,
  onCompleted,
  onError,
}) => {
  const [items, setItems] = useState<StocktakeItem[]>([]);
  const [search, setSearch] = useState('');
  const [lastScannedKey, setLastScannedKey] = useState<string | null>(null);
  const [lastScannedName, setLastScannedName] = useState<string | null>(null);
  const { withLock, isLocked: saving } = useAsyncLock();
  const [onlyDiffFilter, setOnlyDiffFilter] = useState(false);
  const [appliedKeys, setAppliedKeys] = useState<Set<string>>(() => new Set());
  const [applyReport, setApplyReport] = useState<StocktakeApplyReport | null>(null);

  // 모달 오픈 시 초기화: stockRows를 기반으로 실사 목록 생성
  useEffect(() => {
    if (!isOpen) return;
    const initial: StocktakeItem[] = stockRows.map((r) => {
      const key = `${r.productId}:${r.variantId ?? ''}`;
      return {
        key,
        productId: r.productId,
        variantId: r.variantId,
        productName: r.productName,
        variantName: r.variantName,
        productCode: r.productCode,
        systemQty: r.quantity,
        countedQty: 0,
        isCounted: false,
      };
    });
    setItems(initial);
    setSearch('');
    setLastScannedKey(null);
    setLastScannedName(null);
    setOnlyDiffFilter(false);
    setAppliedKeys(new Set());
    setApplyReport(null);
  }, [isOpen, stockRows]);

  // 바코드 스캔 처리 (HID 키웨지)
  const handleBarcodeScanned = useCallback(
    (code: string) => {
      if (!isOpen || saving) return;
      const clean = code.trim().toLowerCase();
      if (!clean) return;

      setItems((prev) => {
        const idx = prev.findIndex(
          (item) => item.productCode && item.productCode.trim().toLowerCase() === clean
        );
        if (idx === -1) {
          onError('일치하는 상품이 재고 목록에 없습니다.');
          return prev;
        }

        playScannerSound();
        const target = prev[idx];
        const nextCount = (target.isCounted ? target.countedQty : 0) + 1;
        setLastScannedKey(target.key);
        setLastScannedName(`${target.productName} (실사: ${nextCount}개)`);

        const next = [...prev];
        next[idx] = {
          ...target,
          countedQty: nextCount,
          isCounted: true,
        };
        return next;
      });
    },
    [isOpen, saving, onError]
  );

  // useBarcodeScanner 훅 연결
  useBarcodeScanner({
    onScan: handleBarcodeScanned,
    enabled: isOpen && !saving,

  });

  // 수량 직접 증감
  const handleUpdateQty = (key: string, delta: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const base = item.isCounted ? item.countedQty : item.systemQty;
        const next = Math.max(0, base + delta);
        return {
          ...item,
          countedQty: next,
          isCounted: true,
        };
      })
    );
  };

  const handleSetExactQty = (key: string, val: string) => {
    const digits = val.replace(/[^\d]/g, '');
    const num = digits === '' ? 0 : Math.max(0, parseInt(digits, 10));
    setItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        return {
          ...item,
          countedQty: num,
          isCounted: true,
        };
      })
    );
  };

  // 모든 미실사 품목을 전산 수량과 일치시키는 편의 기능
  const handleMatchAllToSystem = () => {
    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        countedQty: item.isCounted ? item.countedQty : item.systemQty,
        isCounted: true,
      }))
    );
  };

  // 통계 계산
  const stats = useMemo(() => {
    let countedCount = 0;
    let diffCount = 0;
    let totalLoss = 0;
    let totalSurplus = 0;

    for (const item of items) {
      if (item.isCounted) {
        countedCount += 1;
        const diff = item.countedQty - item.systemQty;
        if (diff < 0) {
          diffCount += 1;
          totalLoss += Math.abs(diff);
        } else if (diff > 0) {
          diffCount += 1;
          totalSurplus += diff;
        }
      }
    }
    return { countedCount, diffCount, totalLoss, totalSurplus };
  }, [items]);

  // 필터링된 상품 목록
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (onlyDiffFilter) {
        if (!item.isCounted || item.countedQty === item.systemQty) return false;
      }
      if (!q) return true;
      const hay = [
        item.productName.toLowerCase(),
        item.variantName?.toLowerCase() ?? '',
        item.productCode?.toLowerCase() ?? '',
      ].join(' ');
      return hay.includes(q);
    });
  }, [items, search, onlyDiffFilter]);

  const isDirty = isOpen && stats.countedCount > 0 && stats.diffCount > 0;
  const { confirmDiscard, handleModalConfirmClose } = useDirtyFormGuard({
    isDirty,
    confirmTitle: '재고 실사 중단 확인',
    confirmMessage: '미반영된 실사 수량이 있습니다. 창을 닫으시겠습니까?',
  });

  const handleSafeClose = async () => {
    if (await confirmDiscard()) {
      onClose();
    }
  };

  // 실사 결과 일괄 적용 (부분 실패 시 이미 반영된 항목 재조정 방지)
  const handleApplyStocktake = async () => {
    if (saving) return;
    const diffItems = items.filter(
      (item) =>
        item.isCounted &&
        item.countedQty !== item.systemQty &&
        !appliedKeys.has(item.key)
    );

    if (diffItems.length === 0) {
      onError('전산 재고와 차이가 있는 미반영 실사 항목이 없습니다.');
      return;
    }

    await withLock(async () => {
      let successCount = 0;
      const newlyApplied = new Set<string>();
      const failed: Array<{ key: string; name: string; error: string }> = [];

      for (const item of diffItems) {
        const delta = item.countedQty - item.systemQty;
        try {
          await inventoryService.applyAdjustment({
            organizationId,
            productId: item.productId,
            variantId: item.variantId,
            quantity: delta,
            reason: '정기 재고 실사 차이 조정',
            stockLocationId: stockLocationId ?? null,
          });
          successCount += 1;
          newlyApplied.add(item.key);
        } catch (err) {
          failed.push({
            key: item.key,
            name: item.variantName
              ? `${item.productName} (${item.variantName})`
              : item.productName,
            error: err instanceof Error ? err.message : '반영 오류',
          });
        }
      }

      if (newlyApplied.size > 0) {
        setAppliedKeys((prev) => {
          const next = new Set(prev);
          newlyApplied.forEach((k) => next.add(k));
          return next;
        });
        setItems((prev) =>
          prev.map((item) =>
            newlyApplied.has(item.key)
              ? { ...item, systemQty: item.countedQty }
              : item
          )
        );
      }

      if (failed.length === 0) {
        setApplyReport(null);
        onCompleted(successCount);
        onClose();
        return;
      }

      setApplyReport({ succeeded: successCount, failed });
      onError(
        `일부 반영 실패: 성공 ${successCount}건, 실패 ${failed.length}건. 실패 항목만 다시 시도하세요.`
      );
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="재고 실사"
      maxWidth="2xl"
      intent="form"
      dirty={isDirty}
      confirmClose={handleModalConfirmClose}
    >
      <div className="flex flex-col max-h-[88vh]">
        {/* 상단 스캔 상태 & 통계 안내 */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 space-y-3">
          {lastScannedName && (
            <p className="text-xs font-bold text-teal-700">방금 반영: {lastScannedName}</p>
          )}

          {applyReport && (
            <AlertBanner
              variant="warning"
              title={`일부 반영 완료 (성공 ${applyReport.succeeded}건 · 실패 ${applyReport.failed.length}건)`}
            >
              <p className="text-xs mb-1">
                이미 반영된 품목은 전산 재고가 갱신되어 재시도 시 중복 조정되지 않습니다.
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-xs">
                {applyReport.failed.map((f) => (
                  <li key={f.key}>
                    <span className="font-bold">{f.name}</span>: {f.error}
                  </li>
                ))}
              </ul>
            </AlertBanner>
          )}

          {/* 실사 통계 요약 카드 (공통 SummaryMetricCard) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <SummaryMetricCard label="전체 품목" value={`${items.length}개`} />
            <SummaryMetricCard
              label="실사 진행"
              value={`${stats.countedCount} / ${items.length}`}
              variant="teal"
            />
            <SummaryMetricCard
              label="오차 발생 품목"
              value={`${stats.diffCount}개`}
              variant={stats.diffCount > 0 ? 'rose' : 'default'}
            />
            <SummaryMetricCard
              label="로스(부족) 수량"
              value={`-${stats.totalLoss}개`}
              variant={stats.totalLoss > 0 ? 'rose' : 'default'}
            />
          </div>

          {/* 필터 및 검색 바 */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="상품명 검색"
                className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs font-medium text-slate-900 focus:outline-teal-600"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyDiffFilter(!onlyDiffFilter)}
              className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
                onlyDiffFilter
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {onlyDiffFilter ? '오차 품목만 보기 (ON)' : '오차 품목만 보기'}
            </button>
            <button
              type="button"
              onClick={handleMatchAllToSystem}
              className="px-3 py-2 rounded-lg text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
              title="미실사 상품들의 수량을 전산 재고와 똑같이 맞춥니다"
            >
              미실사 → 전산동일
            </button>
          </div>
        </div>

        {/* 품목 실사 테이블 리스트 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 divide-y divide-slate-100 max-h-[460px]">
          {filteredItems.length === 0 ? (
            <p className="text-center py-12 text-xs text-slate-400">
              일치하는 상품이 없습니다.
            </p>
          ) : (
            filteredItems.map((item) => {
              const diff = item.isCounted ? item.countedQty - item.systemQty : 0;
              const isHighlight = lastScannedKey === item.key;
              const isApplied = appliedKeys.has(item.key) && diff === 0;

              return (
                <div
                  key={item.key}
                  className={`py-3 px-2 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                    isHighlight
                      ? 'bg-teal-50/70 border border-teal-300'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  {/* 품목 정보 */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-bold text-slate-900 text-sm truncate">
                        {item.productName}
                      </p>
                      {item.variantName && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                          {item.variantName}
                        </span>
                      )}
                      {isApplied && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 font-bold">
                          반영됨
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 전산 재고 */}
                  <div className="text-right shrink-0 w-20">
                    <p className="text-[10px] text-slate-400 font-bold">전산 재고</p>
                    <p className="text-sm font-black text-slate-700 tabular-nums">
                      {item.systemQty}개
                    </p>
                  </div>

                  {/* 실사 수량 조절 컨트롤 */}
                  <div className="shrink-0 flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => handleUpdateQty(item.key, -1)}
                      className="w-7 h-7 rounded flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={item.isCounted ? item.countedQty : ''}
                      onChange={(e) => handleSetExactQty(item.key, e.target.value)}
                      placeholder={item.isCounted ? '0' : '미실사'}
                      className="w-14 text-center text-sm font-black tabular-nums text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateQty(item.key, 1)}
                      className="w-7 h-7 rounded flex items-center justify-center text-teal-700 hover:bg-teal-50 cursor-pointer font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 오차 상태 뱃지 */}
                  <div className="shrink-0 w-24 text-right">
                    {!item.isCounted ? (
                      <span className="text-[11px] px-2 py-1 rounded-full bg-slate-100 text-slate-400 font-bold">
                        미실사
                      </span>
                    ) : diff === 0 ? (
                      <span className="text-[11px] px-2 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        일치 (0)
                      </span>
                    ) : diff < 0 ? (
                      <span className="text-[11px] px-2 py-1 rounded-full bg-rose-100 text-rose-800 font-black">
                        로스 {diff}개
                      </span>
                    ) : (
                      <span className="text-[11px] px-2 py-1 rounded-full bg-blue-100 text-blue-800 font-black">
                        초과 +{diff}개
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 하단 실행 액션바 */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
          <Button type="button" variant="outline" size="default" onClick={handleSafeClose}>
            닫기
          </Button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium hidden sm:inline">
              오차 {stats.diffCount}개 품목의 재고가 실재고로 조정됩니다.
            </span>
            <Button
              type="button"
              variant="primary"
              size="default"
              disabled={saving || stats.diffCount === 0}
              isLoading={saving}
              onClick={() => void handleApplyStocktake()}
              leftIcon={<Save className="w-4 h-4" />}
            >
              {saving
                ? '재고 조정 반영 중…'
                : applyReport
                  ? `실패 항목 재시도 (${stats.diffCount}건)`
                  : `실사 결과 반영하기 (${stats.diffCount}건 조정)`}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
