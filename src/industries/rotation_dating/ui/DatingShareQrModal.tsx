import { useRef, type FC } from 'react';
import { Check, Copy, Download, ExternalLink, Printer } from 'lucide-react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Modal } from '@/shared/components/ui/Modal';
import { Button } from '@/shared/components/ui/Button';
import { useClipboard } from '@/shared/hooks/useClipboard';

interface DatingShareQrModalProps {
  isOpen: boolean;
  organizationName: string;
  publicCode: string | null | undefined;
  onClose: () => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export const DatingShareQrModal: FC<DatingShareQrModalProps> = ({
  isOpen,
  organizationName,
  publicCode,
  onClose,
  onToast,
}) => {
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const { copied, copy } = useClipboard({
    onSuccess: () => onToast('신청 링크가 클립보드에 복사되었습니다.', 'success'),
    onError: () => onToast('링크 복사에 실패했습니다.', 'error'),
  });

  const code = (publicCode || '').trim().toUpperCase();
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const datingUrl = code ? `${baseUrl}/c/${code}/dating` : '';

  const handleDownloadPng = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas || !code) return;
    const link = document.createElement('a');
    link.download = `dating-qr-${code}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="로테이션 소개팅 공개 신청 링크 · QR"
      description={organizationName}
    >
      <div className="space-y-4">
        {!code ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">공개 코드가 없습니다</p>
            <p className="text-xs text-slate-500">설정에서 사업장 공개 코드를 확인한 뒤 다시 시도해 주세요.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center space-y-3 printable-area">
              <div className="p-4 bg-white rounded-2xl border border-slate-200">
                <QRCodeSVG value={datingUrl} size={196} level="H" includeMargin={false} />
              </div>
              <div ref={canvasWrapRef} className="absolute -left-[9999px] top-0" aria-hidden>
                <QRCodeCanvas value={datingUrl} size={512} level="H" includeMargin />
              </div>
              <p className="text-sm text-slate-600">
                별도 앱 설치 없이 인스타그램·오픈채팅·포스터 QR로 신청 접수 및 실시간 행사 참여가 가능합니다.
              </p>
              <p className="text-xs text-slate-500 font-mono break-all max-w-[320px]">{datingUrl}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 no-print">
              <Button className="min-h-[44px]" variant="secondary" onClick={() => void copy(datingUrl)}>
                {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                {copied ? '복사됨' : '링크 복사'}
              </Button>
              <Button
                className="min-h-[44px]"
                variant="outline"
                onClick={() => window.open(datingUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="w-4 h-4 mr-1.5" />
                신청 페이지 열기
              </Button>
              <Button className="min-h-[44px]" variant="outline" onClick={handleDownloadPng}>
                <Download className="w-4 h-4 mr-1.5" />
                QR 이미지 저장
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
