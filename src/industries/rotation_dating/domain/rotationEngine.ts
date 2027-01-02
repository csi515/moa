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

export interface RotationConflictItem {
  roundNo: number;
  maleAppId: string;
  femaleAppId: string;
  reason: string;
}

export interface RotationConflictStats {
  totalActiveSlots: number;
  baselineConflictCount: number;
  conflictCount: number;
  avoidedConflictCount: number;
  unavoidableConflictCount: number;
  /** 0..1 fraction of active slots free of acquaintance conflicts */
  avoidanceRate: number;
}

export interface RotationScheduleResult {
  totalRounds: number;
  slots: RotationSlot[];
  conflicts: RotationConflictItem[];
  conflictStats: RotationConflictStats;
}

export interface RotationScheduleOptions {
  /** Number of rounds to emit (defaults to max(males.length, females.length)) */
  requestedRounds?: number;
  /** Attempt deterministic conflict-minimizing seat order & round subset search (default true) */
  avoidConflicts?: boolean;
  /** Max deterministic swap iterations for conflict reduction (default 120) */
  maxSearchSteps?: number;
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

function buildConflictMatrix(
  males: readonly RotationParticipant[],
  females: readonly RotationParticipant[]
): {
  reasons: Map<string, string>;
  totalPossibleConflicts: number;
} {
  const reasons = new Map<string, string>();
  let totalPossibleConflicts = 0;
  for (const m of males) {
    for (const f of females) {
      const reason = detectAcquaintanceConflict(m, f);
      if (reason) {
        reasons.set(`${m.applicationId}:${f.applicationId}`, reason);
        totalPossibleConflicts += 1;
      }
    }
  }
  return { reasons, totalPossibleConflicts };
}

function buildFromOrdering(
  malesOrder: ReadonlyArray<RotationParticipant | null>,
  femalesOrder: ReadonlyArray<RotationParticipant | null>,
  slotCount: number,
  selectedShifts: readonly number[],
  reasons: ReadonlyMap<string, string>
): { slots: RotationSlot[]; conflicts: RotationConflictItem[]; activeCount: number } {
  const slots: RotationSlot[] = [];
  const conflicts: RotationConflictItem[] = [];
  const seenPairs = new Set<string>();
  let activeCount = 0;

  selectedShifts.forEach((shift, rIdx) => {
    const roundNo = rIdx + 1;
    for (let pos = 0; pos < slotCount; pos += 1) {
      const female = femalesOrder[pos] ?? null;
      const maleIdx = (pos + shift) % slotCount;
      const male = malesOrder[maleIdx] ?? null;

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
      activeCount += 1;

      const conflictReason = reasons.get(pairKey);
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
  });

  return { slots, conflicts, activeCount };
}

function pickBestShifts(
  malesOrder: ReadonlyArray<RotationParticipant | null>,
  femalesOrder: ReadonlyArray<RotationParticipant | null>,
  slotCount: number,
  totalRounds: number,
  reasons: ReadonlyMap<string, string>
): { shifts: number[]; conflictCount: number } {
  const scored: Array<{ shift: number; conflicts: number }> = [];
  for (let shift = 0; shift < slotCount; shift += 1) {
    let conflictCount = 0;
    for (let pos = 0; pos < slotCount; pos += 1) {
      const f = femalesOrder[pos];
      const m = malesOrder[(pos + shift) % slotCount];
      if (f && m && reasons.has(`${m.applicationId}:${f.applicationId}`)) {
        conflictCount += 1;
      }
    }
    scored.push({ shift, conflicts: conflictCount });
  }
  scored.sort((a, b) => a.conflicts - b.conflicts || a.shift - b.shift);
  const picked = scored.slice(0, totalRounds);
  const totalConflict = picked.reduce((acc, item) => acc + item.conflicts, 0);
  // Keep deterministic shift order for predictable table rotation feel
  picked.sort((a, b) => a.shift - b.shift);
  return { shifts: picked.map((p) => p.shift), conflictCount: totalConflict };
}

function padOrder(
  participants: readonly RotationParticipant[],
  slotCount: number
): Array<RotationParticipant | null> {
  const out: Array<RotationParticipant | null> = [...participants];
  while (out.length < slotCount) out.push(null);
  return out;
}

/**
 * 여성 고정 착석 · 남성 시계방향 이동 기반 로테이션 배정표를 생성합니다.
 * - 동일 이성 2회 이상 매칭을 방지합니다.
 * - 남녀 인원 불균형(결원/No-show) 시 잉여 인원에게 휴식 라운드(Bye)를 배정합니다.
 * - 부분 라운드(requestedRounds < 정원)에서는 결정론적 스왑 + 최적 라운드 선택으로
 *   동일 직장·차단 키워드 충돌을 자동 최소화합니다.
 */
export function generateRotationSchedule(
  males: RotationParticipant[],
  females: RotationParticipant[],
  requestedRoundsOrOptions?: number | RotationScheduleOptions
): RotationScheduleResult {
  if (males.length === 0 || females.length === 0) {
    return {
      totalRounds: 0,
      slots: [],
      conflicts: [],
      conflictStats: {
        totalActiveSlots: 0,
        baselineConflictCount: 0,
        conflictCount: 0,
        avoidedConflictCount: 0,
        unavoidableConflictCount: 0,
        avoidanceRate: 1,
      },
    };
  }

  const options: RotationScheduleOptions =
    typeof requestedRoundsOrOptions === 'number'
      ? { requestedRounds: requestedRoundsOrOptions }
      : (requestedRoundsOrOptions ?? {});

  const avoidConflicts = options.avoidConflicts ?? true;
  const maxSearchSteps = Math.max(0, options.maxSearchSteps ?? 120);

  const slotCount = Math.max(males.length, females.length);
  const totalRounds = Math.min(
    Math.max(1, options.requestedRounds ?? slotCount),
    slotCount
  );

  const { reasons, totalPossibleConflicts } = buildConflictMatrix(males, females);

  const baseMales = padOrder(males, slotCount);
  const baseFemales = padOrder(females, slotCount);
  const baseShifts = Array.from({ length: totalRounds }, (_, i) => i);
  const baseline = buildFromOrdering(baseMales, baseFemales, slotCount, baseShifts, reasons);

  let bestMales = baseMales;
  let bestFemales = baseFemales;
  let bestShifts = baseShifts;
  let bestConflictCount = baseline.conflicts.length;

  // When running fewer rounds than full round-robin, deterministically search for
  // male/female seat orders and round subsets that minimize acquaintance conflicts.
  if (avoidConflicts && totalRounds < slotCount && totalPossibleConflicts > 0 && bestConflictCount > 0) {
    const initialBest = pickBestShifts(bestMales, bestFemales, slotCount, totalRounds, reasons);
    if (initialBest.conflictCount < bestConflictCount) {
      bestShifts = initialBest.shifts;
      bestConflictCount = initialBest.conflictCount;
    }

    let steps = 0;
    outer: for (let i = 0; i < slotCount && bestConflictCount > 0; i += 1) {
      for (let j = i + 1; j < slotCount && bestConflictCount > 0; j += 1) {
        if (steps >= maxSearchSteps) break outer;
        steps += 1;

        const candMales = [...bestMales];
        [candMales[i], candMales[j]] = [candMales[j], candMales[i]];
        const mEval = pickBestShifts(candMales, bestFemales, slotCount, totalRounds, reasons);
        if (mEval.conflictCount < bestConflictCount) {
          bestMales = candMales;
          bestShifts = mEval.shifts;
          bestConflictCount = mEval.conflictCount;
          if (bestConflictCount === 0) break outer;
        }

        if (steps >= maxSearchSteps) break outer;
        steps += 1;

        const candFemales = [...bestFemales];
        [candFemales[i], candFemales[j]] = [candFemales[j], candFemales[i]];
        const fEval = pickBestShifts(bestMales, candFemales, slotCount, totalRounds, reasons);
        if (fEval.conflictCount < bestConflictCount) {
          bestFemales = candFemales;
          bestShifts = fEval.shifts;
          bestConflictCount = fEval.conflictCount;
          if (bestConflictCount === 0) break outer;
        }
      }
    }
  }

  const finalResult =
    bestMales === baseMales && bestFemales === baseFemales && bestShifts === baseShifts
      ? baseline
      : buildFromOrdering(bestMales, bestFemales, slotCount, bestShifts, reasons);

  const unavoidableConflictCount = totalRounds === slotCount ? finalResult.conflicts.length : 0;
  const avoidedConflictCount = Math.max(0, baseline.conflicts.length - finalResult.conflicts.length);
  const avoidanceRate =
    finalResult.activeCount === 0
      ? 1
      : Number(((finalResult.activeCount - finalResult.conflicts.length) / finalResult.activeCount).toFixed(4));

  return {
    totalRounds,
    slots: finalResult.slots,
    conflicts: finalResult.conflicts,
    conflictStats: {
      totalActiveSlots: finalResult.activeCount,
      baselineConflictCount: baseline.conflicts.length,
      conflictCount: finalResult.conflicts.length,
      avoidedConflictCount,
      unavoidableConflictCount,
      avoidanceRate,
    },
  };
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
