'use client';

import { useState, type SyntheticEvent } from 'react';
import { AssigneeSelect } from '@/components/assignee-select';
import { Button } from '@/components/ui/button';
import type { AssigneeOption } from '@/lib/assignees';
import {
  ISSUE_DISCIPLINES,
  ISSUE_FLOORS,
  ISSUE_PRIORITIES,
  KANBAN_STAGES,
  nextIssueCode,
  serializeIssueSource,
  stageToDbStatus,
  type IssueDiscipline,
  type IssueFloor,
  type IssuePriority,
  type KanbanStageId,
} from '@/lib/field-issues';
import type { ConfirmationImport } from '@/lib/plan-import';
import {
  formatPunchLinkTag,
  inferIssueFloorFromRoom,
} from '@/lib/punch-kanban-sync';
import type { RoomHandover } from '@/lib/room-handover';

export function ConfirmationForm({
  existing,
  rooms = [],
  assigneeOptions = [],
  projectName,
  isLive,
  canSave,
  defaultDiscipline = ISSUE_DISCIPLINES[0],
  defaultFloor = 'Zemin Kat',
  onSave,
  onClose,
}: {
  existing: ConfirmationImport[];
  rooms?: RoomHandover[];
  assigneeOptions?: readonly AssigneeOption[];
  projectName: string;
  isLive: boolean;
  canSave: boolean;
  defaultDiscipline?: IssueDiscipline;
  defaultFloor?: IssueFloor;
  onSave: (
    confirmation: ConfirmationImport,
    options?: {
      linkedRoomCode?: string;
      linkedPunchId?: string;
      syncToRoomPunch?: boolean;
    },
  ) => Promise<void>;
  onClose: () => void;
}) {
  const [code, setCode] = useState(() => nextIssueCode(existing, 'SH'));
  const [subject, setSubject] = useState('');
  const [discipline, setDiscipline] =
    useState<IssueDiscipline>(defaultDiscipline);
  const [floor, setFloor] = useState<IssueFloor>(defaultFloor);
  const [priority, setPriority] = useState<IssuePriority>('Yüksek');
  const [stage, setStage] =
    useState<Exclude<KanbanStageId, 'excluded'>>('todo');
  const [owner, setOwner] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [origin, setOrigin] = useState('Saha Tespiti');
  const [decision, setDecision] = useState('');
  const [closingDocument, setClosingDocument] = useState('');
  const [linkedRoomCode, setLinkedRoomCode] = useState('');
  const [syncToRoomPunch, setSyncToRoomPunch] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLive && !canSave) return;

    const cleanCode = code.trim();
    const cleanSubject = subject.trim();
    if (!cleanCode) {
      setError('Konu / teyit kodu zorunludur.');
      return;
    }
    if (!cleanSubject) {
      setError('Konu açıklaması zorunludur.');
      return;
    }
    const existingCodes = new Set(
      existing.map((item) => item.code.trim().toLocaleUpperCase('tr-TR')),
    );
    if (existingCodes.has(cleanCode.toLocaleUpperCase('tr-TR'))) {
      setError(`${cleanCode} kodu zaten kayıtlı. Farklı bir kod girin.`);
      return;
    }

    const selectedRoom = linkedRoomCode
      ? rooms.find(
          (room) =>
            room.code.trim().toUpperCase() ===
            linkedRoomCode.trim().toUpperCase(),
        )
      : undefined;
    const willSyncPunch = Boolean(selectedRoom && syncToRoomPunch);
    const linkedPunchId = willSyncPunch
      ? `punch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      : undefined;
    const cleanOrigin = origin.trim() || 'Saha Tespiti';
    const finalOrigin =
      selectedRoom && linkedPunchId
        ? `${cleanOrigin} · ${formatPunchLinkTag(selectedRoom.code, linkedPunchId)}`
        : cleanOrigin;
    const finalSubject =
      selectedRoom &&
      !cleanSubject.toUpperCase().includes(selectedRoom.code.toUpperCase())
        ? `[${selectedRoom.code} · ${selectedRoom.name}] ${cleanSubject}`
        : cleanSubject;

    setBusy(true);
    setError('');
    try {
      await onSave(
        {
          code: cleanCode,
          subject: finalSubject,
          discipline,
          owner: owner.trim(),
          dueDate: dueDate.trim() || null,
          status: stageToDbStatus(stage),
          source: serializeIssueSource({
            floor,
            priority,
            stage,
            origin: finalOrigin,
          }),
          decision: decision.trim(),
          closingDocument: closingDocument.trim(),
        },
        selectedRoom
          ? {
              linkedRoomCode: selectedRoom.code,
              linkedPunchId,
              syncToRoomPunch: willSyncPunch,
            }
          : undefined,
      );
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Kayıt oluşturulamadı.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Yeni saha konusu / teyit formu"
      className="space-y-4 rounded-xl border border-[#cadfd4] bg-white p-4 shadow-[0_8px_30px_rgba(36,61,54,.05)] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#263d38]">
            Yeni saha konusu / koordinasyon kartı · {projectName}
          </h3>
          <p className="mt-0.5 text-xs text-[#71827b]">
            Disiplin, kat, öncelik ve Kanban aşamasını seçerek panoya ekleyin.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onClose}
        >
          Kapat
        </Button>
      </div>

      {isLive && !canSave ? (
        <output className="block rounded-lg border border-[#efd19d] bg-[#fff5df] px-3 py-2 text-xs text-[#9a681e]">
          Canlı projeye konu eklemek için düzenleyici hesabıyla Google girişi
          gerekir.
        </output>
      ) : null}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-3"
      >
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block text-xs font-semibold text-[#49665c]">
            Konu kodu *
            <input
              type="text"
              required
              disabled={busy}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="SH-037"
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            />
          </label>
          <label className="block text-xs font-semibold text-[#49665c] sm:col-span-3">
            Başlık / saha konusu *
            <input
              type="text"
              required
              disabled={busy}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Örn. 1. Kat soğuk oda eşik kotu ve drenaj bağlantısı"
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <label className="block text-xs font-semibold text-[#49665c]">
            Disiplin şeridi
            <select
              disabled={busy}
              value={discipline}
              onChange={(event) =>
                setDiscipline(event.target.value as IssueDiscipline)
              }
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            >
              {ISSUE_DISCIPLINES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#49665c]">
            Kat
            <select
              disabled={busy}
              value={floor}
              onChange={(event) => setFloor(event.target.value as IssueFloor)}
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            >
              {ISSUE_FLOORS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#49665c]">
            Öncelik
            <select
              disabled={busy}
              value={priority}
              onChange={(event) =>
                setPriority(event.target.value as IssuePriority)
              }
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            >
              {ISSUE_PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-[#49665c]">
            Başlangıç aşaması
            <select
              disabled={busy}
              value={stage}
              onChange={(event) =>
                setStage(
                  event.target.value as Exclude<KanbanStageId, 'excluded'>,
                )
              }
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            >
              {KANBAN_STAGES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label
            htmlFor="confirmation-form-owner"
            className="block text-xs font-semibold text-[#49665c]"
          >
            Sorumlu
            <AssigneeSelect
              id="confirmation-form-owner"
              disabled={busy}
              value={owner}
              onChange={setOwner}
              options={assigneeOptions}
              placeholder="Mevcut kişilerden seçin…"
              customPlaceholder="Kişi veya ekip adı yazın…"
              className="h-10 sm:h-9"
            />
          </label>
          <label className="block text-xs font-semibold text-[#49665c]">
            Termin / son tarih
            <input
              type="date"
              disabled={busy}
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            />
          </label>
          <label className="block text-xs font-semibold text-[#49665c]">
            Kaynak / referans
            <input
              type="text"
              disabled={busy}
              value={origin}
              onChange={(event) => setOrigin(event.target.value)}
              placeholder="Saha Tespiti / Toplantı"
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#49665c]">
            İlk saha notu / karar
            <input
              type="text"
              disabled={busy}
              value={decision}
              onChange={(event) => setDecision(event.target.value)}
              placeholder="Örn. Eğim kontrolü sonrası bağlanacak"
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            />
          </label>
          <label className="block text-xs font-semibold text-[#49665c]">
            Kapanış belgesi (varsa)
            <input
              type="text"
              disabled={busy}
              value={closingDocument}
              onChange={(event) => setClosingDocument(event.target.value)}
              placeholder="Tutanak veya revizyon kodu"
              className="mt-1 h-10 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
            />
          </label>
        </div>

        {rooms.length > 0 ? (
          <div className="grid gap-3 rounded-xl border border-[#dce8e1] bg-[#f6fbf8] p-3 sm:grid-cols-2 sm:items-end">
            <label className="block text-xs font-semibold text-[#315548]">
              Bağlı Mahal (opsiyonel)
              <select
                disabled={busy}
                value={linkedRoomCode}
                onChange={(event) => {
                  const nextCode = event.target.value;
                  setLinkedRoomCode(nextCode);
                  if (nextCode) {
                    const matched = rooms.find(
                      (item) => item.code === nextCode,
                    );
                    if (matched) {
                      setFloor(inferIssueFloorFromRoom(matched));
                    }
                  }
                }}
                className="mt-1 h-10 w-full rounded-lg border border-[#c8dcd2] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571] sm:h-9"
              >
                <option value="">Genel / Mahal seçilmedi</option>
                {rooms.map((room) => (
                  <option key={room.code} value={room.code}>
                    {room.code} · {room.name} ({room.floor})
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-semibold text-[#2d4e44]">
              <input
                type="checkbox"
                disabled={busy || !linkedRoomCode}
                checked={Boolean(linkedRoomCode) && syncToRoomPunch}
                onChange={(event) => setSyncToRoomPunch(event.target.checked)}
                className="h-4 w-4 rounded border-[#b8cfc4] accent-[#236b58] disabled:opacity-50"
              />
              <span>
                Seçili mahalin eksik listesine (Punch List) de ekle (çift yönlü)
              </span>
            </label>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="submit"
            disabled={busy || (isLive && !canSave)}
            className="h-10 bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
          >
            {busy ? 'Kaydediliyor…' : 'Panoya ekle'}
          </Button>
          {!isLive ? (
            <span className="text-[11px] text-[#71827b]">
              Yerel önizleme modunda bu oturuma eklenir.
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
