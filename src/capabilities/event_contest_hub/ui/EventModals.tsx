import React from 'react';
import { Copy, Download, Printer } from 'lucide-react';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select, Textarea } from '@/shared/components/ui';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { Modal } from '@/shared/components';
import {
  renderContestSvgAward,
  type ContestEntry,
  type EventContest,
} from '../domain/eventContestEngine';
import {
  downloadContestSvgAward,
  printContestSvgAwards,
  type EventNoticeTemplateId,
} from '../domain/eventNoticeAndAwardHelpers';

export interface NoticeModalState {
  contest: EventContest;
  entries: ContestEntry[];
  template: EventNoticeTemplateId;
  text: string;
}

interface EventModalsProps {
  isFormOpen: boolean;
  onCloseForm: () => void;
  editingEventId: string | null;
  formTitle: string;
  onFormTitleChange: (value: string) => void;
  formDate: string;
  onFormDateChange: (value: string) => void;
  formType: 'concert' | 'competition';
  onFormTypeChange: (value: 'concert' | 'competition') => void;
  formFee: number;
  onFormFeeChange: (value: number) => void;
  formDescription: string;
  onFormDescriptionChange: (value: string) => void;
  onSubmitEvent: (e: React.FormEvent) => void;
  previewAward: { contest: EventContest; entry: ContestEntry } | null;
  onClosePreviewAward: () => void;
  noticeModal: NoticeModalState | null;
  onCloseNoticeModal: () => void;
  onSwitchNoticeTemplate: (template: EventNoticeTemplateId) => void;
  onNoticeTextChange: (text: string) => void;
  copyText: (text: string) => Promise<boolean>;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const EventModals: React.FC<EventModalsProps> = ({
  isFormOpen,
  onCloseForm,
  editingEventId,
  formTitle,
  onFormTitleChange,
  formDate,
  onFormDateChange,
  formType,
  onFormTypeChange,
  formFee,
  onFormFeeChange,
  formDescription,
  onFormDescriptionChange,
  onSubmitEvent,
  previewAward,
  onClosePreviewAward,
  noticeModal,
  onCloseNoticeModal,
  onSwitchNoticeTemplate,
  onNoticeTextChange,
  copyText,
  showToast,
}) => {
  return (
    <>
      <Modal
        isOpen={isFormOpen}
        onClose={onCloseForm}
        title={editingEventId ? '연주회·콩쿠르 수정' : '연주회·콩쿠르 등록'}
        intent="form"
      >
        <form onSubmit={onSubmitEvent} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">행사명 *</label>
            <Input
              type="text"
              required
              value={formTitle}
              onChange={(e) => onFormTitleChange(e.target.value)}
              placeholder="예: 가을 정기 연주회 / 원내 콩쿠르"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">일정 *</label>
              <Input
                type="date"
                required
                value={formDate}
                onChange={(e) => onFormDateChange(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">유형 *</label>
              <Select
                selectSize="sm"
                value={formType}
                onChange={(e) => onFormTypeChange(e.target.value as 'concert' | 'competition')}
              >
                <option value="concert">연주회</option>
                <option value="competition">콩쿠르</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              참가비 (원, 무료는 0원)
            </label>
            <CurrencyInput value={formFee} onChange={onFormFeeChange} placeholder="0" />
            <p className="text-[11px] text-slate-400 mt-1">
              월 청구 부대비용 합산 설정을 켠 경우, 참가 확정 회원 청구서에 자동 반영됩니다.
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">설명</label>
            <Textarea
              value={formDescription}
              onChange={(e) => onFormDescriptionChange(e.target.value)}
              rows={3}
              placeholder="장소, 프로그램, 준비 사항, 접수 마감일 등"
            />
          </div>
          <Button
            variant="primary"
            type="submit"
            className="w-full min-h-[44px] text-sm font-bold rounded-xl"
          >
            {editingEventId ? '수정 저장' : '등록'}
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(previewAward)}
        onClose={onClosePreviewAward}
        title={
          previewAward
            ? `상장/참가증 미리보기 · ${previewAward.entry.participantName}`
            : '상장/참가증 미리보기'
        }
        maxWidth="lg"
      >
        {previewAward && (
          <div className="p-5 space-y-3">
            <div
              className="max-w-md mx-auto border border-slate-200 rounded-xl overflow-hidden bg-white"
              dangerouslySetInnerHTML={{
                __html: renderContestSvgAward(previewAward.contest, previewAward.entry),
              }}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                leftIcon={<Download className="w-4 h-4" />}
                onClick={() => {
                  const ok = downloadContestSvgAward(previewAward.contest, previewAward.entry);
                  if (ok) {
                    showToast('SVG 상장 파일이 다운로드되었습니다.', 'success');
                  } else {
                    showToast('파일 다운로드를 지원하지 않는 환경입니다.', 'warning');
                  }
                }}
              >
                SVG 다운로드
              </Button>
              <Button
                type="button"
                variant="primary"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => {
                  const ok = printContestSvgAwards(previewAward.contest, [previewAward.entry]);
                  if (!ok) {
                    showToast('팝업이 차단되어 인쇄 창을 열 수 없습니다.', 'warning');
                  }
                }}
              >
                인쇄
              </Button>
              <Button type="button" variant="secondary" onClick={onClosePreviewAward}>
                닫기
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(noticeModal)}
        onClose={onCloseNoticeModal}
        title="안내문 복사 도우미"
        maxWidth="lg"
      >
        {noticeModal && (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'recruitment', label: '모집/신청 안내' },
                  { id: 'rehearsal', label: '리허설·순서 안내' },
                  { id: 'congrats', label: '마무리·축하 인사' },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={noticeModal.template === tab.id ? 'primary' : 'outline'}
                  onClick={() => onSwitchNoticeTemplate(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              외부 알림톡 발송 없이 무료로 복사해 카카오톡·문자에 바로 붙여넣을 수 있습니다. 필요에 맞게 문구를 수정하세요.
            </p>
            <Textarea
              value={noticeModal.text}
              onChange={(e) => onNoticeTextChange(e.target.value)}
              rows={11}
              className="font-sans text-xs leading-relaxed"
            />
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="secondary" onClick={onCloseNoticeModal}>
                닫기
              </Button>
              <Button
                type="button"
                variant="primary"
                leftIcon={<Copy className="w-4 h-4" />}
                onClick={() => {
                  void copyText(noticeModal.text).then((ok) => {
                    if (ok) {
                      showToast('안내문이 클립보드에 복사되었습니다.', 'success');
                    } else {
                      showToast('안내문 복사에 실패했습니다. 권한을 확인해 주세요.', 'error');
                    }
                  });
                }}
              >
                문구 복사
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
