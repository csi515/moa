export interface RotationParticipant {
  applicationId: string;
  seatCode: string;
  name: string;
  gender: 'M' | 'F';
  companyName?: string | null;
  blockedKeywords?: string[];
}

export interface RotationSlot {
  roundNo: number;
  tableNo: number | null;
  maleAppId: string | null;
  femaleAppId: string | null;
  isBye: boolean;
  conflictReason?: string;
}

export interface RotationScheduleResult {
  totalRounds: number;
  slots: RotationSlot[];
  conflicts: Array<{
    roundNo: number;
    maleAppId: string;
    femaleAppId: string;
    reason: string;
  }>;
}

function normalizeToken(value?: string | null): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, '');
}

/** 두 참가자 간 동일 직장 또는 차단 키워드 충돌 여부를 판정합니다. */
export function detectAcquaintanceConflict(
  male: RotationParticipant,
  female: RotationParticipant
): string | null {
  const mComp = normalizeToken(male.companyName);
  const fComp = normalizeToken(female.companyName);
  if (mComp && fComp && mComp === fComp) {
    return `동일 직장(${male.companyName?.trim()})`;
  }

  const mKeywords = (male.blockedKeywords ?? []).map(normalizeToken).filter(Boolean);
  const fKeywords = (female.blockedKeywords ?? []).map(normalizeToken).filter(Boolean);
  const fText = `${normalizeToken(female.name)} ${fComp}`;
  const mText = `${normalizeToken(male.name)} ${mComp}`;

  for (const kw of mKeywords) {
    if (fText.includes(kw)) return `차단 키워드(${kw})`;
  }
  for (const kw of fKeywords) {
    if (mText.includes(kw)) return `차단 키워드(${kw})`;
  }
  return null;
}

/**
 * 여성 고정 착석 · 남성 시계방향 이동 기반 로테이션 배정표를 생성합니다.
 * - 동일 이성 2회 이상 매칭을 방지합니다.
 * - 남녀 인원 불균형(결원/No-show) 시 잉여 인원에게 휴식 라운드(Bye)를 배정합니다.
 * - 동일 직장 또는 차단 키워드 충돌이 감지되면 conflictReason으로 경고합니다.
 */
export function generateRotationSchedule(
  males: RotationParticipant[],
  females: RotationParticipant[],
  requestedRounds?: number
): RotationScheduleResult {
  if (males.length === 0 || females.length === 0) {
    return { totalRounds: 0, slots: [], conflicts: [] };
  }

  const slotCount = Math.max(males.length, females.length);
  const maxUniqueRounds = slotCount;
  const totalRounds = Math.min(requestedRounds ?? maxUniqueRounds, maxUniqueRounds);

  const slots: RotationSlot[] = [];
  const conflicts: RotationScheduleResult['conflicts'] = [];
  const seenPairs = new Set<string>();

  for (let r = 0; r < totalRounds; r += 1) {
    const roundNo = r + 1;
    for (let pos = 0; pos < slotCount; pos += 1) {
      const female = females[pos] ?? null;
      const maleIdx = (pos + r) % slotCount;
      const male = males[maleIdx] ?? null;

      if (!male && !female) continue;

      if (!male || !female) {
        slots.push({
          roundNo,
          tableNo: null,
          maleAppId: male?.applicationId ?? null,
          femaleAppId: female?.applicationId ?? null,
          isBye: true,
        });
        continue;
      }

      const pairKey = `${male.applicationId}:${female.applicationId}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const conflictReason = detectAcquaintanceConflict(male, female) ?? undefined;
      if (conflictReason) {
        conflicts.push({
          roundNo,
          maleAppId: male.applicationId,
          femaleAppId: female.applicationId,
          reason: conflictReason,
        });
      }

      slots.push({
        roundNo,
        tableNo: pos + 1,
        maleAppId: male.applicationId,
        femaleAppId: female.applicationId,
        isBye: false,
        conflictReason,
      });
    }
  }

  return { totalRounds, slots, conflicts };
}

export interface EventProfitLossInput {
  confirmedCount: number;
  ticketPrice: number;
  venueRentalFee: number;
  snackCostPerPerson: number;
}

export interface EventProfitLossSummary {
  grossRevenue: number;
  venueRentalFee: number;
  snackTotalCost: number;
  netProfit: number;
}

/** 제휴 라운지 대관료·다과비 연동 회차별 P&L 순수익을 계산합니다. */
export function calculateEventProfitLoss(input: EventProfitLossInput): EventProfitLossSummary {
  const count = Math.max(0, input.confirmedCount);
  const grossRevenue = count * Math.max(0, input.ticketPrice);
  const venueRentalFee = Math.max(0, input.venueRentalFee);
  const snackTotalCost = count * Math.max(0, input.snackCostPerPerson);
  const netProfit = grossRevenue - venueRentalFee - snackTotalCost;

  return {
    grossRevenue,
    venueRentalFee,
    snackTotalCost,
    netProfit,
  };
}
