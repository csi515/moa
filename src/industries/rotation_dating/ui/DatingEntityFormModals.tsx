import React from 'react';
import { Button, FormModal, Input, Modal, Select } from '@/shared/components/ui';
import type { DatingVenueRow } from '../services/rotationDatingService';

interface DatingEntityFormModalsProps {
  venues: DatingVenueRow[];
  isSubmitting: boolean;
  eventModalOpen: boolean;
  onCloseEventModal: () => void;
  editingEventId: string | null;
  eventConfirmClose: (defaultClose: () => void) => void;
  newEventTitle: string;
  onNewEventTitleChange: (value: string) => void;
  newEventDate: string;
  onNewEventDateChange: (value: string) => void;
  newRevealAt: string;
  onNewRevealAtChange: (value: string) => void;
  newMaxMale: string;
  onNewMaxMaleChange: (value: string) => void;
  newMaxFemale: string;
  onNewMaxFemaleChange: (value: string) => void;
  newPrice: string;
  onNewPriceChange: (value: string) => void;
  newBankInfo: string;
  onNewBankInfoChange: (value: string) => void;
  newVenueId: string;
  onNewVenueIdChange: (value: string) => void;
  onSaveEvent: () => Promise<void>;
  venueModalOpen: boolean;
  onCloseVenueModal: () => void;
  editingVenueId: string | null;
  venueConfirmClose: (defaultClose: () => void) => void;
  newVenueName: string;
  onNewVenueNameChange: (value: string) => void;
  newVenueRegion: string;
  onNewVenueRegionChange: (value: string) => void;
  newVenueAddress: string;
  onNewVenueAddressChange: (value: string) => void;
  newVenueCapacity: string;
  onNewVenueCapacityChange: (value: string) => void;
  newVenueRentalFee: string;
  onNewVenueRentalFeeChange: (value: string) => void;
  newVenueSnackCost: string;
  onNewVenueSnackCostChange: (value: string) => void;
  onSaveVenue: () => Promise<void>;
  deleteTarget: { kind: 'event' | 'venue'; id: string; name: string } | null;
  onCloseDeleteTarget: () => void;
  onConfirmDelete: () => Promise<void>;
}

export const DatingEntityFormModals: React.FC<DatingEntityFormModalsProps> = ({
  venues,
  isSubmitting,
  eventModalOpen,
  onCloseEventModal,
  editingEventId,
  eventConfirmClose,
  newEventTitle,
  onNewEventTitleChange,
  newEventDate,
  onNewEventDateChange,
  newRevealAt,
  onNewRevealAtChange,
  newMaxMale,
  onNewMaxMaleChange,
  newMaxFemale,
  onNewMaxFemaleChange,
  newPrice,
  onNewPriceChange,
  newBankInfo,
  onNewBankInfoChange,
  newVenueId,
  onNewVenueIdChange,
  onSaveEvent,
  venueModalOpen,
  onCloseVenueModal,
  editingVenueId,
  venueConfirmClose,
  newVenueName,
  onNewVenueNameChange,
  newVenueRegion,
  onNewVenueRegionChange,
  newVenueAddress,
  onNewVenueAddressChange,
  newVenueCapacity,
  onNewVenueCapacityChange,
  newVenueRentalFee,
  onNewVenueRentalFeeChange,
  newVenueSnackCost,
  onNewVenueSnackCostChange,
  onSaveVenue,
  deleteTarget,
  onCloseDeleteTarget,
  onConfirmDelete,
}) => {
  return (
    <>
      <FormModal
        isOpen={eventModalOpen}
        onClose={onCloseEventModal}
        dirty={Boolean(newEventTitle.trim() || newBankInfo.trim())}
        confirmClose={eventConfirmClose}
        title={editingEventId ? '로테이션 파티 회차 수정' : '새 로테이션 파티 회차 개설'}
        onSubmit={(e) => {
          e.preventDefault();
          void onSaveEvent();
        }}
        submitLabel={editingEventId ? '수정 저장' : '개설'}
        isSubmitting={isSubmitting}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">파티 제목</label>
            <Input
              value={newEventTitle}
              onChange={(e) => onNewEventTitleChange(e.target.value)}
              placeholder="예: 강남 직장인 와인 로테이션 12기"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">행사 일시</label>
            <Input type="datetime-local" value={newEventDate} onChange={(e) => onNewEventDateChange(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">매칭 공개 시각</label>
            <Input type="datetime-local" value={newRevealAt} onChange={(e) => onNewRevealAtChange(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">남성 정원</label>
              <Input type="number" value={newMaxMale} onChange={(e) => onNewMaxMaleChange(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">여성 정원</label>
              <Input type="number" value={newMaxFemale} onChange={(e) => onNewMaxFemaleChange(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">참가비 (원)</label>
            <Input type="number" value={newPrice} onChange={(e) => onNewPriceChange(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">승인 시 안내 계좌</label>
            <Input
              value={newBankInfo}
              onChange={(e) => onNewBankInfoChange(e.target.value)}
              placeholder="예: 신한 110-xxx-xxxxxx (주)모아파티"
            />
          </div>
          {venues.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">제휴 라운지 선택</label>
              <Select selectSize="sm" value={newVenueId} onChange={(e) => onNewVenueIdChange(e.target.value)}>
                <option value="">선택 안 함</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </Select>
            </div>
          )}
        </div>
      </FormModal>

      <FormModal
        isOpen={venueModalOpen}
        onClose={onCloseVenueModal}
        dirty={Boolean(newVenueName.trim() || newVenueAddress.trim())}
        confirmClose={venueConfirmClose}
        title={editingVenueId ? '제휴 라운지 수정' : '제휴 라운지 등록'}
        onSubmit={(e) => {
          e.preventDefault();
          void onSaveVenue();
        }}
        submitLabel={editingVenueId ? '수정 저장' : '등록'}
        isSubmitting={isSubmitting}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">라운지명</label>
            <Input value={newVenueName} onChange={(e) => onNewVenueNameChange(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">지역</label>
            <Input value={newVenueRegion} onChange={(e) => onNewVenueRegionChange(e.target.value)} placeholder="예: 강남역" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">상세 주소</label>
            <Input value={newVenueAddress} onChange={(e) => onNewVenueAddressChange(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">수용 인원</label>
              <Input type="number" value={newVenueCapacity} onChange={(e) => onNewVenueCapacityChange(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">대관료</label>
              <Input type="number" value={newVenueRentalFee} onChange={(e) => onNewVenueRentalFeeChange(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">1인 다과비</label>
              <Input type="number" value={newVenueSnackCost} onChange={(e) => onNewVenueSnackCostChange(e.target.value)} />
            </div>
          </div>
        </div>
      </FormModal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={onCloseDeleteTarget}
        title={deleteTarget?.kind === 'event' ? '회차 삭제 확인' : '제휴 라운지 삭제 확인'}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            <strong>{deleteTarget?.name}</strong> 항목을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onCloseDeleteTarget}>취소</Button>
            <Button variant="danger" disabled={isSubmitting} onClick={() => void onConfirmDelete()}>
              삭제
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
