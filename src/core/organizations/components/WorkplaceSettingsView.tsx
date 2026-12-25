import { useEffect, useRef, useState, type FC } from 'react';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { StorageService } from '@/services/storage';
import {
  AlertBanner,
  Button,
  FORM_CONTROL_CLASS,
  FormModal,
  SegmentedControl,
  Select,
  SettingsCard,
} from '@/shared/components/ui';
import { useUiDensity, type UiDensity } from '@/shared/theme/uiDensity';
import type { AcademySettings, AcademyRoomKind } from '../settingsTypes';
import {
  Building,
  Trash2,
  DoorOpen,
  Plus,
  BookOpen,
  Pencil,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getIndustryAccent,
  getCustomerLabel,
  getOwnerLabel,
  getPlaceLabel,
  showsTextbooksLink as industryShowsTextbooksLink,
  getRoomConfig,
} from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import * as orgService from '@/core/organizations/services/organizationService';
import { roomSyncService } from '../roomSyncService';
import {
  ROOM_KIND_LABEL,
  createRoom,
  getConfiguredRooms,
} from '../utils/academyRooms';
import {
  EMPTY_ORGANIZATION_ADDRESS,
  formatOrganizationAddress,
  type OrganizationAddressValue,
} from '@/core/address';
import { OrganizationProfileFields } from './OrganizationSettingsCards';
import { StoreSealSetting } from './StoreSealSetting';
import { buildWorkplaceSettingsSavePayload } from '../workplaceSettingsSave';

interface InfoRowProps {
  label: string;
  value?: string | null;
}

const InfoRow: FC<InfoRowProps> = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-2.5 border-b border-slate-100 last:border-b-0">
    <span className="text-xs font-semibold text-slate-500 shrink-0">{label}</span>
    <span className="text-sm font-medium text-slate-900 break-words sm:text-right">
      {value && value.trim() ? value : <span className="text-slate-400">미입력</span>}
    </span>
  </div>
);

