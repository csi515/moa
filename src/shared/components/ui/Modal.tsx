import React, { ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { focusInitialElement, trapTabKey } from './modalFocus';
import { openConfirmDialog } from '@/shared/feedback/uiFeedback';

export type ModalIntent = 'view' | 'form';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
  /** 제목 옆 추가 액션 (인쇄 등) */
  headerActions?: ReactNode;
  description?: string;
  /**
   * view: 조회(즉시 닫기). form: 입력/수정.
   * form + dirty이면 backdrop/X/Escape는 confirmClose를 거친다.
   */
  intent?: ModalIntent;
  dirty?: boolean;
  /** dirty form을 닫기 전 확인. proceed()를 호출하면 실제로 닫힌다. */
  confirmClose?: (proceed: () => void) => void;
  /** 스크롤 콘텐츠 밖에 고정되는 액션 영역 */
  footer?: ReactNode;
  /** 커스텀 헤더를 직접 구현하는 경우 기본 헤더 숨김 */
  hideHeader?: boolean;
  /** 본문 자동 스크롤 여부 (자체 스크롤 레이아웃 모달은 false) */
  scrollable?: boolean;
  /** 모달 다이얼로그 추가 클래스 (고정 높이 등) */
  dialogClassName?: string;
  /** 오버레이 z-index 등 추가 클래스 */
  overlayClassName?: string;
}

const MAX_WIDTH_CLASS = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '4xl': 'max-w-4xl',
} as const;

/** 중첩 Modal(ConfirmDialog)이 아래 Modal의 focus/Escape를 가로채지 않게 한다. */
let openModalLayer = 0;

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'md',
  headerActions,
  description,
  intent = 'view',
  dirty = false,
  confirmClose,
  footer,
  hideHeader = false,
  scrollable = true,
  dialogClassName = '',
  overlayClassName = 'z-[100]',
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const requestClose = useCallback(() => {
    if (intent === 'form' && dirty) {
      if (confirmClose) {
        confirmClose(onClose);
        return;
      }
      openConfirmDialog({
        title: '작성 취소 확인',
        message: '작성 중인 변경사항이 저장되지 않았습니다. 창을 닫으시겠습니까?',
        confirmText: '닫기',
        cancelText: '계속 작성',
        isDestructive: true,
        onConfirm: onClose,
      });
      return;
    }
    onClose();
  }, [confirmClose, dirty, intent, onClose]);

  const requestCloseRef = useRef(requestClose);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    openModalLayer += 1;
    const layer = openModalLayer;
    const active = document.activeElement;
    triggerRef.current = active instanceof HTMLElement ? active : null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    if (layer === 1) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    const frame = window.requestAnimationFrame(() => {
      if (dialogRef.current) {
        focusInitialElement(dialogRef.current);
      }
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (layer !== openModalLayer) return;
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        requestCloseRef.current();
        return;
      }
      if (dialogRef.current) trapTabKey(event, dialogRef.current);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      openModalLayer = Math.max(0, openModalLayer - 1);
      if (openModalLayer === 0) {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      }
      triggerRef.current?.focus?.();
    };
  }, [isOpen]);

  const content = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 ${overlayClassName} flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm`}
          onClick={requestClose}
          role="presentation"
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 12,
              scale: 0.98,
              transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
            }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={`bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 w-full ${MAX_WIDTH_CLASS[maxWidth]} max-h-[90dvh] flex flex-col overflow-hidden ${dialogClassName}`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
          >
        {/* 모바일 바텀시트 상단 핸들 인디케이터 */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-slate-200" />
        </div>
        {!hideHeader && (
        <div className="px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0 gap-2">
          <div className="min-w-0">
            <h3 id={titleId} className="font-bold text-slate-900 text-base truncate">
              {title}
            </h3>
            {description ? (
              <p id={descriptionId} className="text-xs text-slate-500 truncate mt-0.5">
                {description}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {headerActions}
            <button
              type="button"
              onClick={requestClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              aria-label="닫기"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        )}
        <div
          className={
            scrollable
              ? 'overflow-y-auto flex-1 min-h-0'
              : 'flex-1 min-h-0 flex flex-col overflow-hidden'
          }
        >
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-slate-100 bg-white px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] touch-manipulation">
            {footer}
          </div>
        ) : null}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // SSR / renderToStaticMarkup 테스트 환경에서는 portal 없이 직접 마크업을 반환
  if (typeof document === 'undefined') return content;
  if (!mounted) return null;

  return createPortal(content, document.body);
};
