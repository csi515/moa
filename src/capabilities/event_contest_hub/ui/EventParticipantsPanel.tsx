import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import type { EventParticipantSummary } from '@/core/events';
import type { PerformanceVideo } from '@/core/lessons/types';
import { Button } from '@/shared/components/ui/Button';
import { SearchField, StatusBadge } from '@/shared/components';
import { formatPhone } from '@/utils/formatters';
import { getYouTubeWatchUrl } from '@/utils/youtube';

interface EventParticipantsPanelProps {
  participants: EventParticipantSummary[];
  eventVideos: PerformanceVideo[];
  participantSearch: string;
  onParticipantSearchChange: (value: string) => void;
  availableStudents: Array<{ id: string; name: string }>;
  onOpenStudent: (studentId: string, tab: 'videos') => void;
  onAddParticipant: (studentId: string) => void;
  onRemoveParticipant: (studentId: string, studentName: string) => void;
}

export const EventParticipantsPanel: React.FC<EventParticipantsPanelProps> = ({
  participants,
  eventVideos,
  participantSearch,
  onParticipantSearchChange,
  availableStudents,
  onOpenStudent,
  onAddParticipant,
  onRemoveParticipant,
}) => {
  return (
    <div className="p-5 space-y-5">
      <div>
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
          <Users className="w-4 h-4 text-slate-800" />
          참가 학생 ({participants.length}명)
        </h4>

        {participants.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl">
            아직 참가 학생이 없습니다. 아래에서 추가하세요.
          </p>
        ) : (
          <div className="space-y-2">
            {participants.map((p) => (
              <div
                key={p.studentId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 bg-slate-50/50"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-slate-900">{p.studentName}</span>
                    {p.level && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                        {p.level}
                      </span>
                    )}
                    {p.hasVideo ? (
                      <StatusBadge status="success" size="sm">
                        <CheckCircle2 className="w-3 h-3" /> 영상 등록
                      </StatusBadge>
                    ) : (
                      <StatusBadge status="danger" size="sm">영상 미등록</StatusBadge>
                    )}
                  </div>
                  {p.parentPhone && (
                    <a
                      href={`tel:${p.parentPhone}`}
                      className="text-[11px] text-slate-800 font-semibold mt-0.5 inline-flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" /> {formatPhone(p.parentPhone)}
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {p.hasVideo && p.videoId && (
                    <a
                      href={
                        getYouTubeWatchUrl(
                          eventVideos.find((v) => v.id === p.videoId)?.youtubeUrl || ''
                        ) || '#'
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 text-[11px] font-bold bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-800 flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> 영상
                    </a>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => onOpenStudent(p.studentId, 'videos')}
                    className="px-2.5 py-1.5 text-[11px] font-bold bg-blue-500 text-white rounded-lg hover:bg-slate-800"
                  >
                    {p.hasVideo ? '학생 보기' : '영상 등록'}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => onRemoveParticipant(p.studentId, p.studentName)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg"
                    aria-label={`${p.studentName} 참가자 제외`}
                    title="참가자 제외"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-100">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
          <UserPlus className="w-4 h-4 text-emerald-600" />
          참가 학생 추가
        </h4>
        <SearchField
          value={participantSearch}
          onChange={onParticipantSearchChange}
          placeholder="학생명 검색..."
          className="mb-2"
        />
        <div className="max-h-40 overflow-y-auto space-y-1">
          {availableStudents.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">추가 가능한 학생이 없습니다</p>
          ) : (
            availableStudents.slice(0, 8).map((st) => (
              <Button
                variant="ghost"
                key={st.id}
                onClick={() => onAddParticipant(st.id)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200"
              >
                <span className="font-semibold text-slate-800">{st.name}</span>
                <Plus className="w-3.5 h-3.5 text-slate-800" />
              </Button>
            ))
          )}
        </div>
      </div>

      {eventVideos.length > 0 && (
        <div className="pt-4 border-t border-slate-100">
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Video className="w-4 h-4 text-slate-800" />
            등록된 연주 영상 ({eventVideos.length})
          </h4>
          <div className="space-y-2">
            {eventVideos.map((video) => (
              <div
                key={video.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50/50 border border-slate-200 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{video.studentName}</p>
                  <p className="text-slate-600 mt-0.5">{video.title}</p>
                  {video.songTitle && (
                    <p className="text-slate-700 font-semibold mt-0.5">🎵 {video.songTitle}</p>
                  )}
                </div>
                <a
                  href={getYouTubeWatchUrl(video.youtubeUrl) || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-slate-800 hover:bg-white rounded-lg"
                  aria-label="영상 열기"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
