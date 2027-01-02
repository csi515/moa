import { useEffect, useMemo, useState, type FC, type FormEvent } from 'react';
import { ArrowLeft, Coins, Save } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { usePermissions } from '@/core/auth/usePermissions';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import { settingsStorage } from '@/services/storage/settingsStorage';
import { PageHeader } from '@/shared/components';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { cn } from '@/shared/lib/utils';
import { useAsyncLock } from '@/shared/hooks';
import {
  Button,
  FORM_ACTION_BUTTON_CLASS,
  FormField,
  FORM_CONTROL_CLASS,
  SettingsCard,
  ToggleSwitch,
} from '@/shared/components/ui';
import {
  exampleEarnPoints,
  getRetailPointsSettings,
  POINT_WON_VALUE,
  POINTS_EARN_RATE_MAX,
  POINTS_EARN_RATE_MIN,
  POINTS_EARN_RATE_STEP,
  validateRetailPointsSettings,
  withRetailPointsSettings,
} from '../../points/pointsSettings';
import { RETAIL_POINTS_COPY as COPY } from './retailPointsCopy';

interface Props {
  onBack: () => void;
}

export const RetailPointsSettingsView: FC<Props> = ({ onBack }) => {
  const { showToast, triggerRefresh } = useApp();
  const { isOwner, isAdmin } = usePermissions();
  const org = useOrganization();
  const canEdit = isOwner || isAdmin;

  const initial = getRetailPointsSettings(settingsStorage.getSettings());
  const [enabled, setEnabled] = useState(initial.enabled);
  const [earnEnabled, setEarnEnabled] = useState(initial.earnEnabled);
  const [rateText, setRateText] = useState(String(initial.earnRatePercent));
  const { withLock, isLocked: saving } = useAsyncLock();

  useEffect(() => {
    const next = getRetailPointsSettings(settingsStorage.getSettings());
    setEnabled(next.enabled);
    setEarnEnabled(next.earnEnabled);
    setRateText(String(next.earnRatePercent));
  }, [org.currentOrganization?.id]);

  const rateNumber = Number(rateText);
  const examplePoints = useMemo(
    () => exampleEarnPoints(10000, Number.isFinite(rateNumber) ? rateNumber : 0),
    [rateNumber]
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit || saving) return;
    if (!org.currentOrganization?.id) {
      showToast(COPY.noOrg, 'error');
      return;
    }

    const draft = {
      enabled,
      earnEnabled: enabled ? earnEnabled : false,
      earnRatePercent: rateText.trim() === '' ? Number.NaN : Number(rateText),
    };
    const error = validateRetailPointsSettings(draft);
    if (error) {
      showToast(error, 'error');
      return;
    }

    const orgId = org.currentOrganization.id;
    await withLock(async () => {
      try {
        if (!isSupabaseConfigured()) {
          throw new Error('Supabase 연결이 필요합니다.');
        }
        const { data, error: rpcError } = await getCoreClient().rpc(
          'update_org_points_policy_settings',
          {
            p_organization_id: orgId,
            p_enabled: draft.enabled,
            p_earn_enabled: draft.earnEnabled,
            p_earn_rate_percent: draft.earnRatePercent,
          }
        );
        if (rpcError) throw rpcError;

        const savedObj =
          data && typeof data === 'object' && !Array.isArray(data)
            ? (data as Record<string, unknown>)
            : {};
        const confirmed = {
          enabled: typeof savedObj.enabled === 'boolean' ? savedObj.enabled : draft.enabled,
          earnEnabled:
            typeof savedObj.earnEnabled === 'boolean'
              ? savedObj.earnEnabled
              : draft.earnEnabled,
          earnRatePercent:
            savedObj.earnRatePercent != null
              ? Number(savedObj.earnRatePercent)
              : draft.earnRatePercent,
        };

        // 서버 원자적 RPC 성공 후에만 로컬 캐시 동기화 (이중 소스 오염 방지)
        const next = withRetailPointsSettings(settingsStorage.getSettings(), confirmed);
        settingsStorage.saveSettings(next);

        setEnabled(confirmed.enabled);
        setEarnEnabled(confirmed.earnEnabled);
        setRateText(String(confirmed.earnRatePercent));
        triggerRefresh();
        showToast(COPY.saved, 'success');
      } catch (err) {
        showToast.error(err, COPY.saveError);
      }
    });
  };

  return (
    <div className={cn(DESKTOP_CONTAINERS.content, 'space-y-4 pb-8')}>
      <PageHeader
        density="compact"
        icon={<Coins className="w-5 h-5" />}
        iconClassName="text-teal-600"
        title={COPY.pointsTitle}
        description={COPY.pointsDescription}
        actions={
          <Button type="button" variant="ghost" size="default" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
            {COPY.back}
          </Button>
        }
      />

      <form onSubmit={handleSave} className="space-y-4">
        <SettingsCard title="기본">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700">{COPY.useLabel}</p>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  {COPY.useHint}
                </p>
              </div>
              <ToggleSwitch
                enabled={enabled}
                onChange={(next) => {
                  setEnabled(next);
                  if (!next) setEarnEnabled(false);
                }}
                ariaLabel={COPY.useLabel}
                activeClassName="bg-teal-600"
                disabled={!canEdit}
              />
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700">{COPY.earnLabel}</p>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  {COPY.earnHint}
                </p>
              </div>
              <ToggleSwitch
                enabled={earnEnabled}
                onChange={setEarnEnabled}
                ariaLabel={COPY.earnLabel}
                activeClassName="bg-teal-600"
                disabled={!canEdit || !enabled}
              />
            </div>
          </div>
        </SettingsCard>

        <SettingsCard title="적립률">
          <FormField label={COPY.rateLabel} required>
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="decimal"
                min={POINTS_EARN_RATE_MIN}
                max={POINTS_EARN_RATE_MAX}
                step={POINTS_EARN_RATE_STEP}
                value={rateText}
                disabled={!canEdit || !enabled || !earnEnabled}
                onChange={(e) => setRateText(e.target.value)}
                className={`${FORM_CONTROL_CLASS} min-h-[44px] max-w-[140px]`}
              />
              <span className="text-sm font-bold text-slate-700">{COPY.rateUnit}</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {COPY.rateHint(POINTS_EARN_RATE_MIN, POINTS_EARN_RATE_MAX)}
            </p>
          </FormField>

          <p className="text-xs font-semibold text-slate-600 mt-3">
            {COPY.pointValue}
            {POINT_WON_VALUE === 1 ? '' : ` (${POINT_WON_VALUE}원)`}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {COPY.example(Number.isFinite(rateNumber) ? rateNumber : 0, examplePoints)}
          </p>
        </SettingsCard>

        {!canEdit && <p className="text-[11px] text-amber-700">{COPY.needAdmin}</p>}

        {canEdit && (
          <Button
            type="submit"
            variant="primary"
            size="touch"
            className={FORM_ACTION_BUTTON_CLASS}
            disabled={saving}
            isLoading={saving}
            leftIcon={<Save className="w-4 h-4" />}
          >
            {COPY.save}
          </Button>
        )}
      </form>
    </div>
  );
};
