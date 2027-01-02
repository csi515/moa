import { getCoreClient, supabase } from '@/lib/supabase/client';
import type { Json } from '@/lib/supabase/database.types';
import {
  buildAcceptAttribute,
  DEFAULT_DOCUMENT_MAX_BYTES,
  DOCUMENT_UPLOAD_ALLOWED_MIMES,
  validateUploadFile,
} from '@/shared/storage/uploadValidation';

export interface PublicDatingEventItem {
  id: string;
  title: string;
  theme: string | null;
  event_date: string;
  max_male: number;
  max_female: number;
  male_confirmed: number;
  female_confirmed: number;
  price: number;
  status: 'recruiting' | 'ongoing' | 'voting' | string;
  reveal_at: string;
  venue_name: string | null;
  venue_region: string | null;
}

export interface SubmitDatingApplicationInput {
  organizationId: string;
  eventId: string;
  name: string;
  gender: 'M' | 'F';
  birthYear: number;
  phone: string;
  contactId: string;
  jobTitle?: string;
  companyName?: string;
  verifyDocUrl?: string;
  blockedKeywords?: string[];
}

export interface DatingParticipantMemo {
  target_app_id: string;
  rating: number | null;
  note: string | null;
  updated_at: string;
}

export interface DatingParticipantCandidate {
  app_id: string;
  seat_code: string | null;
  gender: 'M' | 'F';
  birth_year: number;
  job_title: string | null;
}

export interface DatingParticipantVote {
  target_app_id: string;
  rank: number;
  message: string | null;
}

export const DATING_VERIFY_DOC_MAX_BYTES = DEFAULT_DOCUMENT_MAX_BYTES;
export const DATING_VERIFY_DOC_ALLOWED_MIMES = DOCUMENT_UPLOAD_ALLOWED_MIMES;
export const DATING_VERIFY_DOC_ACCEPT = buildAcceptAttribute(DATING_VERIFY_DOC_ALLOWED_MIMES);

export function validateDatingVerifyDocFile(file: { type: string; size: number }): string | null {
  return validateUploadFile(file, {
    allowedMimes: DATING_VERIFY_DOC_ALLOWED_MIMES,
    maxBytes: DATING_VERIFY_DOC_MAX_BYTES,
    unsupportedMimeMessage: 'JPG, PNG, WebP 이미지 또는 PDF 파일만 업로드할 수 있습니다.',
  });
}

export interface DatingParticipantBoard {
  application: {
    id: string;
    status: string;
    seat_code: string | null;
    gender: 'M' | 'F';
    name?: string;
    has_verify_doc: boolean;
    verify_status: string;
    verify_note: string | null;
    has_submitted_nps: boolean;
  };
  event: {
    id: string;
    title: string;
    event_date: string;
    status: string;
    current_round: number;
    round_ends_at: string | null;
    reveal_at: string;
    price: number;
    nps_campaign_id: string | null;
    bank_info: string | null;
    venue_name: string | null;
    venue_address: string | null;
  };
  current_assignment: {
    round_no: number;
    table_no: number | null;
    is_bye: boolean;
    partner_app_id: string | null;
    partner_seat_code: string | null;
  } | null;
  memos: DatingParticipantMemo[];
  candidates: DatingParticipantCandidate[];
  my_votes: DatingParticipantVote[];
}

export interface DatingMatchResultItem {
  target_app_id: string;
  seat_code: string | null;
  name: string;
  job_title: string | null;
  contact_id: string | null;
  message: string | null;
}

export interface DatingMatchResultsPublic {
  revealed: boolean;
  reveal_at: string;
  matches: DatingMatchResultItem[];
}

