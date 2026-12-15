'use client';

import { useState, type SyntheticEvent } from 'react';
import {
  Briefcase,
  Check,
  CircleDashed,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  PREDEFINED_EDITOR_ROLES,
  canMutateEditorEntry,
  inferRoleKeyFromTitle,
  isValidEditorEmail,
  normalizeEditorEmail,
  resolveEditorRole,
  type PredefinedEditorRoleKey,
} from '@/lib/editor-access';
import { formatAuditDate } from '@/lib/format';
import type { ApprovalRoleId } from '@/lib/room-handover';
import type { LiveAllowedEditor } from '@/lib/supabase-live';
import { cn } from '@/lib/utils';

type DisciplineOptionValue = '' | ApprovalRoleId | 'admin';

const DISCIPLINE_OPTIONS: ReadonlyArray<{
  value: DisciplineOptionValue;
  label: string;
}> = [
  { value: '', label: 'Otomatik / Serbest' },
  { value: 'client', label: 'İşveren' },
  { value: 'project_manager', label: 'Proje Müdürü' },
  { value: 'site_coordinator', label: 'Saha Koordinatörü' },
  { value: 'mechanical_coordinator', label: 'Mekanik Koordinatör' },
  { value: 'admin', label: 'Tüm Disiplinler (Yönetici)' },
];

const DISCIPLINE_LABELS: Record<ApprovalRoleId | 'admin', string> = {
  client: 'İşveren',
  project_manager: 'Proje Müdürü',
  site_coordinator: 'Saha Koordinatörü',
  mechanical_coordinator: 'Mekanik Koordinatör',
  admin: 'Tüm Disiplinler (Yönetici)',
};

function getRoleBadgeClass(roleKey: string): string {
  switch (roleKey) {
    case 'isveren':
      return 'border-[#e7c582] bg-[#fff5df] text-[#875814]';
    case 'proje_muduru':
      return 'border-[#a9d6c9] bg-[#e7f5ef] text-[#1f5c4a]';
    case 'saha_koordinatoru':
    case 'saha_gorevlisi':
      return 'border-[#bfe0d4] bg-[#eef8f4] text-[#215c4a]';
    case 'mekanik_koordinator':
      return 'border-[#bfd3e4] bg-[#eef5fb] text-[#244f75]';
    case 'elektrik_koordinatoru':
      return 'border-[#ecc8a2] bg-[#fff4e8] text-[#8f4c15]';
    case 'mimari_koordinator':
      return 'border-[#d5cbe8] bg-[#f4f0fb] text-[#4e387a]';
    case 'kalite_isg':
      return 'border-[#ecc3bc] bg-[#fff2ef] text-[#8f3325]';
    case 'tedarik_ihale':
      return 'border-[#cad9b8] bg-[#f4f9ee] text-[#3d5b24]';
    default:
      return 'border-[#d4dfda] bg-[#f4f7f6] text-[#38524b]';
  }
}

