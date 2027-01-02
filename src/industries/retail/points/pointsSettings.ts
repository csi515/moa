import type { AcademySettings } from '@/core/organizations/settingsTypes';
import {
  POINTS_EARN_RATE_DEFAULT,
  POINTS_EARN_RATE_MAX,
  POINTS_EARN_RATE_MIN,
  POINTS_EARN_RATE_STEP,
  POINTS_EARN_ROUNDING,
  POINT_WON_VALUE,
  clampPointsEarnRate,
  computeRewardPoints,
  normalizePointsPolicySettings,
  readPointsPolicySettings,
  validatePointsPolicySettings,
  type PointsPolicySettings,
} from '@/shared/loyalty/pointsPolicySettings';

export {
  POINT_WON_VALUE,
  POINTS_EARN_RATE_MIN,
  POINTS_EARN_RATE_MAX,
  POINTS_EARN_RATE_STEP,
  POINTS_EARN_RATE_DEFAULT,
  POINTS_EARN_ROUNDING,
};

export const computeEarnPoints = computeRewardPoints;

export type RetailPointsSettings = PointsPolicySettings;

export const DEFAULT_RETAIL_POINTS_SETTINGS: RetailPointsSettings = {
  enabled: false,
  earnEnabled: false,
  earnRatePercent: POINTS_EARN_RATE_DEFAULT,
};

export function getRetailPointsSettings(
  settings: AcademySettings | null | undefined
): RetailPointsSettings {
  return readPointsPolicySettings(settings);
}

export function withRetailPointsSettings(
  settings: AcademySettings,
  points: RetailPointsSettings
): AcademySettings {
  const normalized = normalizePointsPolicySettings(points);
  return {
    ...settings,
    features: {
      ...settings.features,
      points: {
        enabled: normalized.enabled,
        earnEnabled: normalized.enabled ? normalized.earnEnabled : false,
        earnRatePercent: normalized.earnRatePercent,
      },
    },
  };
}

/** 적립률 반올림(소수 1자리) + min/max */
export function clampEarnRate(value: number): number {
  return clampPointsEarnRate(value, POINTS_EARN_RATE_DEFAULT);
}

export function normalizeRetailPointsSettings(
  input: Partial<RetailPointsSettings>
): RetailPointsSettings {
  return normalizePointsPolicySettings(input);
}

/**
 * 폼 검증. 통과 시 null, 실패 시 메시지.
 */
export function validateRetailPointsSettings(
  input: Partial<RetailPointsSettings>
): string | null {
  return validatePointsPolicySettings(input);
}

/** 예시: 10,000원 × 1% = 100P (표시용) */
export function exampleEarnPoints(amountWon: number, ratePercent: number): number {
  return computeRewardPoints(amountWon, ratePercent);
}
