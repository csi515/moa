import type { FC } from 'react';
import { usePermissions } from '@/core/auth/usePermissions';
import { getPlaceLabel } from '@/core/industry/industryUi';
import { PublicQrShareModal } from '@/shared/components/ui/PublicQrShareModal';
import { showToast } from '@/shared/feedback/uiFeedback';

interface ConsultationQrModalProps {
  organizationName: string;
  publicCode: string | null | undefined;
  onClose: () => void;
}

/** 상담 신청 QR — 저장·인쇄 (public_code 기반 URL) */
export const ConsultationQrModal: FC<ConsultationQrModalProps> = ({
  organizationName,
  publicCode,
  onClose,
}) => {
  const { industry } = usePermissions();
  const placeLabel = getPlaceLabel(industry);

  return (
    <PublicQrShareModal
      isOpen
      onClose={onClose}
      title="학부모 상담 예약 링크 및 QR"
      organizationName={organizationName}
      publicCode={publicCode}
      routeSuffix="consultation"
      downloadPrefix="consultation-qr"
      descriptionText="학부모에게 전송하거나 블로그, 네이버 플레이스, 인스타그램에 공유할 수 있는 상담 예약 링크와 QR 코드입니다."
      printSubtitle="상담 신청"
      printFooterText="QR을 스캔하여 상담을 신청해주세요."
      openButtonLabel="고객 화면 미리보기"
      downloadButtonLabel="이미지 저장"
      missingCodeDescription={`설정에서 ${placeLabel} 공개 코드를 확인한 뒤 다시 시도하세요.`}
      copySuccessMessage="상담 신청 링크가 클립보드에 복사되었습니다."
      onToast={(msg, type) => showToast(msg, type)}
    />
  );
};