export function EditorsDrawer({
  open,
  loading,
  editors,
  currentUserEmail,
  onClose,
  onAddEditor,
  onToggleAdmin,
  onRemoveEditor,
  onUpdateEditorRole,
}: {
  open: boolean;
  loading: boolean;
  editors: LiveAllowedEditor[];
  currentUserEmail: string;
  onClose: () => void;
  onAddEditor: (input: {
    email: string;
    label: string;
    isAdmin: boolean;
    roleKey: string;
    roleTitle: string;
    disciplineRole: ApprovalRoleId | 'admin' | null;
  }) => Promise<void>;
  onToggleAdmin: (editor: LiveAllowedEditor) => Promise<void>;
  onRemoveEditor: (editor: LiveAllowedEditor) => Promise<void>;
  onUpdateEditorRole?: (
    email: string,
    patch: {
      label: string;
      roleKey: string;
      roleTitle: string;
      disciplineRole: ApprovalRoleId | 'admin' | null;
    },
  ) => Promise<void>;
}) {
  const defaultAddRole = resolveEditorRole('saha_gorevlisi');

  const [emailInput, setEmailInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [roleKey, setRoleKey] =
    useState<PredefinedEditorRoleKey>('saha_gorevlisi');
  const [customRoleTitle, setCustomRoleTitle] = useState('');
  const [disciplineRole, setDisciplineRole] = useState<DisciplineOptionValue>(
    defaultAddRole.defaultDisciplineRole ?? '',
  );
  const [grantAdmin, setGrantAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyEmail, setBusyEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editRoleKey, setEditRoleKey] =
    useState<PredefinedEditorRoleKey>('saha_gorevlisi');
  const [editCustomRoleTitle, setEditCustomRoleTitle] = useState('');
  const [editDisciplineRole, setEditDisciplineRole] =
    useState<DisciplineOptionValue>('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const normalizedCurrent = normalizeEditorEmail(currentUserEmail);

  function handleRoleKeyChange(nextKey: PredefinedEditorRoleKey) {
    setRoleKey(nextKey);
    const resolved = resolveEditorRole(nextKey);
    setDisciplineRole(resolved.defaultDisciplineRole ?? '');
    if (nextKey !== 'diger') {
      setCustomRoleTitle('');
    }
  }

  function handleEditRoleKeyChange(nextKey: PredefinedEditorRoleKey) {
    setEditRoleKey(nextKey);
    const resolved = resolveEditorRole(nextKey);
    setEditDisciplineRole(resolved.defaultDisciplineRole ?? '');
    if (nextKey !== 'diger') {
      setEditCustomRoleTitle('');
    }
  }

  function startInlineEdit(editor: LiveAllowedEditor) {
    setFormError('');
    setFeedback('');
    setEditError('');
    const inferredKey = inferRoleKeyFromTitle(editor.roleKey, editor.roleTitle);
    setEditingEmail(editor.email);
    setEditLabel(editor.label || '');
    setEditRoleKey(inferredKey);
    setEditCustomRoleTitle(
      inferredKey === 'diger' &&
        editor.roleTitle &&
        editor.roleTitle !== 'Diğer (Özel Görev)'
        ? editor.roleTitle
        : '',
    );
    setEditDisciplineRole(editor.disciplineRole ?? '');
  }

  function cancelInlineEdit() {
    setEditingEmail(null);
    setEditError('');
  }

  async function handleSaveInlineEdit(
    event: SyntheticEvent,
    editor: LiveAllowedEditor,
  ) {
    event.preventDefault();
    setEditError('');
    setFormError('');
    setFeedback('');

    if (editRoleKey === 'diger' && !editCustomRoleTitle.trim()) {
      setEditError('Diğer seçeneği için özel görev / ünvan girmelisiniz.');
      return;
    }
    if (!onUpdateEditorRole) {
      setEditError('Görev güncelleme işlevi şu an tanımlı değil.');
      return;
    }

    const resolved = resolveEditorRole(editRoleKey, editCustomRoleTitle);
    const nextDiscipline: ApprovalRoleId | 'admin' | null =
      editDisciplineRole === '' ? null : editDisciplineRole;

    setSavingEdit(true);
    setBusyEmail(editor.email);
    try {
      await onUpdateEditorRole(editor.email, {
        label: editLabel.trim(),
        roleKey: resolved.roleKey,
        roleTitle: resolved.roleTitle,
        disciplineRole: nextDiscipline,
      });
      setEditingEmail(null);
      setFeedback(
        `${editor.email} için görev (${resolved.roleTitle}) güncellendi.`,
      );
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : 'Görev bilgisi güncellenemedi.',
      );
    } finally {
      setSavingEdit(false);
      setBusyEmail('');
    }
  }

  async function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    setFormError('');
    setFeedback('');

    const normalized = normalizeEditorEmail(emailInput);
    if (!isValidEditorEmail(normalized)) {
      setFormError('Geçerli bir Google / e-posta adresi girin.');
      return;
    }
    if (roleKey === 'diger' && !customRoleTitle.trim()) {
      setFormError('Diğer seçeneği için özel görev / ünvan girmelisiniz.');
      return;
    }

    const resolved = resolveEditorRole(roleKey, customRoleTitle);
    const nextDiscipline: ApprovalRoleId | 'admin' | null =
      disciplineRole === '' ? null : disciplineRole;

    setSubmitting(true);
    try {
      await onAddEditor({
        email: normalized,
        label: labelInput.trim(),
        isAdmin: grantAdmin,
        roleKey: resolved.roleKey,
        roleTitle: resolved.roleTitle,
        disciplineRole: nextDiscipline,
      });
      setEmailInput('');
      setLabelInput('');
      setRoleKey('saha_gorevlisi');
      setCustomRoleTitle('');
      setDisciplineRole(defaultAddRole.defaultDisciplineRole ?? '');
      setGrantAdmin(false);
      setFeedback(
        `${normalized} (${resolved.roleTitle}) yetkili ekip listesine kaydedildi.`,
      );
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Yetkili kişi kaydedilemedi.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(editor: LiveAllowedEditor) {
    setFormError('');
    setFeedback('');
    if (editor.isAdmin) {
      const check = canMutateEditorEntry(
        editors,
        editor.email,
        currentUserEmail,
        'demote',
      );
      if (!check.allowed) {
        setFormError(check.reason ?? 'Bu yetki değiştirilemez.');
        return;
      }
    }
    setBusyEmail(editor.email);
    try {
      await onToggleAdmin(editor);
      setFeedback(
        editor.isAdmin
          ? `${editor.email} standart düzenleyici olarak güncellendi.`
          : `${editor.email} yönetici olarak yetkilendirildi.`,
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Yönetici yetkisi güncellenemedi.',
      );
    } finally {
      setBusyEmail('');
    }
  }

  async function handleRemove(editor: LiveAllowedEditor) {
    setFormError('');
    setFeedback('');
    const check = canMutateEditorEntry(
      editors,
      editor.email,
      currentUserEmail,
      'delete',
    );
    if (!check.allowed) {
      setFormError(check.reason ?? 'Bu hesap silinemez.');
      return;
    }
    if (
      !window.confirm(
        `${editor.email} yetkili listesinden kaldırılsın mı? Yalnızca bu listedeki Google hesapları giriş yapıp şantiye içeriklerini görüntüleyebilir; kaldırılan hesap erişimini anında kaybeder.`,
      )
    ) {
      return;
    }
    setBusyEmail(editor.email);
    try {
      await onRemoveEditor(editor);
      if (editingEmail === editor.email) {
        setEditingEmail(null);
      }
      setFeedback(`${editor.email} yetkili listesinden kaldırıldı.`);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Yetkili kişi listeden kaldırılamadı.',
      );
    } finally {
      setBusyEmail('');
    }
  }

  return (
    <>
      <button
        type="button"
        className={cn('history-overlay', open && 'history-overlay-open')}
        onClick={onClose}
        aria-label="Yetkili kişiler panelini kapat"
        tabIndex={open ? 0 : -1}
      />
      <aside
        className={cn('history-drawer', open && 'history-drawer-open')}
        aria-hidden={!open}
        inert={!open}
        aria-label="Yetkili kişiler yönetim paneli"
      >
        <div className="history-drawer-head">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#236b58]">
              Yönetici Paneli · Supabase Yetki
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold text-[#263c37]">
              <Users className="h-4 w-4 text-[#236b58]" />
              Yetkili Kişiler ({editors.length})
            </h2>
          </div>
          <button
            type="button"
            className="history-close-button"
            onClick={onClose}
            aria-label="Yetkili panelini kapat"
          >
            ×
          </button>
        </div>

        <div className="history-drawer-body">
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="space-y-3 rounded-2xl border border-[#d6e4dd] bg-white p-4 shadow-[0_4px_16px_rgba(36,61,54,.04)]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#1f3b34]">
              <UserPlus className="h-4 w-4 text-[#236b58]" />
              <span>Yeni Yetkili Kişi & Görev Ekle</span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="editor-email-input"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                Google E-posta Adresi
              </label>
              <input
                id="editor-email-input"
                type="email"
                required
                value={emailInput}
                onChange={(event) => setEmailInput(event.target.value)}
                placeholder="ornek@gmail.com"
                className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="editor-label-input"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                Ad Soyad (Opsiyonel)
              </label>
              <input
                id="editor-label-input"
                type="text"
                value={labelInput}
                onChange={(event) => setLabelInput(event.target.value)}
                placeholder="Örn. Ahmet Yılmaz"
                className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="editor-role-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                Yetkili Görevi
              </label>
              <select
                id="editor-role-select"
                value={roleKey}
                onChange={(event) =>
                  handleRoleKeyChange(
                    event.target.value as PredefinedEditorRoleKey,
                  )
                }
                className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
              >
                {PREDEFINED_EDITOR_ROLES.map((role) => (
                  <option key={role.key} value={role.key}>
                    {role.title}
                  </option>
                ))}
              </select>
            </div>

            {roleKey === 'diger' ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="editor-custom-role-input"
                  className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                >
                  Özel Görev / Ünvan
                </label>
                <input
                  id="editor-custom-role-input"
                  type="text"
                  required
                  value={customRoleTitle}
                  onChange={(event) => setCustomRoleTitle(event.target.value)}
                  placeholder="Örn. Soğutma Süpervizörü, Harita Mühendisi…"
                  className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label
                htmlFor="editor-discipline-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                Mahal Onay Disiplini
              </label>
              <select
                id="editor-discipline-select"
                value={disciplineRole}
                onChange={(event) =>
                  setDisciplineRole(event.target.value as DisciplineOptionValue)
                }
                className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
              >
                {DISCIPLINE_OPTIONS.map((option) => (
                  <option key={option.value || 'auto'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <label
              htmlFor="editor-admin-checkbox"
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#e3ece7] bg-[#f8fbf9] px-3 py-2 text-xs text-[#2d453f]"
            >
              <input
                id="editor-admin-checkbox"
                type="checkbox"
                checked={grantAdmin}
                onChange={(event) => setGrantAdmin(event.target.checked)}
                className="h-4 w-4 rounded border-[#b9ccc3] accent-[#236b58]"
              />
              <span>Yönetici yetkisi ver (kişi ekleyip çıkarabilir)</span>
            </label>

            {formError ? (
              <p
                role="alert"
                className="rounded-lg border border-[#f0c9bd] bg-[#fff5f2] px-3 py-2 text-[11px] font-semibold text-[#a43825]"
              >
                {formError}
              </p>
            ) : null}

            {feedback ? (
              <output className="block rounded-lg border border-[#c6e1d3] bg-[#eef8f2] px-3 py-2 text-[11px] font-semibold text-[#1f5c4a]">
                {feedback}
              </output>
            ) : null}

            <Button
              type="submit"
              disabled={submitting}
              className="h-9 w-full bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {submitting ? 'Kaydediliyor…' : 'Kişi Ekle'}
            </Button>
          </form>

          <div className="space-y-2.5">
            <p className="px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#556d65]">
              Kayıtlı Ekip Listesi
            </p>

            {loading ? (
              <div className="history-empty">
                <CircleDashed className="h-4 w-4 animate-spin" /> Yetkili
                listesi yükleniyor
              </div>
            ) : editors.length ? (
              editors.map((editor) => {
                const isSelf =
                  normalizeEditorEmail(editor.email) === normalizedCurrent;
                const deleteCheck = canMutateEditorEntry(
                  editors,
                  editor.email,
                  currentUserEmail,
                  'delete',
                );
                const demoteCheck = canMutateEditorEntry(
                  editors,
                  editor.email,
                  currentUserEmail,
                  'demote',
                );
                const isBusy = busyEmail === editor.email;
                const isEditing = editingEmail === editor.email;
                const roleBadgeTitle = editor.roleTitle || 'Saha Görevlisi';
                const disciplineBadgeLabel = editor.disciplineRole
                  ? DISCIPLINE_LABELS[editor.disciplineRole]
                  : null;

                return (
                  <article
                    key={editor.email}
                    className="space-y-2.5 rounded-2xl border border-[#dfe8e3] bg-white p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-all text-xs font-bold text-[#1f3430]">
                          {editor.email}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#556d65]">
                          {editor.label || 'Etiket belirtilmedi'}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                        {isSelf ? (
                          <span className="rounded-full border border-[#d6e1dc] bg-[#f4f8f6] px-2 py-0.5 text-[9px] font-bold text-[#3f5951]">
                            Siz
                          </span>
                        ) : null}
                        {editor.isAdmin ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#e7c582] bg-[#fff5df] px-2 py-0.5 text-[9px] font-extrabold text-[#875814]">
                            <ShieldCheck className="h-2.5 w-2.5" /> Yönetici
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#c6e1d3] bg-[#edf8f2] px-2 py-0.5 text-[9px] font-bold text-[#215c4a]">
                            <UserCheck className="h-2.5 w-2.5" /> Düzenleyici
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold',
                          getRoleBadgeClass(editor.roleKey),
                        )}
                      >
                        <Briefcase className="h-2.5 w-2.5 shrink-0" />
                        {roleBadgeTitle}
                      </span>
                      {disciplineBadgeLabel ? (
                        <span className="inline-flex items-center rounded-full border border-[#d6e2dc] bg-[#f6faf8] px-2 py-0.5 text-[10px] font-semibold text-[#3f5e54]">
                          Onay: {disciplineBadgeLabel}
                        </span>
                      ) : null}
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={(event) =>
                          void handleSaveInlineEdit(event, editor)
                        }
                        className="space-y-2.5 rounded-xl border border-[#d3e2da] bg-[#f7fbf9] p-3"
                      >
                        <div className="space-y-1">
                          <label
                            htmlFor="editor-inline-label-input"
                            className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                          >
                            Ad Soyad
                          </label>
                          <input
                            id="editor-inline-label-input"
                            type="text"
                            value={editLabel}
                            onChange={(event) =>
                              setEditLabel(event.target.value)
                            }
                            placeholder="Örn. Ahmet Yılmaz"
                            className="h-8 w-full rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="editor-inline-role-select"
                            className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                          >
                            Yetkili Görevi
                          </label>
                          <select
                            id="editor-inline-role-select"
                            value={editRoleKey}
                            onChange={(event) =>
                              handleEditRoleKeyChange(
                                event.target.value as PredefinedEditorRoleKey,
                              )
                            }
                            className="h-8 w-full rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58]"
                          >
                            {PREDEFINED_EDITOR_ROLES.map((role) => (
                              <option key={role.key} value={role.key}>
                                {role.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        {editRoleKey === 'diger' ? (
                          <div className="space-y-1">
                            <label
                              htmlFor="editor-inline-custom-role-input"
                              className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                            >
                              Özel Görev / Ünvan
                            </label>
                            <input
                              id="editor-inline-custom-role-input"
                              type="text"
                              required
                              value={editCustomRoleTitle}
                              onChange={(event) =>
                                setEditCustomRoleTitle(event.target.value)
                              }
                              placeholder="Örn. Soğutma Süpervizörü, Harita Mühendisi…"
                              className="h-8 w-full rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58]"
                            />
                          </div>
                        ) : null}

                        <div className="space-y-1">
                          <label
                            htmlFor="editor-inline-discipline-select"
                            className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                          >
                            Mahal Onay Disiplini
                          </label>
                          <select
                            id="editor-inline-discipline-select"
                            value={editDisciplineRole}
                            onChange={(event) =>
                              setEditDisciplineRole(
                                event.target.value as DisciplineOptionValue,
                              )
                            }
                            className="h-8 w-full rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58]"
                          >
                            {DISCIPLINE_OPTIONS.map((option) => (
                              <option
                                key={option.value || 'auto'}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {editError ? (
                          <p
                            role="alert"
                            className="rounded-lg border border-[#f0c9bd] bg-[#fff5f2] px-2.5 py-1.5 text-[11px] font-semibold text-[#a43825]"
                          >
                            {editError}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={cancelInlineEdit}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#d4dfd9] bg-white px-2.5 py-1 text-[10px] font-bold text-[#4a625a] transition hover:bg-[#f2f6f4] disabled:opacity-50"
                          >
                            <X className="h-3 w-3" /> İptal
                          </button>
                          <button
                            type="submit"
                            disabled={savingEdit}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#236b58] bg-[#236b58] px-2.5 py-1 text-[10px] font-bold text-white transition hover:bg-[#1c5647] disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" />
                            {savingEdit ? 'Kaydediliyor…' : 'Kaydet'}
                          </button>
                        </div>
                      </form>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf2ef] pt-2">
                      <time className="text-[10px] text-[#7c8e88]">
                        {editor.createdAt
                          ? formatAuditDate(editor.createdAt)
                          : 'Kayıtlı'}
                      </time>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            isEditing
                              ? cancelInlineEdit()
                              : startInlineEdit(editor)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#d6e1dc] bg-[#f8fbf9] px-2 py-1 text-[10px] font-bold text-[#235648] transition hover:bg-[#edf6f1] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Pencil className="h-3 w-3" />
                          {isEditing ? 'Düzenlemeyi Kapat' : 'Görevi Düzenle'}
                        </button>
                        <button
                          type="button"
                          disabled={
                            isBusy || (editor.isAdmin && !demoteCheck.allowed)
                          }
                          onClick={() => void handleToggle(editor)}
                          title={
                            editor.isAdmin && !demoteCheck.allowed
                              ? demoteCheck.reason
                              : undefined
                          }
                          className="rounded-lg border border-[#d6e1dc] bg-[#f8fbf9] px-2 py-1 text-[10px] font-bold text-[#2d584b] transition hover:bg-[#edf6f1] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {editor.isAdmin ? 'Düzenleyiciye Al' : 'Yönetici Yap'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || !deleteCheck.allowed}
                          onClick={() => void handleRemove(editor)}
                          title={
                            !deleteCheck.allowed
                              ? deleteCheck.reason
                              : `${editor.email} hesabını kaldır`
                          }
                          aria-label={`${editor.email} hesabını yetkili listesinden kaldır`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#f0c9bd] bg-[#fff7f4] px-2 py-1 text-[10px] font-bold text-[#9e3322] transition hover:bg-[#ffebe5] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Trash2 className="h-3 w-3" /> Kaldır
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="history-empty">Henüz yetkili kişi yok.</div>
            )}
          </div>

          <div className="rounded-xl border border-[#dce8e1] bg-[#f3f9f6] p-3 text-[11px] leading-5 text-[#4b655d]">
            Bu portal kapalı devre çalışır: yalnızca bu listede kayıtlı Google
            hesapları giriş yapabilir ve şantiye içeriklerini görüntüleyebilir.
            Eklenen hesaplar atanan görev ve mahal onay disipliniyle anında
            erişim kazanır; kaldırılan hesaplar erişimini derhal kaybeder.
          </div>
        </div>
      </aside>
    </>
  );
}