export interface DatingLiveStatePayload {
  status?: string;
  current_round?: number;
  round_ends_at?: string | null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function getDatingLiveChannelName(eventId: string): string {
  return `dating-live:${eventId}`;
}

/**
 * Broadcast minimal live round/timer update from the MC console to public participants.
 * Never includes bank_info, price, or participant PII.
 */
export async function broadcastDatingLiveState(
  eventId: string,
  payload: DatingLiveStatePayload
): Promise<void> {
  try {
    const channel = supabase.channel(getDatingLiveChannelName(eventId));
    await channel.send({
      type: 'broadcast',
      event: 'live_state',
      payload,
    });
    await supabase.removeChannel(channel);
  } catch {
    // Non-fatal: participants also refresh via token-scoped RPC polling
  }
}

export async function fetchPublicDatingEventsWithPolicy(
  organizationId: string
): Promise<{ events: PublicDatingEventItem[]; docRetentionDays: number }> {
  const { data, error } = await getCoreClient().rpc('get_public_dating_events', {
    p_organization_id: organizationId,
  });
  if (error) throw error;
  const obj = asRecord(data);
  const rawDays = Number(obj.doc_retention_days ?? 30);
  const docRetentionDays = Number.isFinite(rawDays) ? Math.min(365, Math.max(7, Math.round(rawDays))) : 30;
  const raw = Array.isArray(obj.events) ? obj.events : [];
  const events = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((e) => ({
      id: String(e.id ?? ''),
      title: String(e.title ?? ''),
      theme: typeof e.theme === 'string' ? e.theme : null,
      event_date: String(e.event_date ?? ''),
      max_male: Number(e.max_male ?? 0),
      max_female: Number(e.max_female ?? 0),
      male_confirmed: Number(e.male_confirmed ?? 0),
      female_confirmed: Number(e.female_confirmed ?? 0),
      price: Number(e.price ?? 0),
      status: String(e.status ?? 'recruiting'),
      reveal_at: String(e.reveal_at ?? ''),
      venue_name: typeof e.venue_name === 'string' ? e.venue_name : null,
      venue_region: typeof e.venue_region === 'string' ? e.venue_region : null,
    }));
  return { events, docRetentionDays };
}

export async function fetchPublicDatingEvents(
  organizationId: string
): Promise<PublicDatingEventItem[]> {
  const res = await fetchPublicDatingEventsWithPolicy(organizationId);
  return res.events;
}

export async function submitPublicDatingApplication(
  input: SubmitDatingApplicationInput
): Promise<{
  success: boolean;
  application_id?: string;
  access_token?: string;
  status?: string;
  error?: string;
}> {
  const { data, error } = await getCoreClient().rpc('submit_dating_application', {
    p_organization_id: input.organizationId,
    p_event_id: input.eventId,
    p_name: input.name.trim(),
    p_gender: input.gender,
    p_birth_year: input.birthYear,
    p_phone: input.phone.trim(),
    p_contact_id: input.contactId.trim(),
    p_job_title: input.jobTitle?.trim() || null,
    p_company_name: input.companyName?.trim() || null,
    p_verify_doc_url: input.verifyDocUrl?.trim() || null,
    p_blocked_keywords: input.blockedKeywords ?? [],
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    application_id: typeof obj.application_id === 'string' ? obj.application_id : undefined,
    access_token: typeof obj.access_token === 'string' ? obj.access_token : undefined,
    status: typeof obj.status === 'string' ? obj.status : undefined,
    error: typeof obj.error === 'string' ? obj.error : undefined,
  };
}

export async function fetchDatingParticipantBoard(
  accessToken: string
): Promise<{ success: boolean; board?: DatingParticipantBoard; error?: string }> {
  const { data, error } = await getCoreClient().rpc('get_dating_participant_board', {
    p_access_token: accessToken.trim(),
  });
  if (error) throw error;
  const obj = asRecord(data);
  if (!obj.success) {
    return { success: false, error: typeof obj.error === 'string' ? obj.error : 'INVALID_TOKEN' };
  }
  const app = asRecord(obj.application);
  const ev = asRecord(obj.event);
  const assignRaw = obj.current_assignment;
  const assign = assignRaw && typeof assignRaw === 'object' ? asRecord(assignRaw) : null;
  const memos = (Array.isArray(obj.memos) ? obj.memos : [])
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m) => ({
      target_app_id: String(m.target_app_id ?? ''),
      rating: m.rating == null ? null : Number(m.rating),
      note: typeof m.note === 'string' ? m.note : null,
      updated_at: String(m.updated_at ?? ''),
    }));
  const candidates = (Array.isArray(obj.candidates) ? obj.candidates : [])
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .map((c) => ({
      app_id: String(c.app_id ?? ''),
      seat_code: typeof c.seat_code === 'string' ? c.seat_code : null,
      gender: (c.gender === 'F' ? 'F' : 'M') as 'M' | 'F',
      birth_year: Number(c.birth_year ?? 0),
      job_title: typeof c.job_title === 'string' ? c.job_title : null,
    }));
  const myVotes = (Array.isArray(obj.my_votes) ? obj.my_votes : [])
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
    .map((v) => ({
      target_app_id: String(v.target_app_id ?? ''),
      rank: Number(v.rank ?? 1),
      message: typeof v.message === 'string' ? v.message : null,
    }));

