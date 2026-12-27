import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Maximize2, Minimize2 } from 'lucide-react';
import { KioskPinExitModal } from '@/components/kiosk/KioskPinExitModal';
import { QuickNumberInput } from '@/shared/components/ui/QuickNumberInput';
import { CounterSearchPanel, type CounterVisitor } from '@/components/counter/CounterSearchPanel';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { attendanceStorage } from '@/capabilities/attendance/infrastructure/attendanceStorage';
import {
  enqueueAttendance,
  initOfflineAttendanceSync,
} from '@/capabilities/attendance/offline/attendanceOfflineQueue';
import { useTenantCustomers } from '@/core/query/useTenantEntities';
import { extractChosung } from '@/core/customers/chosungSearch';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { showToast } from '@/shared/feedback/uiFeedback';
import { commitOptimistic } from '@/core/feedback/optimisticStatus';
import { celebrateSuccess, pulseError } from '@/core/feedback/sensoryFeedback';

export function KioskAttendancePage() {
  const navigate = useNavigate();
  const { currentOrganization } = useOrganization();
  const organizationId = currentOrganization?.id ?? null;
  const { data: students } = useTenantCustomers(organizationId);
  const settings = (currentOrganization?.settings ?? {}) as { master_pin_hash?: string };
  const [buffer, setBuffer] = useState('');
  const [logoTaps, setLogoTaps] = useState(0);
  const [pinOpen, setPinOpen] = useState(false);
  const [present, setPresent] = useState<Record<string, boolean>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);

  const directory: CounterVisitor[] = useMemo(
    () =>
      students
        .filter((student) => student.status === 'active')
        .map((student) => ({
          id: student.id,
          name: student.name,
          chosung: extractChosung(student.name),
        })),
    [students]
  );

  const recentVisitors = useMemo(() => directory.slice(0, 5), [directory]);

  useEffect(() => {
    if (!organizationId) return;
    return initOfflineAttendanceSync(
      async (record) => {
        if (record.organizationId !== organizationId) return false;
        if (record.pin) {
          const res = await attendanceStorage.toggleCheckInByPin(
            record.pin,
            'kiosk',
            organizationId
          );
          return Boolean(res.success);
        }
        const matched = students.find((student) => student.id === record.customerId);
        if (!matched) return false;
        attendanceStorage.saveAttendanceRecord({
          studentId: matched.id,
          studentName: matched.name,
          classId: matched.classIds?.[0] ?? 'kiosk',
          className: '키오스크',
          createdBy: 'kiosk',
          date: todayIsoLocal(),
          status: 'present',
        });
        return true;
      },
      30_000,
      organizationId
    );
  }, [organizationId, students]);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => undefined);
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => undefined);
    }
  }

  async function acceptPin(pin: string) {
    if (!organizationId) {
      pulseError();
      showToast('사업장 선택 후 출결을 처리해 주세요.', 'error');
      return;
    }
    setBuffer(pin);
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueAttendance({
          organizationId,
          customerId: 'pending_pin_customer',
          pin,
          timestamp: new Date().toISOString(),
          status: 'present',
          metadata: { source: 'kiosk' },
        });
        celebrateSuccess();
        showToast('오프라인 임시 저장: 연결 복구 시 자동 전송됩니다.', 'info');
        return;
      }

      const result = await attendanceStorage.toggleCheckInByPin(pin, 'kiosk', organizationId);
      if (result.success) {
        celebrateSuccess();
        showToast(`${result.customerName} 출결이 처리되었습니다.`, 'success');
      } else {
        pulseError();
        showToast('등록되지 않았거나 이미 처리된 PIN입니다.', 'warning');
      }
    } catch {
      await enqueueAttendance({
        organizationId,
        customerId: 'pending_pin_customer',
        pin,
        timestamp: new Date().toISOString(),
        status: 'present',
        metadata: { source: 'kiosk' },
      });
      showToast('네트워크 지연으로 오프라인 큐에 저장했습니다.', 'info');
    }
  }

  function toggleAttendance(id: string) {
    if (!organizationId) {
      pulseError();
      showToast('사업장 선택 후 출결을 처리해 주세요.', 'error');
      return;
    }
    const student = students.find((s) => s.id === id);
    if (!student) return;
    const previous = present[id] ?? false;
    void commitOptimistic({
      apply: () => setPresent((current) => ({ ...current, [id]: !previous })),
      rollback: () => setPresent((current) => ({ ...current, [id]: previous })),
      persist: async () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          await enqueueAttendance({
            organizationId,
            customerId: student.id,
            timestamp: new Date().toISOString(),
            status: 'present',
            metadata: { source: 'kiosk_directory' },
          });
          return;
        }
        attendanceStorage.saveAttendanceRecord({
          studentId: student.id,
          studentName: student.name,
          classId: student.classIds?.[0] ?? 'kiosk',
          className: '키오스크',
          createdBy: 'kiosk',
          date: todayIsoLocal(),
          status: !previous ? 'present' : 'absent',
        });
      },
      onSuccess: () => celebrateSuccess(),
      onError: (message) => {
        pulseError();
        showToast(message, 'error');
      },
    });
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBuffer('');
      setLogoTaps(0);
      setPinOpen(false);
    }, 30000);
    return () => window.clearTimeout(timer);
  }, [buffer, logoTaps, pinOpen]);

  function tapLogo() {
    const next = logoTaps + 1;
    setLogoTaps(next);
    if (next >= 5) setPinOpen(true);
  }

  return (
    <main className="flex h-dvh min-h-[100svh] max-w-[1440px] mx-auto w-full flex-col bg-slate-950 text-white">
      <header className="flex items-center justify-between px-4 py-3">
        <button type="button" className="min-h-11 min-w-11 text-left text-sm font-bold" onClick={tapLogo}>
          {currentOrganization?.name ?? '사업장'}
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={isFullscreen ? '전체 화면 해제' : '전체 화면'}
            className="flex min-h-11 min-w-11 items-center justify-center text-slate-400 hover:text-white"
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button type="button" aria-label="잠금 해제" className="flex min-h-11 min-w-11 items-center justify-center" onClick={() => setPinOpen(true)}>
            <Lock className="h-5 w-5" />
          </button>
        </div>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center gap-6 px-6">
        <p className="text-sm text-slate-300">출결 번호</p>
        <p className="text-4xl font-black tracking-[0.3em]">{buffer || '----'}</p>
        <div className="w-full max-w-xs">
          <QuickNumberInput length={4} onComplete={(next) => void acceptPin(next)} />
        </div>
        <CounterSearchPanel
          visitors={recentVisitors}
          directory={directory}
          onToggle={(id) => toggleAttendance(id)}
        />
      </section>
      <KioskPinExitModal
        open={pinOpen}
        masterPinHash={settings.master_pin_hash ?? ''}
        onClose={() => { setPinOpen(false); setLogoTaps(0); }}
        onUnlocked={() => navigate('/workspace')}
      />
    </main>
  );
}
