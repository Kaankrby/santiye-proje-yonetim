'use client';

import { useMemo, useState, type SyntheticEvent } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  CircleDashed,
  Eye,
  Pencil,
  Shield,
  ShieldCheck,
  Trash2,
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
import {
  ACCESS_LEVEL_META,
  BUILT_IN_PERMISSION_PROFILES,
  defaultModulesForAccessLevel,
  normalizeAccessLevel,
  normalizeModulePermissions,
  type AccessLevel,
  type ModulePermissions,
  type PermissionProfile,
} from '@/lib/permissions';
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
    case 'alt_yuklenici':
      return 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]';
    case 'izleyici':
      return 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]';
    default:
      return 'border-[#d4dfda] bg-[#f4f7f6] text-[#38524b]';
  }
}

export function EditorsDrawer({
  open,
  loading,
  editors,
  currentUserEmail,
  permissionProfiles,
  subcontractorCompanies = [],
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
  permissionProfiles?: PermissionProfile[];
  subcontractorCompanies?: string[];
  onClose: () => void;
  onAddEditor: (input: {
    email: string;
    label: string;
    isAdmin: boolean;
    roleKey: string;
    roleTitle: string;
    disciplineRole: ApprovalRoleId | 'admin' | null;
    accessLevel?: AccessLevel;
    permissionProfileId?: string;
    modulePermissions?: ModulePermissions | null;
    companyName?: string;
  }) => Promise<void>;
  onToggleAdmin: (editor: LiveAllowedEditor) => Promise<void>;
  onRemoveEditor: (editor: LiveAllowedEditor) => Promise<void>;
  onUpdateEditorRole?: (
    email: string,
    patch: {
      label: string;
      isAdmin?: boolean;
      roleKey: string;
      roleTitle: string;
      disciplineRole: ApprovalRoleId | 'admin' | null;
      accessLevel?: AccessLevel;
      permissionProfileId?: string;
      modulePermissions?: ModulePermissions | null;
      companyName?: string;
    },
  ) => Promise<void>;
}) {
  const defaultAddRole = resolveEditorRole('saha_gorevlisi');
  const profiles = useMemo<readonly PermissionProfile[]>(
    () =>
      permissionProfiles && permissionProfiles.length > 0
        ? permissionProfiles
        : BUILT_IN_PERMISSION_PROFILES,
    [permissionProfiles],
  );
  const profileById = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles],
  );

  const [emailInput, setEmailInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [roleKey, setRoleKey] =
    useState<PredefinedEditorRoleKey>('saha_gorevlisi');
  const [customRoleTitle, setCustomRoleTitle] = useState('');
  const [disciplineRole, setDisciplineRole] = useState<DisciplineOptionValue>(
    defaultAddRole.defaultDisciplineRole ?? '',
  );
  const [profileId, setProfileId] = useState<string>('editor');
  const [companyInput, setCompanyInput] = useState('');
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
  const [editProfileId, setEditProfileId] = useState<string>('editor');
  const [editCompanyInput, setEditCompanyInput] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const normalizedCurrent = normalizeEditorEmail(currentUserEmail);
  const selectedNewProfile = profileById.get(profileId) ?? profileById.get('editor');
  const isNewViewer = selectedNewProfile?.baseLevel === 'viewer';
  const selectedEditProfile =
    profileById.get(editProfileId) ?? profileById.get('editor');
  const isEditViewer = selectedEditProfile?.baseLevel === 'viewer';

  function handleRoleKeyChange(nextKey: PredefinedEditorRoleKey) {
    setRoleKey(nextKey);
    const resolved = resolveEditorRole(nextKey);
    setDisciplineRole(resolved.defaultDisciplineRole ?? '');
    if (resolved.defaultAccessLevel === 'subcontractor') {
      setProfileId('subcontractor');
    } else if (resolved.defaultAccessLevel === 'viewer') {
      setProfileId('viewer');
      setDisciplineRole('');
    } else if (profileId === 'viewer' || profileId === 'subcontractor') {
      setProfileId('editor');
    }
    if (nextKey !== 'diger') {
      setCustomRoleTitle('');
    }
  }

  function handleProfileIdChange(nextId: string) {
    setProfileId(nextId);
    if (profileById.get(nextId)?.baseLevel === 'viewer') {
      setDisciplineRole('');
    }
  }

  function handleEditRoleKeyChange(nextKey: PredefinedEditorRoleKey) {
    setEditRoleKey(nextKey);
    const resolved = resolveEditorRole(nextKey);
    if (!isEditViewer) {
      setEditDisciplineRole(resolved.defaultDisciplineRole ?? '');
    }
    if (nextKey !== 'diger') {
      setEditCustomRoleTitle('');
    }
  }

  function handleEditProfileChange(nextId: string) {
    setEditProfileId(nextId);
    if (profileById.get(nextId)?.baseLevel === 'viewer') {
      setEditDisciplineRole('');
    }
  }

  function startInlineEdit(editor: LiveAllowedEditor) {
    setFormError('');
    setFeedback('');
    setEditError('');
    const inferredKey = inferRoleKeyFromTitle(editor.roleKey, editor.roleTitle);
    const accessLevel = normalizeAccessLevel(editor.accessLevel, editor.isAdmin);
    const assignedId = editor.isAdmin
      ? 'admin'
      : editor.permissionProfileId && profileById.has(editor.permissionProfileId)
        ? editor.permissionProfileId
        : accessLevel;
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
    setEditDisciplineRole(
      accessLevel === 'viewer' ? '' : (editor.disciplineRole ?? ''),
    );
    setEditProfileId(assignedId);
    setEditCompanyInput(editor.companyName ?? '');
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

    const chosenProfile = profileById.get(editProfileId);
    const nextIsAdmin = chosenProfile?.baseLevel === 'admin';
    if (editor.isAdmin && !nextIsAdmin) {
      const check = canMutateEditorEntry(
        editors,
        editor.email,
        currentUserEmail,
        'demote',
      );
      if (!check.allowed) {
        setEditError(check.reason ?? 'Bu yönetici yetkisi düşürülemez.');
        return;
      }
    }

    const nextAccessLevel: AccessLevel = nextIsAdmin
      ? 'admin'
      : chosenProfile?.baseLevel ?? 'editor';
    const nextModules = nextIsAdmin
      ? null
      : normalizeModulePermissions(chosenProfile?.modules, nextAccessLevel);

    const resolved = resolveEditorRole(editRoleKey, editCustomRoleTitle);
    const nextDiscipline: ApprovalRoleId | 'admin' | null =
      nextAccessLevel === 'viewer'
        ? null
        : editDisciplineRole === ''
          ? null
          : editDisciplineRole;

    setSavingEdit(true);
    setBusyEmail(editor.email);
    try {
      await onUpdateEditorRole(editor.email, {
        label: editLabel.trim(),
        isAdmin: nextIsAdmin,
        roleKey: resolved.roleKey,
        roleTitle: resolved.roleTitle,
        disciplineRole: nextDiscipline,
        accessLevel: nextAccessLevel,
        permissionProfileId: nextIsAdmin ? 'admin' : editProfileId,
        modulePermissions: nextModules,
        companyName: editCompanyInput.trim(),
      });
      setEditingEmail(null);
      setFeedback(
        `${editor.email} (${chosenProfile?.name ?? resolved.roleTitle}) güncellendi.`,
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

    const chosenProfile = profileById.get(profileId);
    const nextIsAdmin = chosenProfile?.baseLevel === 'admin';
    const nextAccessLevel: AccessLevel = nextIsAdmin
      ? 'admin'
      : chosenProfile?.baseLevel ?? 'editor';
    const nextModules = nextIsAdmin
      ? null
      : normalizeModulePermissions(
          chosenProfile?.modules ?? defaultModulesForAccessLevel(nextAccessLevel),
          nextAccessLevel,
        );

    const resolved = resolveEditorRole(roleKey, customRoleTitle);
    const nextDiscipline: ApprovalRoleId | 'admin' | null =
      nextAccessLevel === 'viewer'
        ? null
        : disciplineRole === ''
          ? null
          : disciplineRole;

    setSubmitting(true);
    try {
      await onAddEditor({
        email: normalized,
        label: labelInput.trim(),
        isAdmin: nextIsAdmin,
        roleKey: resolved.roleKey,
        roleTitle: resolved.roleTitle,
        disciplineRole: nextDiscipline,
        accessLevel: nextAccessLevel,
        permissionProfileId: nextIsAdmin ? 'admin' : profileId,
        modulePermissions: nextModules,
        companyName: companyInput.trim(),
      });
      setEmailInput('');
      setLabelInput('');
      setRoleKey('saha_gorevlisi');
      setCustomRoleTitle('');
      setDisciplineRole(defaultAddRole.defaultDisciplineRole ?? '');
      setProfileId('editor');
      setCompanyInput('');
      setFeedback(
        `${normalized} (${chosenProfile?.name ?? resolved.roleTitle}) ekip listesine kaydedildi.`,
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
          <datalist id="editors-drawer-companies-list">
            {subcontractorCompanies.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </datalist>

          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="space-y-3 rounded-2xl border border-[#d6e4dd] bg-white p-4 shadow-[0_4px_16px_rgba(36,61,54,.04)]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#1f3b34]">
              <UserPlus className="h-4 w-4 text-[#236b58]" />
              <span>Yeni Kişi &amp; İzin Profili Ekle</span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="editor-email-input"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                E-posta Adresi (Google veya Kurumsal / Diğer)
              </label>
              <input
                id="editor-email-input"
                type="email"
                required
                value={emailInput}
                onChange={(event) => setEmailInput(event.target.value)}
                placeholder="ad@firma.com veya ornek@gmail.com"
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
                htmlFor="editor-profile-select"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                İzin Profili (Erişim Seviyesi)
              </label>
              <select
                id="editor-profile-select"
                value={profileId}
                onChange={(event) => handleProfileIdChange(event.target.value)}
                className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs font-semibold text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
              >
                {profiles.map((prof) => (
                  <option key={prof.id} value={prof.id}>
                    {prof.name} ({ACCESS_LEVEL_META[prof.baseLevel].shortLabel})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="editor-company-input"
                className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
              >
                Firma / Alt Yüklenici (Opsiyonel)
              </label>
              <input
                id="editor-company-input"
                type="text"
                list="editors-drawer-companies-list"
                value={companyInput}
                onChange={(event) => setCompanyInput(event.target.value)}
                placeholder="Örn. Mekanik Taşeron A.Ş. veya İşveren"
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
                disabled={isNewViewer}
                value={isNewViewer ? '' : disciplineRole}
                onChange={(event) =>
                  setDisciplineRole(event.target.value as DisciplineOptionValue)
                }
                className="h-9 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white disabled:bg-[#f2f6f4] disabled:text-[#7c8f88]"
              >
                {isNewViewer ? (
                  <option value="">Salt Okunur İzleyici (İmza Yok)</option>
                ) : (
                  DISCIPLINE_OPTIONS.map((option) => (
                    <option key={option.value || 'auto'} value={option.value}>
                      {option.label}
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedNewProfile ? (
              <p className="rounded-lg border border-[#e3ece7] bg-[#f8fbf9] px-3 py-2 text-[11px] text-[#4c665e]">
                {selectedNewProfile.description}
              </p>
            ) : null}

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
                const accessLevel = normalizeAccessLevel(
                  editor.accessLevel,
                  editor.isAdmin,
                );
                const assignedProfile = profileById.get(
                  editor.isAdmin
                    ? 'admin'
                    : editor.permissionProfileId || accessLevel,
                );
                const disciplineBadgeLabel =
                  editor.disciplineRole && accessLevel !== 'viewer'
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
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-extrabold',
                            ACCESS_LEVEL_META[accessLevel].badgeClass,
                          )}
                        >
                          {accessLevel === 'viewer' ? (
                            <Eye className="h-2.5 w-2.5" />
                          ) : accessLevel === 'admin' ? (
                            <ShieldCheck className="h-2.5 w-2.5" />
                          ) : (
                            <Shield className="h-2.5 w-2.5" />
                          )}
                          {assignedProfile?.name ??
                            ACCESS_LEVEL_META[accessLevel].shortLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {editor.companyName ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#e4d7be] bg-[#fdfaf1] px-2 py-0.5 text-[10px] font-bold text-[#7c5821]">
                          <Building2 className="h-2.5 w-2.5 shrink-0" />
                          {editor.companyName}
                        </span>
                      ) : null}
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
                            htmlFor="editor-inline-profile-select"
                            className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                          >
                            İzin Profili
                          </label>
                          <select
                            id="editor-inline-profile-select"
                            disabled={editor.isAdmin && !demoteCheck.allowed}
                            value={editProfileId}
                            onChange={(event) =>
                              handleEditProfileChange(event.target.value)
                            }
                            className="h-8 w-full rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs font-semibold text-[#203230] outline-none focus:border-[#236b58] disabled:bg-[#eef2f0]"
                          >
                            {profiles.map((prof) => (
                              <option key={prof.id} value={prof.id}>
                                {prof.name} (
                                {ACCESS_LEVEL_META[prof.baseLevel].shortLabel})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="editor-inline-company-input"
                            className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                          >
                            Firma / Alt Yüklenici
                          </label>
                          <input
                            id="editor-inline-company-input"
                            type="text"
                            list="editors-drawer-companies-list"
                            value={editCompanyInput}
                            onChange={(event) =>
                              setEditCompanyInput(event.target.value)
                            }
                            placeholder="Firma adı (opsiyonel)"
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
                            disabled={isEditViewer}
                            value={isEditViewer ? '' : editDisciplineRole}
                            onChange={(event) =>
                              setEditDisciplineRole(
                                event.target.value as DisciplineOptionValue,
                              )
                            }
                            className="h-8 w-full rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] disabled:bg-[#eef2f0] disabled:text-[#7c8f88]"
                          >
                            {isEditViewer ? (
                              <option value="">
                                Salt Okunur İzleyici (İmza Yok)
                              </option>
                            ) : (
                              DISCIPLINE_OPTIONS.map((option) => (
                                <option
                                  key={option.value || 'auto'}
                                  value={option.value}
                                >
                                  {option.label}
                                </option>
                              ))
                            )}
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
