import { useRef, type FC } from 'react';
import { Check, Copy, Download, ExternalLink, Printer } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useClipboard } from '@/shared/hooks/useClipboard';

export interface PublicQrShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  organizationName: string;
  publicCode: string | null | undefined;
  /** 공개 코드 뒤에 붙는 경로 (예: `'dating'`, `'consultation'`) */
  routeSuffix: string;
  /** 다운로드 PNG 파일명 접두어 (예: `'dating-qr'`, `'consultation-qr'`) */
  downloadPrefix: string;
  descriptionText: string;
  printSubtitle?: string;
  printFooterText?: string;
  openButtonLabel?: string;
  downloadButtonLabel?: string;
  missingCodeDescription?: string;
  copySuccessMessage?: string;
  onToast?: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

/**
 * 공개 코드(`/c/:code/:routeSuffix`) 기반 QR·링크 공유/PNG 저장/인쇄 공통 모달.
 * `DatingShareQrModal`, `ConsultationQrModal` 등에서 공통으로 사용한다.
 */
export const PublicQrShareModal: FC<PublicQrShareModalProps> = ({
  isOpen,
  onClose,
  title,
  organizationName,
  publicCode,
  routeSuffix,
  downloadPrefix,
  descriptionText,
  printSubtitle,
  printFooterText,
  openButtonLabel = '페이지 열기',
  downloadButtonLabel = 'QR 이미지 저장',
  missingCodeDescription = '설정에서 사업장 공개 코드를 확인한 뒤 다시 시도해 주세요.',
  copySuccessMessage = '링크가 클립보드에 복사되었습니다.',
  onToast,
}) => {
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const { copied, copy } = useClipboard({
    onSuccess: () => onToast?.(copySuccessMessage, 'success'),
    onError: () => onToast?.('링크 복사에 실패했습니다.', 'error'),
  });

  const code = (publicCode || '').trim().toUpperCase();
  const normalizedSuffix = routeSuffix.replace(/^\/+/, '');
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = code ? `${baseUrl}/c/${code}/${normalizedSuffix}` : '';

  const handleDownloadPng = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas || !code) return;
    const link = document.createElement('a');
    link.download = `${downloadPrefix}-${code}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} description={organizationName}>
      <div className="space-y-4">
        {!code ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">공개 코드가 없습니다</p>
            <p className="text-xs text-slate-500">{missingCodeDescription}</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center space-y-3 printable-area">
              {printSubtitle && (
                <div className="hidden print:block space-y-1">
                  <p className="text-2xl font-black text-slate-900">{organizationName}</p>
                  <p className="text-lg font-bold text-slate-800">{printSubtitle}</p>
                </div>
              )}

              <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                <QRCodeSVG value={shareUrl} size={200} level="H" includeMargin={false} />
              </div>
              <div ref={canvasWrapRef} className="absolute -left-[9999px] top-0" aria-hidden>
                <QRCodeCanvas value={shareUrl} size={512} level="H" includeMargin />
              </div>

              <div className="space-y-1">
                <p className="text-sm text-slate-600">{descriptionText}</p>
                <p className="text-xs text-slate-500 font-mono break-all max-w-[320px] mx-auto">
                  {shareUrl}
                </p>
              </div>

              {printFooterText && (
                <p className="hidden print:block text-sm text-slate-700 mt-4">{printFooterText}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 no-print">
              <Button className="min-h-[44px]" variant="secondary" onClick={() => void copy(shareUrl)}>
                {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                {copied ? '복사됨' : '링크 복사'}
              </Button>
              <Button
                className="min-h-[44px]"
                variant="outline"
                onClick={() => window.open(shareUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="w-4 h-4 mr-1.5" />
                {openButtonLabel}
              </Button>
              <Button className="min-h-[44px]" variant="outline" onClick={handleDownloadPng}>
                <Download className="w-4 h-4 mr-1.5" />
                {downloadButtonLabel}
              </Button>
              <Button className="min-h-[44px]" variant="primary" onClick={() => window.print()}>
                <Printer className="w-4 h-4 mr-1.5" />
                인쇄하기
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