  return {
    success: true,
    board: {
      application: {
        id: String(app.id ?? ''),
        status: String(app.status ?? 'pending'),
        seat_code: typeof app.seat_code === 'string' ? app.seat_code : null,
        gender: app.gender === 'F' ? 'F' : 'M',
        name: typeof app.name === 'string' ? app.name : undefined,
        has_verify_doc: Boolean(app.has_verify_doc),
        verify_status: typeof app.verify_status === 'string' ? app.verify_status : 'pending',
        verify_note: typeof app.verify_note === 'string' ? app.verify_note : null,
        has_submitted_nps: Boolean(app.has_submitted_nps),
      },
      event: {
        id: String(ev.id ?? ''),
        title: String(ev.title ?? ''),
        event_date: String(ev.event_date ?? ''),
        status: String(ev.status ?? 'recruiting'),
        current_round: Number(ev.current_round ?? 0),
        round_ends_at: typeof ev.round_ends_at === 'string' ? ev.round_ends_at : null,
        reveal_at: String(ev.reveal_at ?? ''),
        price: Number(ev.price ?? 0),
        nps_campaign_id: typeof ev.nps_campaign_id === 'string' ? ev.nps_campaign_id : null,
        bank_info: typeof ev.bank_info === 'string' ? ev.bank_info : null,
        venue_name: typeof ev.venue_name === 'string' ? ev.venue_name : null,
        venue_address: typeof ev.venue_address === 'string' ? ev.venue_address : null,
      },
      current_assignment: assign
        ? {
            round_no: Number(assign.round_no ?? 0),
            table_no: assign.table_no == null ? null : Number(assign.table_no),
            is_bye: Boolean(assign.is_bye),
            partner_app_id: typeof assign.partner_app_id === 'string' ? assign.partner_app_id : null,
            partner_seat_code: typeof assign.partner_seat_code === 'string' ? assign.partner_seat_code : null,
          }
        : null,
      memos,
      candidates,
      my_votes: myVotes,
    },
  };
}

export async function fetchDatingLiveStatePublic(
  accessToken: string
): Promise<DatingLiveStatePayload | null> {
  const { data, error } = await getCoreClient().rpc('get_dating_event_live_state_public', {
    p_access_token: accessToken.trim(),
  });
  if (error) return null;
  const obj = asRecord(data);
  if (!obj.success) return null;
  return {
    status: typeof obj.status === 'string' ? obj.status : undefined,
    current_round: obj.current_round == null ? undefined : Number(obj.current_round),
    round_ends_at: typeof obj.round_ends_at === 'string' ? obj.round_ends_at : null,
  };
}

export async function saveDatingParticipantMemo(
  accessToken: string,
  targetAppId: string,
  rating: number | null,
  note: string
): Promise<boolean> {
  const { data, error } = await getCoreClient().rpc('upsert_dating_memo', {
    p_access_token: accessToken.trim(),
    p_target_app_id: targetAppId,
    p_rating: rating,
    p_note: note.trim() || null,
  });
  if (error) throw error;
  return Boolean(asRecord(data).success);
}

export async function submitDatingParticipantVotes(
  accessToken: string,
  votes: Array<{ target_app_id: string; rank: number; message?: string }>
): Promise<{ success: boolean; error?: string }> {
  const payload: Json = votes.map((v) => ({
    target_app_id: v.target_app_id,
    rank: v.rank,
    message: v.message?.trim() ?? '',
  }));
  const { data, error } = await getCoreClient().rpc('submit_dating_votes', {
    p_access_token: accessToken.trim(),
    p_votes: payload,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    error: typeof obj.error === 'string' ? obj.error : undefined,
  };
}

export async function fetchDatingMatchResultsPublic(
  accessToken: string
): Promise<{ success: boolean; data?: DatingMatchResultsPublic; error?: string }> {
  const { data, error } = await getCoreClient().rpc('get_dating_match_results', {
    p_access_token: accessToken.trim(),
  });
  if (error) throw error;
  const obj = asRecord(data);
  if (!obj.success) {
    return { success: false, error: typeof obj.error === 'string' ? obj.error : 'INVALID_TOKEN' };
  }
  const matches = (Array.isArray(obj.matches) ? obj.matches : [])
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m) => ({
      target_app_id: String(m.target_app_id ?? ''),
      seat_code: typeof m.seat_code === 'string' ? m.seat_code : null,
      name: String(m.name ?? ''),
      job_title: typeof m.job_title === 'string' ? m.job_title : null,
      contact_id: typeof m.contact_id === 'string' ? m.contact_id : null,
      message: typeof m.message === 'string' ? m.message : null,
    }));
  return {
    success: true,
    data: {
      revealed: Boolean(obj.revealed),
      reveal_at: String(obj.reveal_at ?? ''),
      matches,
    },
  };
}

