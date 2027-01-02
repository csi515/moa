/**
 * Shared industry-agnostic points / reward policy settings helper.
 * Promoted from src/industries/retail/points/pointsSettings.ts so retail,
 * rotation_dating (rejoin/referral rewards), beauty, and studios reuse one SSOT.
 */

export const POINT_WON_VALUE = 1;
export const POINTS_EARN_ROUNDING = 'floor' as const;
export const POINTS_EARN_RATE_MIN = 0;
export const POINTS_EARN_RATE_MAX = 100;
export const POINTS_EARN_RATE_STEP = 0.1;
export const POINTS_EARN_RATE_DEFAULT = 1;

export interface PointsPolicySettings {
  /** 포인트 사용 활성화 */
  enabled: boolean;
  /** 포인트 적립 활성화 */
  earnEnabled: boolean;
  /** 기본 적립률(%) */
  earnRatePercent: number;
}

export const DEFAULT_POINTS_POLICY_SETTINGS: PointsPolicySettings = {
  enabled: false,
  earnEnabled: false,
  earnRatePercent: POINTS_EARN_RATE_DEFAULT,
};

export function clampPointsEarnRate(value: number, fallback = POINTS_EARN_RATE_DEFAULT): number {
  if (!Number.isFinite(value)) return fallback;
  const rounded = Math.round(value * 10) / 10;
  return Math.min(POINTS_EARN_RATE_MAX, Math.max(POINTS_EARN_RATE_MIN, rounded));
}

export function computeRewardPoints(eligibleAmountWon: number, ratePercent: number): number {
  const amount = Math.max(0, Number(eligibleAmountWon));
  const rate = clampPointsEarnRate(Number(ratePercent), 0);
  if (!Number.isFinite(amount) || !Number.isFinite(rate) || rate <= 0 || amount <= 0) {
    return 0;
  }
  return Math.floor((amount * rate) / 100);
}

export function normalizePointsPolicySettings(
  input: Partial<PointsPolicySettings>
): PointsPolicySettings {
  const enabled = input.enabled === true;
  const earnEnabled = enabled && input.earnEnabled === true;
  return {
    enabled,
    earnEnabled,
    earnRatePercent: clampPointsEarnRate(
      input.earnRatePercent == null ? POINTS_EARN_RATE_DEFAULT : Number(input.earnRatePercent)
    ),
  };
}

/** Validate points policy settings. Returns null on success or Korean error message. */
export function validatePointsPolicySettings(
  input: Partial<PointsPolicySettings>
): string | null {
  if (input.earnRatePercent == null || Number.isNaN(Number(input.earnRatePercent))) {
    return '적립률을 입력해 주세요.';
  }
  const rate = Number(input.earnRatePercent);
  if (!Number.isFinite(rate)) {
    return '적립률은 숫자여야 합니다.';
  }
  if (rate < POINTS_EARN_RATE_MIN || rate > POINTS_EARN_RATE_MAX) {
    return `적립률은 ${POINTS_EARN_RATE_MIN}% ~ ${POINTS_EARN_RATE_MAX}% 사이여야 합니다.`;
  }
  if (Math.round(rate * 10) / 10 !== rate) {
    return '적립률은 소수 첫째 자리까지만 입력할 수 있습니다.';
  }
  return null;
}

/** Read `settings.features.points` safely from any organization settings object. */
export function readPointsPolicySettings(rawSettings: unknown): PointsPolicySettings {
  const root =
    rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings)
      ? (rawSettings as Record<string, unknown>)
      : {};
  const features =
    root.features && typeof root.features === 'object' && !Array.isArray(root.features)
      ? (root.features as Record<string, unknown>)
      : {};
  const points =
    features.points && typeof features.points === 'object' && !Array.isArray(features.points)
      ? (features.points as Record<string, unknown>)
      : {};
  const rate = Number(points.earnRatePercent);
  return {
    enabled: points.enabled === true,
    earnEnabled: points.earnEnabled === true,
    earnRatePercent: Number.isFinite(rate)
      ? clampPointsEarnRate(rate)
      : POINTS_EARN_RATE_DEFAULT,
  };
}
