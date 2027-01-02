import type { FC } from 'react';
import { PublicQrShareModal } from '@/shared/components/ui/PublicQrShareModal';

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
}) => (
  <PublicQrShareModal
    isOpen={isOpen}
    onClose={onClose}
    title="로테이션 소개팅 공개 신청 링크 · QR"
    organizationName={organizationName}
    publicCode={publicCode}
    routeSuffix="dating"
    downloadPrefix="dating-qr"
    descriptionText="별도 앱 설치 없이 인스타그램·오픈채팅·포스터 QR로 신청 접수 및 실시간 행사 참여가 가능합니다."
    printSubtitle="로테이션 소개팅 참가 신청"
    printFooterText="QR을 스캔하여 간편하게 참가 신청하세요."
    openButtonLabel="신청 페이지 열기"
    copySuccessMessage="신청 링크가 클립보드에 복사되었습니다."
    onToast={onToast}
  />
);