/**
 * Upload an applicant's verification document safely through the Edge Function
 * (`dating-verify-doc-upload-url`): server verifies access_token, issues a single-use
 * Signed Upload URL under <org_id>/<customer_id>/, browser uploads directly to the
 * private bucket, and server verifies object existence before updating verify_doc_url.
 */
export async function uploadDatingVerifyDoc(
  accessToken: string,
  file: File
): Promise<void> {
  const validationError = validateDatingVerifyDocFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const initRes = await supabase.functions.invoke('dating-verify-doc-upload-url', {
    body: {
      action: 'init',
      accessToken: accessToken.trim(),
      contentType: file.type,
      fileSize: file.size,
    },
  });
  if (initRes.error) {
    throw new Error('증빙 서류 업로드 URL 발급에 실패했습니다.');
  }
  const initData = asRecord(initRes.data);
  if (!initData.success || typeof initData.path !== 'string' || typeof initData.token !== 'string') {
    const code = typeof initData.error === 'string' ? initData.error : '';
    throw new Error(
      code === 'UPLOAD_NOT_ALLOWED_FOR_STATUS'
        ? '현재 신청 상태에서는 서류를 업로드할 수 없습니다.'
        : code === 'UNSUPPORTED_FILE_TYPE'
          ? 'JPG, PNG, WebP 이미지 또는 PDF 파일만 업로드할 수 있습니다.'
          : code === 'FILE_SIZE_OUT_OF_RANGE'
            ? '파일 크기는 최대 10MB까지 업로드할 수 있습니다.'
            : '증빙 서류 업로드 준비에 실패했습니다.'
    );
  }

  const { error: uploadErr } = await supabase.storage
    .from('dating-verify-docs')
    .uploadToSignedUrl(initData.path, initData.token, file, {
      contentType: file.type,
    });
  if (uploadErr) {
    throw new Error('증빙 서류 파일 전송에 실패했습니다. 다시 시도해 주세요.');
  }

  const confirmRes = await supabase.functions.invoke('dating-verify-doc-upload-url', {
    body: {
      action: 'confirm',
      accessToken: accessToken.trim(),
      path: initData.path,
    },
  });
  if (confirmRes.error) {
    throw new Error('증빙 서류 저장 확정에 실패했습니다.');
  }
  const confirmData = asRecord(confirmRes.data);
  if (!confirmData.success) {
    throw new Error('증빙 서류 검증 저장에 실패했습니다. 다시 시도해 주세요.');
  }
}

export async function submitDatingNpsResponse(params: {
  accessToken: string;
  npsScore: number;
  mcRating?: number | null;
  venueRating?: number | null;
  matchingRating?: number | null;
  feedbackText?: string;
}): Promise<{ success: boolean; sentiment?: string; error?: string }> {
  const { data, error } = await getCoreClient().rpc('submit_dating_nps_response', {
    p_access_token: params.accessToken.trim(),
    p_nps_score: params.npsScore,
    p_mc_rating: params.mcRating ?? null,
    p_venue_rating: params.venueRating ?? null,
    p_matching_rating: params.matchingRating ?? null,
    p_feedback_text: params.feedbackText?.trim() || null,
  });
  if (error) throw error;
  const obj = asRecord(data);
  return {
    success: Boolean(obj.success),
    sentiment: typeof obj.sentiment === 'string' ? obj.sentiment : undefined,
    error: typeof obj.error === 'string' ? obj.error : undefined,
  };
}


