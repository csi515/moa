import React, { useEffect, useMemo, useState } from 'react';
import type { Textbook } from '@/capabilities/commerce/textbookTypes';
import {
  AlertTriangle,
  Ban,
  BookOpen,
  Edit2,
  PackagePlus,
  RotateCcw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { TextbookSortOption } from '../textbookViewTypes';
import {
  Button,
  EmptyState,
  FilterTabs,
  Input,
  Select,
  StatusBadge,
} from '@/shared/components/ui';
import { StandardDataTable, type StandardColumn } from '@/shared/components';
import { formatCurrency } from '@/utils/formatters';

interface TextbookInventoryTabProps {
  textbooks: Textbook[];
  focusLowStock?: boolean;
  onFocusLowStockHandled?: () => void;
  onDeactivateTextbook: (id: string, title: string) => void;
  onReactivateTextbook: (id: string, title: string) => void;
  onOpenStockModal: (textbook: Textbook) => void;
  onEditTextbook: (textbook: Textbook) => void;
  onOpenSaleModal: (textbookId: string) => void;
}

export const TextbookInventoryTab: React.FC<TextbookInventoryTabProps> = ({
  textbooks,
  focusLowStock,
  onFocusLowStockHandled,
  onDeactivateTextbook,
  onReactivateTextbook,
  onOpenStockModal,
  onEditTextbook,
  onOpenSaleModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [publisherFilter, setPublisherFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [sortOption, setSortOption] = useState<TextbookSortOption>('title');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    if (focusLowStock) {
      setOnlyLowStock(true);
      setCurrentPage(1);
      onFocusLowStockHandled?.();
    }
  }, [focusLowStock, onFocusLowStockHandled]);

  const publishers = useMemo(
    () =>
      Array.from(
        new Set(
          textbooks
            .map((t) => t.publisher)
            .filter((p): p is string => Boolean(p && p !== '기타출판'))
        )
      ),
    [textbooks]
  );

  const activeCount = useMemo(
    () => textbooks.filter((t) => t.isForSale !== false).length,
    [textbooks]
  );
  const inactiveCount = textbooks.length - activeCount;

  const filteredTextbooks = useMemo(
    () =>
      textbooks
        .filter((t) => {
          const matchQuery =
            t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (t.author && t.author.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (t.publisher && t.publisher.toLowerCase().includes(searchQuery.toLowerCase()));

          const matchPublisher = publisherFilter === 'all' || t.publisher === publisherFilter;
          const matchLowStock = !onlyLowStock || t.stock <= t.minStock;
          const isActive = t.isForSale !== false;
          const matchStatus =
            statusFilter === 'all' ||
            (statusFilter === 'active' && isActive) ||
            (statusFilter === 'inactive' && !isActive);

          return matchQuery && matchPublisher && matchLowStock && matchStatus;
        })
        .sort((a, b) => {
          const priceA = a.salePrice || a.price || 0;
          const priceB = b.salePrice || b.price || 0;
          if (sortOption === 'price_asc') return priceA - priceB;
          if (sortOption === 'price_desc') return priceB - priceA;
          if (sortOption === 'stock_asc') return a.stock - b.stock;
          if (sortOption === 'stock_desc') return b.stock - a.stock;
          return a.title.localeCompare(b.title, 'ko');
        }),
    [textbooks, searchQuery, publisherFilter, onlyLowStock, sortOption, statusFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredTextbooks.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedTextbooks = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTextbooks.slice(start, start + pageSize);
  }, [filteredTextbooks, safePage, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const columns: StandardColumn<Textbook>[] = [
    {
      key: 'title',
      header: '교재명',
      render: (tb) => (
        <div className="min-w-0">
          <p className="font-bold text-slate-900 truncate">{tb.title}</p>
          {(tb.author || tb.memo) && (
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {tb.author ? `저자: ${tb.author}` : ''}
              {tb.author && tb.memo ? ' · ' : ''}
              {tb.memo || ''}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'publisher',
      header: '출판사',
      width: '120px',
      className: 'text-xs text-slate-600 whitespace-nowrap',
      render: (tb) => (tb.publisher && tb.publisher !== '기타출판' ? tb.publisher : '-'),
    },
    {
      key: 'price',
      header: '판매가',
      align: 'right',
      width: '115px',
      className: 'tabular-nums whitespace-nowrap',
      render: (tb) => {
        const salePrice = tb.salePrice || tb.price || 0;
        const costPrice = tb.costPrice && tb.costPrice > 0 ? tb.costPrice : 0;
        return (
          <div>
            <span className="font-bold text-slate-900">{formatCurrency(salePrice)}</span>
            {costPrice > 0 && (
              <span className="text-[10px] text-slate-400 block">
                원가 {formatCurrency(costPrice)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'stock',
      header: '현재 재고',
      align: 'right',
      width: '105px',
      className: 'tabular-nums whitespace-nowrap',
      render: (tb) => {
        const isOutOfStock = tb.stock <= 0;
        const isLow = tb.stock <= tb.minStock;
        return (
          <div>
            <span
              className={`font-extrabold ${
                isOutOfStock ? 'text-rose-600' : isLow ? 'text-amber-600' : 'text-slate-900'
              }`}
            >
              {tb.stock}권
            </span>
            <span className="text-[10px] text-slate-400 block">권장 {tb.minStock}권</span>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: '상태',
      align: 'center',
      width: '96px',
      render: (tb) => {
        const isActive = tb.isForSale !== false;
        if (!isActive) {
          return <StatusBadge status="neutral" size="sm">사용안함</StatusBadge>;
        }
        if (tb.stock <= 0) {
          return <StatusBadge status="danger" size="sm">품절</StatusBadge>;
        }
        if (tb.stock <= tb.minStock) {
          return <StatusBadge status="warning" size="sm">재고 부족</StatusBadge>;
        }
        return <StatusBadge status="success" size="sm">재고 양호</StatusBadge>;
      },
    },
    {
      key: 'actions',
      header: '관리',
      align: 'right',
      width: '210px',
      render: (tb) => {
        const isActive = tb.isForSale !== false;
        return (
          <div
            className="flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onOpenStockModal(tb)}
              className="h-8 px-2 text-[11px] rounded-lg gap-1"
              title="입고 및 재고 조정"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              재고
            </Button>
            {isActive && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onOpenSaleModal(tb.id)}
                className="h-8 px-2.5 text-[11px] rounded-lg gap-1"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                배부
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-md"
              onClick={() => onEditTextbook(tb)}
              className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
              title="교재 정보 수정"
              aria-label="수정"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </Button>
            {isActive ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-md"
                onClick={() => onDeactivateTextbook(tb.id, tb.title)}
                className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                title="사용 중지"
                aria-label="사용 중지"
              >
                <Ban className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="icon-md"
                onClick={() => onReactivateTextbook(tb.id, tb.title)}
                className="text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                title="다시 사용"
                aria-label="다시 사용"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-3">
      {/* 1줄 검색 및 필터 헤더 */}
      <div className="bg-white p-2.5 sm:px-3.5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <FilterTabs
            active={statusFilter}
            onChange={(next) => {
              setStatusFilter(next as 'all' | 'active' | 'inactive');
              setCurrentPage(1);
            }}
            tabs={[
              { id: 'all', label: '전체', count: textbooks.length },
              { id: 'active', label: '사용중', count: activeCount },
              { id: 'inactive', label: '사용안함', count: inactiveCount },
            ]}
          />

          {publishers.length > 0 && (
            <div className="w-32 shrink-0">
              <Select
                selectSize="sm"
                value={publisherFilter}
                onChange={(e) => {
                  setPublisherFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="출판사 필터"
              >
                <option value="all">전체 출판사</option>
                {publishers.map((pub) => (
                  <option key={pub} value={pub}>
                    {pub}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="w-36 shrink-0">
            <Select
              selectSize="sm"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value as TextbookSortOption);
                setCurrentPage(1);
              }}
              aria-label="정렬 기준"
            >
              <option value="title">교재명순</option>
              <option value="stock_asc">재고 적은순</option>
              <option value="stock_desc">재고 많은순</option>
              <option value="price_desc">판매가 높은순</option>
              <option value="price_asc">판매가 낮은순</option>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px] sm:w-52 sm:flex-none">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <Input
              type="search"
              placeholder="교재명, 저자, 출판사 검색..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-8 h-9 text-xs"
            />
          </div>

          <Button
            variant={onlyLowStock ? 'primary' : 'outline'}
            size="sm"
            type="button"
            onClick={() => {
              setOnlyLowStock(!onlyLowStock);
              setCurrentPage(1);
            }}
            className="gap-1 rounded-lg font-bold shrink-0"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            재고 부족만
          </Button>
        </div>
      </div>

      {/* 교재 컴팩트 테이블 + 페이지네이션 */}
      <StandardDataTable
        data={pagedTextbooks}
        columns={columns}
        keyExtractor={(tb) => tb.id}
        density="compact"
        onRowClick={(tb) => onEditTextbook(tb)}
        pagination={{
          currentPage: safePage,
          totalItems: filteredTextbooks.length,
          pageSize,
          pageSizeOptions: [15, 30, 50],
          onPageChange: setCurrentPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setCurrentPage(1);
          },
        }}
        emptyState={
          <EmptyState
            icon={<BookOpen className="w-8 h-8 text-slate-300" />}
            title={
              searchQuery.trim() ||
              publisherFilter !== 'all' ||
              onlyLowStock ||
              statusFilter !== 'all'
                ? '조건에 맞는 교재가 없습니다'
                : '등록된 교재가 없습니다'
            }
            description="상단의 '+ 새 교재 등록' 버튼으로 사업장에서 사용할 교재를 추가해보세요."
            className="border-dashed"
          />
        }
        renderMobileCard={(tb) => {
          const isActive = tb.isForSale !== false;
          const salePrice = tb.salePrice || tb.price || 0;
          const isOutOfStock = tb.stock <= 0;
          const isLow = tb.stock <= tb.minStock;
          return (
            <div
              onClick={() => onEditTextbook(tb)}
              className={`bg-white rounded-xl border p-3 space-y-2 shadow-2xs ${
                !isActive ? 'border-slate-200 opacity-65' : 'border-slate-200/90'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">{tb.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {tb.publisher && tb.publisher !== '기타출판' ? `${tb.publisher} · ` : ''}
                    {formatCurrency(salePrice)}
                  </p>
                </div>
                {!isActive ? (
                  <StatusBadge status="neutral" size="sm">사용안함</StatusBadge>
                ) : isOutOfStock ? (
                  <StatusBadge status="danger" size="sm">품절</StatusBadge>
                ) : isLow ? (
                  <StatusBadge status="warning" size="sm">재고 {tb.stock}권</StatusBadge>
                ) : (
                  <StatusBadge status="success" size="sm">재고 {tb.stock}권</StatusBadge>
                )}
              </div>
              <div
                className="flex items-center justify-end gap-1 pt-1 border-t border-slate-100"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenStockModal(tb)}
                  className="h-8 px-2 text-xs rounded-lg"
                >
                  재고 조정
                </Button>
                {isActive && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => onOpenSaleModal(tb.id)}
                    className="h-8 px-2.5 text-xs rounded-lg"
                  >
                    교재 배부
                  </Button>
                )}
              </div>
            </div>
          );
        }}
      />
    </div>
  );
};