export const WorkplaceSettingsView: FC = () => {
  const { showToast, triggerRefresh, setActiveTab } = useApp();
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const placeLabel = getPlaceLabel(industry);
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const contactLabel = labels.contact.singular;
  const ownerLabel = getOwnerLabel(industry);
  const org = useOrganization();
  const roomCfg = getRoomConfig(industry);
  const textbooksLinkVisible = industryShowsTextbooksLink(industry);

  const accent = getIndustryAccent(industry);
  const accentIcon = accent.icon;

  const [settings, setSettings] = useState<AcademySettings>(() => StorageService.getSettings() ?? ({} as AcademySettings));
  const [addressParts, setAddressParts] = useState<OrganizationAddressValue>(() => {
    const saved = StorageService.getSettings() ?? ({} as AcademySettings);
    const existing = (saved?.address || '').trim();
    return existing
      ? { ...EMPTY_ORGANIZATION_ADDRESS, roadAddress: existing }
      : EMPTY_ORGANIZATION_ADDRESS;
  });
  const latestStateRef = useRef({ settings, addressParts });
  latestStateRef.current = { settings, addressParts };

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isRoomsModalOpen, setIsRoomsModalOpen] = useState(false);
  const [draftSettings, setDraftSettings] = useState<AcademySettings>(settings);
  const [draftAddressParts, setDraftAddressParts] = useState<OrganizationAddressValue>(addressParts);
  const [draftBaseline, setDraftBaseline] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const orgId = org.currentOrganization?.id;
    if (!orgId) return;

    let cancelled = false;
    void (async () => {
      try {
        const loaded = await orgService.fetchOrganizationAddress(orgId);
        if (cancelled) return;
        const roadAddress = loaded.roadAddress.trim() || loaded.legacyAddress.trim() || '';
        const nextAddressParts = {
          roadAddress,
          addressDetail: loaded.addressDetail,
          postal: loaded.postal,
          sido: loaded.sido,
          sigungu: loaded.sigungu,
          dong: loaded.dong,
          jibun: loaded.jibun,
        };
        if (!roadAddress && !loaded.addressDetail && latestStateRef.current.settings.address) {
          return;
        }
        setAddressParts(nextAddressParts);
        if (roadAddress || loaded.addressDetail) {
          setSettings((prev) => ({
            ...prev,
            address:
              formatOrganizationAddress({
                roadAddress,
                addressDetail: loaded.addressDetail,
              }) ||
              loaded.legacyAddress ||
              prev.address,
          }));
        }
      } catch {
        // 로컬 설정 유지
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [org.currentOrganization?.id]);

  const rooms = getConfiguredRooms(settings);
  const draftRooms = getConfiguredRooms(draftSettings);
  const allowedKinds = Array.isArray(roomCfg?.allowedKinds) ? roomCfg.allowedKinds : ['classroom', 'practice'];

  const openProfileModal = () => {
    setDraftSettings(settings);
    setDraftAddressParts(addressParts);
    setDraftBaseline(JSON.stringify({ settings, addressParts }));
    setIsProfileModalOpen(true);
  };

  const openRoomsModal = () => {
    const initialRooms = getConfiguredRooms(settings);
    setDraftSettings({ ...settings, rooms: initialRooms });
    setDraftBaseline(JSON.stringify({ rooms: initialRooms }));
    setIsRoomsModalOpen(true);
  };

  const isProfileDirty =
    isProfileModalOpen &&
    Boolean(draftBaseline) &&
    JSON.stringify({ settings: draftSettings, addressParts: draftAddressParts }) !== draftBaseline;

  const isRoomsDirty =
    isRoomsModalOpen &&
    Boolean(draftBaseline) &&
    JSON.stringify({ rooms: draftRooms }) !== draftBaseline;

  const updateDraftRoom = (id: string, patch: { name?: string; kind?: AcademyRoomKind }) => {
    setDraftSettings((prev) => ({
      ...prev,
      rooms: getConfiguredRooms(prev).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const addDraftRoom = () => {
    setDraftSettings((prev) => {
      const current = getConfiguredRooms(prev);
      return {
        ...prev,
        rooms: [
          ...current,
          createRoom({
            name: `${roomCfg.defaultPrefix} ${current.length + 1}`,
            kind: roomCfg.defaultKind,
          }),
        ],
      };
    });
  };

  const removeDraftRoom = (id: string) => {
    setDraftSettings((prev) => ({
      ...prev,
      rooms: getConfiguredRooms(prev).filter((r) => r.id !== id),
    }));
  };

  const persistWorkplaceSettings = async (
    nextDraft: AcademySettings,
    nextAddr: OrganizationAddressValue,
    successMessage: string,
    onDone: () => void
  ) => {
    setIsSaving(true);
    try {
      const displayAddress = formatOrganizationAddress(nextAddr) || nextDraft.address || '';
      const configuredRooms = getConfiguredRooms(nextDraft);
      const nextSettings: AcademySettings = {
        ...nextDraft,
        address: displayAddress,
        rooms: configuredRooms,
      };

      if (org.currentOrganization) {
        await orgService.updateOrganization(org.currentOrganization.id, {
          name: nextSettings.name,
          addressParts: nextAddr,
          settings: buildWorkplaceSettingsSavePayload(nextSettings, {
            displayAddress,
            rooms: configuredRooms,
          }),
        });

        org.patchOrganization(org.currentOrganization.id, { name: nextSettings.name });
        await roomSyncService.syncRooms(org.currentOrganization.id, configuredRooms).catch(() => {});
        await org.refreshOrganizations();
      }

      StorageService.saveSettings(nextSettings);
      setSettings(nextSettings);
      setAddressParts(nextAddr);
      triggerRefresh();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('storage'));
      }
      showToast(successMessage, 'success');
      onDone();
    } catch (err) {
      showToast.error(err, '설정 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const displayAddress = formatOrganizationAddress(addressParts) || settings?.address || '';
  const sealUrl =
    (settings as { sealUrl?: string; stampImageUrl?: string })?.sealUrl ||
    (settings as { stampImageUrl?: string })?.stampImageUrl ||
    null;

  const [uiDensity, setUiDensity] = useUiDensity();

  return (
    <div className={cn(DESKTOP_CONTAINERS.content, 'space-y-6')}>
      {/* 1. 기본 정보 요약 카드 */}
      <SettingsCard
        className="sm:p-6"
        title={`${placeLabel} 기본 정보`}
        icon={<Building className={`w-4 h-4 ${accentIcon}`} />}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={openProfileModal}
          >
            수정
          </Button>
        }
      >
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/50 px-4">
          <InfoRow label={`${placeLabel}명`} value={settings?.name} />
          <InfoRow label={`${ownerLabel} 성명`} value={settings?.directorName} />
          <InfoRow label="대표 전화번호" value={settings?.phone} />
          <InfoRow label="사업자 등록번호" value={settings?.businessNumber} />
          <InfoRow label="소재지 주소" value={displayAddress} />
          <div className="flex items-center justify-between gap-2 py-2.5">
            <span className="text-xs font-semibold text-slate-500">{placeLabel} 직인(도장)</span>
            {sealUrl ? (
              <img
                src={sealUrl}
                alt={`${placeLabel} 직인`}
                className="w-10 h-10 object-contain rounded-lg border border-slate-200 bg-white p-1"
              />
            ) : (
              <span className="text-sm text-slate-400">미등록</span>
            )}
          </div>
        </div>
      </SettingsCard>

      {/* 화면 밀도 설정 */}
      <SettingsCard
        className="sm:p-6"
        title="화면 밀도"
        icon={<SlidersHorizontal className={`w-4 h-4 ${accentIcon}`} />}
        action={
          <SegmentedControl
            value={uiDensity}
            options={[
              { value: 'compact', label: '오밀조밀' },
              { value: 'comfortable', label: '여유롭게' },
            ]}
            onChange={(next) => {
              setUiDensity(next as UiDensity);
              showToast(
                next === 'compact'
                  ? '오밀조밀한 화면 밀도로 전환했습니다.'
                  : '여유로운 화면 밀도로 전환했습니다.',
                'success',
              );
            }}
            aria-label="화면 밀도 선택"
          />
        }
      >
        <p className="text-xs text-slate-500">
          데스크톱 화면의 헤더·사이드바·여백과 테이블 행 간격을 조절합니다.
        </p>
      </SettingsCard>

      {/* 2. 공간(강의실 · 연습실) 요약 카드 */}
      <SettingsCard
        className="sm:p-6"
        title={roomCfg.sectionTitle}
        icon={<DoorOpen className={`w-4 h-4 ${accentIcon}`} />}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={openRoomsModal}
          >
            관리
          </Button>
        }
      >
        <p className="text-xs text-slate-500 leading-relaxed">{roomCfg.sectionDescription}</p>
        {rooms.length === 0 ? (
          <AlertBanner variant="warning">
            등록된 실이 없습니다. 우측 상단 관리를 눌러 공간을 추가해 주세요.
          </AlertBanner>
        ) : (
          <div className="flex flex-wrap gap-2">
            {rooms.map((room) => (
              <span
                key={room.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-800"
              >
                <span>{room.name}</span>
                <span className="text-[11px] font-medium text-slate-500">
                  ({ROOM_KIND_LABEL[room.kind] ?? room.kind})
                </span>
              </span>
            ))}
          </div>
        )}
        {textbooksLinkVisible && (
          <button
            type="button"
            onClick={() => setActiveTab('textbooks')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 min-h-[44px] hover:underline"
          >
            <BookOpen className="w-4 h-4" />
            사용 교재는 교재 관리에서 등록
          </button>
        )}
      </SettingsCard>

      {/* 모달 1: 기본 정보 수정 */}
      <FormModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        title={`${placeLabel} 기본 정보 수정`}
        maxWidth="2xl"
        dirty={isProfileDirty}
        isSubmitting={isSaving}
        submitLabel="저장"
        onSubmit={() =>
          persistWorkplaceSettings(
            draftSettings,
            draftAddressParts,
            `${placeLabel} 기본 정보가 저장되었습니다.`,
            () => setIsProfileModalOpen(false)
          )
        }
      >
        <div className="p-4 sm:p-6 space-y-6">
          <OrganizationProfileFields
            name={draftSettings?.name || ''}
            directorName={draftSettings?.directorName || ''}
            phone={draftSettings?.phone || ''}
            businessNumber={draftSettings?.businessNumber || ''}
            addressParts={draftAddressParts}
            placeLabel={placeLabel}
            ownerLabel={ownerLabel}
            contactLabel={contactLabel}
            publicCode={org.currentOrganization?.public_code}
            onProfileChange={(patch) => setDraftSettings((prev) => ({ ...prev, ...patch }))}
            onAddressChange={(next) => {
              setDraftAddressParts(next);
              setDraftSettings((prev) => ({
                ...prev,
                address: formatOrganizationAddress(next) || prev.address,
              }));
            }}
          />

          <StoreSealSetting
            sealUrl={
              (draftSettings as { sealUrl?: string; stampImageUrl?: string })?.sealUrl ||
              (draftSettings as { stampImageUrl?: string })?.stampImageUrl ||
              null
            }
            disabled={isSaving}
            onChange={(nextUrl) =>
              setDraftSettings((prev) => ({
                ...prev,
                sealUrl: nextUrl || undefined,
                stampImageUrl: nextUrl || undefined,
              }))
            }
          />
        </div>
      </FormModal>

      {/* 모달 2: 공간 관리 */}
      <FormModal
        isOpen={isRoomsModalOpen}
        onClose={() => setIsRoomsModalOpen(false)}
        title={roomCfg.sectionTitle}
        maxWidth="lg"
        dirty={isRoomsDirty}
        isSubmitting={isSaving}
        submitLabel="저장"
        onSubmit={() =>
          persistWorkplaceSettings(
            draftSettings,
            addressParts,
            `${roomCfg.sectionTitle} 설정이 저장되었습니다.`,
            () => setIsRoomsModalOpen(false)
          )
        }
      >
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">{roomCfg.sectionDescription}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={addDraftRoom}
            >
              추가
            </Button>
          </div>
          {draftRooms.length === 0 ? (
            <AlertBanner variant="warning">
              등록된 실이 없습니다. 추가 버튼을 눌러 공간을 등록해 주세요.
            </AlertBanner>
          ) : (
            <ul className="space-y-2">
              {draftRooms.map((room) => (
                <li
                  key={room.id}
                  className="flex flex-col sm:flex-row gap-2 sm:items-center rounded-lg border border-slate-100 bg-slate-50/80 p-2.5"
                >
                  <input
                    type="text"
                    value={room.name}
                    onChange={(e) => updateDraftRoom(room.id, { name: e.target.value })}
                    className={`${FORM_CONTROL_CLASS} flex-1 min-h-[44px]`}
                    placeholder={roomCfg.placeholder}
                  />
                  <div className="sm:w-32">
                    <Select
                      value={room.kind}
                      onChange={(e) =>
                        updateDraftRoom(room.id, { kind: e.target.value as AcademyRoomKind })
                      }
                    >
                      {allowedKinds.includes('treatment') && (
                        <option value="treatment">{ROOM_KIND_LABEL.treatment}</option>
                      )}
                      {allowedKinds.includes('classroom') && (
                        <option value="classroom">{ROOM_KIND_LABEL.classroom}</option>
                      )}
                      {allowedKinds.includes('practice') && (
                        <option value="practice">{ROOM_KIND_LABEL.practice}</option>
                      )}
                    </Select>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDraftRoom(room.id)}
                    className="p-2.5 min-h-[44px] min-w-[44px] text-rose-500 hover:bg-rose-50 rounded-lg flex items-center justify-center"
                    aria-label={`${room.name} 삭제`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </FormModal>
    </div>
  );
};

/** @deprecated Use WorkplaceSettingsView */
export const AcademySettingsView: FC = WorkplaceSettingsView;

export default WorkplaceSettingsView;
