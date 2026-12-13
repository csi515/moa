/**
 * capability 踰덈뱾 list 寃쎈줈(URL 泥??멸렇癒쇳듃) ??湲곗〈 capability ?붾㈃.
 * App.tsx CAPABILITY_ROUTE_PATHS ??IndustryAppRouter ??GenericIndustryShell ??쑝濡??곌껐?쒕떎.
 * ??UI瑜?留뚮뱾吏 ?딄퀬 媛?capability媛 export?섎뒗 湲곗〈 ?붾㈃留??곌껐?쒕떎.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export interface CapabilityListView {
  capability: string;
  exportName: string;
  View: LazyExoticComponent<ComponentType>;
}

const views: Record<string, LazyExoticComponent<ComponentType>> = {};
function view(capability: string, name: string, loader: () => Promise<Record<string, unknown>>) {
  const key = `${capability}:${name}`;
  views[key] ??= lazy(() => loader().then((m) => ({ default: m[name] as ComponentType })));
  return { capability, exportName: name, View: views[key] };
}

export const CAPABILITY_LIST_VIEWS: Record<string, CapabilityListView> = {
  'pos-reconciliations': view('daily_pos_reconciliation', 'PosReconciliationListPage', () => import('@/capabilities/daily_pos_reconciliation')),
  'rfid-cards': view('lost_card_rfid', 'LostCardListPage', () => import('@/capabilities/lost_card_rfid')),
  'valet-custody': view('valet_key_custody', 'ValetKeyListPage', () => import('@/capabilities/valet_key_custody')),
  'coatroom-baggage': view('coatroom_baggage', 'CoatroomListPage', () => import('@/capabilities/coatroom_baggage')),
  'locker-overrides': view('locker_emergency_override', 'LockerOverrideListPage', () => import('@/capabilities/locker_emergency_override')),
  'sound-broadcasts': view('sound_broadcast_schedule', 'SoundBroadcastListPage', () => import('@/capabilities/sound_broadcast_schedule')),
  'certificates': view('certificate_issuance', 'CertificateListPage', () => import('@/capabilities/certificate_issuance')),
  'blacklist-guard': view('customer_blacklist_guard', 'BlacklistGuardListPage', () => import('@/capabilities/customer_blacklist_guard')),
  'access-keys': view('key_access_control', 'KeyAccessListPage', () => import('@/capabilities/key_access_control')),
  'consumable-dispenser': view('consumable_dispenser', 'ConsumableDispenserListPage', () => import('@/capabilities/consumable_dispenser')),
  'uniform-gear': view('uniform_safety_gear', 'UniformGearListPage', () => import('@/capabilities/uniform_safety_gear')),
  'petty-cash': view('petty_cash_expense', 'PettyCashListPage', () => import('@/capabilities/petty_cash_expense')),
  'warranty-claims': view('service_warranty_claim', 'WarrantyClaimListPage', () => import('@/capabilities/service_warranty_claim')),
  'custom-orders': view('custom_order_craft', 'CustomOrderListPage', () => import('@/capabilities/custom_order_craft')),
  'art-exhibitions': view('exhibition_art_curation', 'ExhibitionCurationListPage', () => import('@/capabilities/exhibition_art_curation')),
  'vip-profiles': view('vip_concierge_preference', 'VipConciergeListPage', () => import('@/capabilities/vip_concierge_preference')),
  'study-groups': view('study_group_study_hall', 'StudyGroupListPage', () => import('@/capabilities/study_group_study_hall')),
  'mentoring-pairs': view('mentor_mentee_match', 'MentorMenteeListPage', () => import('@/capabilities/mentor_mentee_match')),
  'pl-cashflows': view('simple_pl_cashflow', 'SimplePlCashflowListPage', () => import('@/capabilities/simple_pl_cashflow')),
  'baby-food': view('baby_food_coop', 'BabyFoodCoopManagementView', () => import('@/capabilities/baby_food_coop')),
  'baby-food/settlement': view('baby_food_coop', 'BabyFoodCoopManagementView', () => import('@/capabilities/baby_food_coop')),
};
