'use client';

import { useMemo, useState, type SyntheticEvent } from 'react';
import {
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  ACCESS_LEVEL_META,
  PERMISSION_MODULES,
  PERMISSION_MODULE_IDS,
  defaultModulesForAccessLevel,
  normalizeAccessLevel,
  normalizeModulePermissions,
  slugifyProfileId,
  summarizeModulePermissions,
  type AccessLevel,
  type ModulePermissionLevel,
  type ModulePermissions,
  type PermissionModuleId,
  type PermissionProfile,
} from '@/lib/permissions';
import type { LiveAllowedEditor } from '@/lib/supabase-live';
import { cn } from '@/lib/utils';

type AccessFilter = 'all' | AccessLevel;

const CUSTOM_BASE_LEVEL_OPTIONS: ReadonlyArray<{
  value: Exclude<AccessLevel, 'admin'>;
  label: string;
  hint: string;
}> = [
  {
    value: 'subcontractor',
    label: 'Alt Yüklenici',
    hint: 'Taşeron firmalar için seçili modüllerde düzenleme, hassas ekranlarda gizlilik',
  },
  {
    value: 'viewer',
    label: 'İzleyici (Salt Okunur)',
    hint: 'İşveren, müşavir veya denetçi için kesin salt okunur erişim (yazma kapalı)',
  },
  {
    value: 'editor',
    label: 'Düzenleyici (Saha Ekibi)',
    hint: 'İç ekip ve teknik ofis rolleri için özelleştirilebilir modül yetkileri',
  },
];

function modulesEqual(a: ModulePermissions, b: ModulePermissions): boolean {
  return PERMISSION_MODULE_IDS.every((id) => a[id] === b[id]);
}

function getEffectiveMemberModules(
  member: LiveAllowedEditor,
  profileById: Map<string, PermissionProfile>,
): ModulePermissions {
  const accessLevel = normalizeAccessLevel(member.accessLevel, member.isAdmin);
  if (member.isAdmin) {
    return defaultModulesForAccessLevel('admin');
  }
  if (member.modulePermissions) {
    return normalizeModulePermissions(member.modulePermissions, accessLevel);
  }
  const assignedProfile = member.permissionProfileId
    ? profileById.get(member.permissionProfileId)
    : undefined;
  if (assignedProfile) {
    return normalizeModulePermissions(assignedProfile.modules, accessLevel);
  }
  return defaultModulesForAccessLevel(accessLevel);
}

function PermissionPill({ level }: { level: ModulePermissionLevel }) {
  if (level === 'edit') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#b7dccb] bg-[#e7f5ef] px-1.5 py-0.5 text-[10px] font-bold text-[#174d3d]">
        <Pencil className="h-2.5 w-2.5" />
        Düzenle
      </span>
    );
  }
  if (level === 'view') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#c3d9ec] bg-[#eef6fc] px-1.5 py-0.5 text-[10px] font-bold text-[#1f527d]">
        <Eye className="h-2.5 w-2.5" />
        İzle
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-[#e6dcd8] bg-[#faf6f5] px-1.5 py-0.5 text-[10px] font-semibold text-[#8c6b64]">
      <EyeOff className="h-2.5 w-2.5" />
      Gizli
    </span>
  );
}

export function PermissionProfilesPanel({
  profiles,
  teamMembers,
  canManage,
  isLive,
  onSaveProfiles,
  onSyncProfileMembers,
  onJumpToTeamMember,
}: {
  profiles: PermissionProfile[];
  teamMembers: LiveAllowedEditor[];
  canManage: boolean;
  isLive: boolean;
  onSaveProfiles: (next: PermissionProfile[]) => Promise<void> | void;
  onSyncProfileMembers?: (
    profile: PermissionProfile,
  ) => Promise<{ updatedCount: number }>;
  onJumpToTeamMember?: (email: string) => void;
}) {
  const initialProfile = profiles[0] ?? null;
  const [selectedId, setSelectedId] = useState<string>(
    initialProfile?.id ?? 'subcontractor',
  );
  const [draftName, setDraftName] = useState<string>(
    initialProfile?.name ?? '',
  );
  const [draftDescription, setDraftDescription] = useState<string>(
    initialProfile?.description ?? '',
  );
  const [draftModules, setDraftModules] = useState<ModulePermissions>(() =>
    initialProfile
      ? { ...initialProfile.modules }
      : defaultModulesForAccessLevel('subcontractor'),
  );
  const [dirty, setDirty] = useState(false);

  // Create custom profile form
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileBase, setNewProfileBase] =
    useState<Exclude<AccessLevel, 'admin'>>('subcontractor');
  const [newProfileDescription, setNewProfileDescription] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Audit matrix filters
  const [auditQuery, setAuditQuery] = useState('');
  const [auditLevelFilter, setAuditLevelFilter] = useState<AccessFilter>('all');

  const profileById = useMemo(
    () => new Map(profiles.map((p) => [p.id, p])),
    [profiles],
  );

  const activeProfile =
    profileById.get(selectedId) ?? profiles[0] ?? null;

  const memberCountsByProfile = useMemo(() => {
    const counts = new Map<string, number>();
    for (const member of teamMembers) {
      const pid = member.isAdmin
        ? 'admin'
        : member.permissionProfileId ||
          normalizeAccessLevel(member.accessLevel, false);
      counts.set(pid, (counts.get(pid) ?? 0) + 1);
    }
    return counts;
  }, [teamMembers]);

  const accessSummary = useMemo(() => {
    let admins = 0;
    let editors = 0;
    let subcontractors = 0;
    let viewers = 0;
    for (const member of teamMembers) {
      const level = normalizeAccessLevel(member.accessLevel, member.isAdmin);
      if (level === 'admin') admins += 1;
      else if (level === 'subcontractor') subcontractors += 1;
      else if (level === 'viewer') viewers += 1;
      else editors += 1;
    }
    return { admins, editors, subcontractors, viewers };
  }, [teamMembers]);

  const filteredAuditMembers = useMemo(() => {
    const q = auditQuery.trim().toLocaleLowerCase('tr-TR');
    return teamMembers.filter((member) => {
      const level = normalizeAccessLevel(member.accessLevel, member.isAdmin);
      if (auditLevelFilter !== 'all' && level !== auditLevelFilter) {
        return false;
      }
      if (!q) return true;
      const profileName =
        profileById.get(member.permissionProfileId || level)?.name ?? '';
      return `${member.label} ${member.email} ${member.roleTitle} ${member.companyName ?? ''} ${profileName}`
        .toLocaleLowerCase('tr-TR')
        .includes(q);
    });
  }, [teamMembers, auditQuery, auditLevelFilter, profileById]);

  function selectProfile(profile: PermissionProfile) {
    setSelectedId(profile.id);
    setDraftName(profile.name);
    setDraftDescription(profile.description);
    setDraftModules({ ...profile.modules });
    setDirty(false);
    setFeedback(null);
    setErrorMessage(null);
  }

  function handleModuleLevelChange(
    moduleId: PermissionModuleId,
    nextLevel: ModulePermissionLevel,
  ) {
    if (!activeProfile || !canManage || activeProfile.id === 'admin') return;
    if (activeProfile.baseLevel === 'viewer' && nextLevel === 'edit') return;
    const modMeta = PERMISSION_MODULES.find((m) => m.id === moduleId);
    if (modMeta && !modMeta.allowEdit && nextLevel === 'edit') return;

    setDraftModules((prev) => ({ ...prev, [moduleId]: nextLevel }));
    setDirty(true);
    setFeedback(null);
    setErrorMessage(null);
  }

  function handleApplyPreset(preset: 'all-view' | 'subcontractor' | 'all-edit') {
    if (!activeProfile || !canManage || activeProfile.id === 'admin') return;
    let next: ModulePermissions;
    if (preset === 'all-view') {
      next = defaultModulesForAccessLevel('viewer');
    } else if (preset === 'subcontractor') {
      next = normalizeModulePermissions(
        defaultModulesForAccessLevel('subcontractor'),
        activeProfile.baseLevel,
      );
    } else {
      next = normalizeModulePermissions(
        defaultModulesForAccessLevel('editor'),
        activeProfile.baseLevel,
      );
    }
    setDraftModules(next);
    setDirty(true);
    setFeedback(null);
    setErrorMessage(null);
  }

  async function handleSaveActiveProfile(syncMembers: boolean) {
    if (!activeProfile || !canManage || activeProfile.id === 'admin') return;
    const cleanName = activeProfile.isSystem
      ? activeProfile.name
      : draftName.trim() || activeProfile.name;
    const updatedProfile: PermissionProfile = {
      ...activeProfile,
      name: cleanName,
      description: draftDescription.trim() || activeProfile.description,
      modules: normalizeModulePermissions(draftModules, activeProfile.baseLevel),
      updatedAt: new Date().toISOString(),
    };
    const nextProfiles = profiles.map((p) =>
      p.id === activeProfile.id ? updatedProfile : p,
    );

    setSaving(true);
    setFeedback(null);
    setErrorMessage(null);
    try {
      await onSaveProfiles(nextProfiles);
      let syncedCount = 0;
      if (syncMembers && onSyncProfileMembers) {
        const result = await onSyncProfileMembers(updatedProfile);
        syncedCount = result.updatedCount;
      }
      setDraftName(updatedProfile.name);
      setDraftDescription(updatedProfile.description);
      setDraftModules({ ...updatedProfile.modules });
      setDirty(false);
      setFeedback(
        syncMembers && syncedCount > 0
          ? `"${updatedProfile.name}" profili kaydedildi ve bağlı ${syncedCount} kullanıcıya uygulandı.`
          : `"${updatedProfile.name}" izin profili kaydedildi.`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'İzin profili kaydedilemedi.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateCustomProfile(event: SyntheticEvent) {
    event.preventDefault();
    if (!canManage) return;
    const cleanName = newProfileName.trim();
    if (!cleanName) {
      setErrorMessage('Yeni profil için bir ad girmelisiniz.');
      return;
    }
    const existingIds = new Set(profiles.map((p) => p.id));
    const newId = slugifyProfileId(cleanName, existingIds);
    const created: PermissionProfile = {
      id: newId,
      name: cleanName,
      description:
        newProfileDescription.trim() ||
        ACCESS_LEVEL_META[newProfileBase].description,
      baseLevel: newProfileBase,
      isSystem: false,
      modules: defaultModulesForAccessLevel(newProfileBase),
      updatedAt: new Date().toISOString(),
    };
    const nextProfiles = [...profiles, created];

    setSaving(true);
    setErrorMessage(null);
    setFeedback(null);
    try {
      await onSaveProfiles(nextProfiles);
      setCreatingOpen(false);
      setNewProfileName('');
      setNewProfileDescription('');
      setNewProfileBase('subcontractor');
      selectProfile(created);
      setFeedback(
        `"${created.name}" özel izin profili oluşturuldu. Modül yetkilerini düzenleyip ekibe atayabilirsiniz.`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Yeni profil oluşturulamadı.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDuplicateProfile(source: PermissionProfile) {
    if (!canManage) return;
    const baseLevel: Exclude<AccessLevel, 'admin'> =
      source.baseLevel === 'admin' ? 'editor' : source.baseLevel;
    const copyName = `${source.name} (Kopya)`;
    const existingIds = new Set(profiles.map((p) => p.id));
    const newId = slugifyProfileId(copyName, existingIds);
    const created: PermissionProfile = {
      id: newId,
      name: copyName,
      description: source.description,
      baseLevel,
      isSystem: false,
      modules: normalizeModulePermissions(source.modules, baseLevel),
      updatedAt: new Date().toISOString(),
    };
    setSaving(true);
    setErrorMessage(null);
    setFeedback(null);
    try {
      await onSaveProfiles([...profiles, created]);
      selectProfile(created);
      setFeedback(`"${created.name}" kopya profil olarak eklendi.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Profil kopyalanamadı.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCustomProfile(target: PermissionProfile) {
    if (!canManage || target.isSystem) return;
    const assignedCount = memberCountsByProfile.get(target.id) ?? 0;
    if (assignedCount > 0) {
      setErrorMessage(
        `"${target.name}" profili şu anda ${assignedCount} kişiye atanmış. Silmeden önce Ekip sekmesinden bu kişilerin profilini değiştirin.`,
      );
      return;
    }
    const nextProfiles = profiles.filter((p) => p.id !== target.id);
    setSaving(true);
    setErrorMessage(null);
    setFeedback(null);
    try {
      await onSaveProfiles(nextProfiles);
      const fallback = nextProfiles[0];
      if (fallback) selectProfile(fallback);
      setFeedback(`"${target.name}" özel profili silindi.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Profil silinemedi.',
      );
    } finally {
      setSaving(false);
    }
  }

  const effectiveDraftModules = activeProfile
    ? dirty
      ? draftModules
      : activeProfile.modules
    : defaultModulesForAccessLevel('subcontractor');

  const isLockedAdminProfile = activeProfile?.id === 'admin';
  const assignedToActive = activeProfile
    ? (memberCountsByProfile.get(activeProfile.id) ?? 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Top KPI & RLS Security Banner */}
      <section className="rounded-3xl border border-[#d6e4dd] bg-white p-5 shadow-[0_6px_22px_rgba(32,56,49,.05)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#236b58]">
              Rol & İzin Denetim Merkezi · Supabase RLS Korumalı
            </p>
            <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-[#1f3b34]">
              <Shield className="h-5 w-5 text-[#236b58]" />
              İzin Profilleri & Modül Erişim Matrisi
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#526a62]">
              Yönetici, Düzenleyici, Alt Yüklenici ve İzleyici (Salt Okunur)
              profillerini buradan özelleştirebilir; taşeron firmalar veya
              işveren denetçileri için özel modül profilleri oluşturabilirsiniz.
              {isLive
                ? ' İzleyici ve gizli modül kısıtları yalnızca arayüzde değil, Supabase veritabanı RLS katmanında da zorlanır.'
                : ' Demo modunda değişiklikler tarayıcınızda anında önizlenir.'}
            </p>
          </div>
          {canManage ? (
            <Button
              type="button"
              onClick={() => {
                setCreatingOpen((prev) => !prev);
                setErrorMessage(null);
              }}
              className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1c5747]"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Özel Profil
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4e1db] bg-[#f5faf7] px-3 py-1.5 text-[11px] font-semibold text-[#476159]">
              <Lock className="h-3.5 w-3.5 text-[#236b58]" />
              Yalnızca yöneticiler profil düzenleyebilir
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-2xl border border-[#e0ebe5] bg-[#f8fbf9] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#59736a]">
              Tanımlı Profil
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-[#1f3b34]">
              {profiles.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[#cce3d9] bg-[#eef8f3] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#1d5a47]">
              Yönetici
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-[#174d3d]">
              {accessSummary.admins}
            </p>
          </div>
          <div className="rounded-2xl border border-[#d5e8df] bg-[#f4fbf8] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#286350]">
              Düzenleyici
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-[#1f5c4a]">
              {accessSummary.editors}
            </p>
          </div>
          <div className="rounded-2xl border border-[#f0dbb1] bg-[#fffaf0] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8d5c16]">
              Alt Yüklenici
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-[#8d5c16]">
              {accessSummary.subcontractors}
            </p>
          </div>
          <div className="rounded-2xl border border-[#c6dced] bg-[#f2f8fd] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#1f527d]">
              İzleyici (Salt Okunur)
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-[#1f527d]">
              {accessSummary.viewers}
            </p>
          </div>
        </div>

        {/* Inline Custom Profile Creation Form */}
        {creatingOpen && canManage ? (
          <form
            onSubmit={(event) => void handleCreateCustomProfile(event)}
            className="mt-4 space-y-3 rounded-2xl border border-[#bfd8cd] bg-[#f5faf7] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#1f3b34]">
                Yeni Özel İzin Profili Oluştur
              </p>
              <button
                type="button"
                onClick={() => setCreatingOpen(false)}
                className="rounded-lg p-1 text-[#556d65] hover:bg-white"
                aria-label="Yeni profil formunu kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1">
                <label
                  htmlFor="new-permission-profile-name"
                  className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#4c665e]"
                >
                  Profil Adı
                </label>
                <input
                  id="new-permission-profile-name"
                  type="text"
                  required
                  value={newProfileName}
                  onChange={(event) => setNewProfileName(event.target.value)}
                  placeholder="Örn. Mekanik Taşeron, İşveren Denetçi…"
                  className="h-9 w-full rounded-lg border border-[#cadcd3] bg-white px-3 text-xs text-[#1f3430] outline-none focus:border-[#236b58]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-permission-profile-base"
                  className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#4c665e]"
                >
                  Temel Erişim Seviyesi
                </label>
                <select
                  id="new-permission-profile-base"
                  value={newProfileBase}
                  onChange={(event) =>
                    setNewProfileBase(
                      event.target.value as Exclude<AccessLevel, 'admin'>,
                    )
                  }
                  className="h-9 w-full rounded-lg border border-[#cadcd3] bg-white px-2.5 text-xs text-[#1f3430] outline-none focus:border-[#236b58]"
                >
                  {CUSTOM_BASE_LEVEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-permission-profile-desc"
                  className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#4c665e]"
                >
                  Kısa Açıklama
                </label>
                <input
                  id="new-permission-profile-desc"
                  type="text"
                  value={newProfileDescription}
                  onChange={(event) =>
                    setNewProfileDescription(event.target.value)
                  }
                  placeholder="Örn. Yalnızca mahal & Kanban düzenler, ihale gizli"
                  className="h-9 w-full rounded-lg border border-[#cadcd3] bg-white px-3 text-xs text-[#1f3430] outline-none focus:border-[#236b58]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-[#526a62]">
                {
                  CUSTOM_BASE_LEVEL_OPTIONS.find(
                    (opt) => opt.value === newProfileBase,
                  )?.hint
                }
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreatingOpen(false)}
                  className="h-8 text-xs"
                >
                  İptal
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="h-8 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1c5747]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Profili Oluştur
                </Button>
              </div>
            </div>
          </form>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-[#f0c9bd] bg-[#fff5f2] px-3.5 py-2.5 text-xs font-semibold text-[#a43825]"
          >
            {errorMessage}
          </p>
        ) : null}

        {feedback ? (
          <output className="mt-3 block rounded-xl border border-[#c6e1d3] bg-[#eef8f2] px-3.5 py-2.5 text-xs font-semibold text-[#1f5c4a]">
            {feedback}
          </output>
        ) : null}
      </section>

      {/* Profile Selector + 9-Module Matrix Studio */}
      <div className="grid gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* Left: Profile List */}
        <aside className="space-y-2.5 rounded-3xl border border-[#d6e4dd] bg-white p-4 shadow-[0_6px_22px_rgba(32,56,49,.04)]">
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#556d65]">
              İzin Profilleri ({profiles.length})
            </p>
          </div>
          <div className="space-y-2">
            {profiles.map((profile) => {
              const isSelected = activeProfile?.id === profile.id;
              const summary = summarizeModulePermissions(profile.modules);
              const memberCount = memberCountsByProfile.get(profile.id) ?? 0;
              const meta = ACCESS_LEVEL_META[profile.baseLevel];

              return (
                <button
                  key={profile.id}
                  type="button"
                  aria-label={`${profile.name} profilini seç`}
                  onClick={() => selectProfile(profile)}
                  className={cn(
                    'w-full rounded-2xl border p-3 text-left transition',
                    isSelected
                      ? 'border-[#236b58] bg-[#f1f9f5] shadow-[0_4px_14px_rgba(35,107,88,.10)]'
                      : 'border-[#e0ebe5] bg-[#fbfdfb] hover:border-[#b7d3c6] hover:bg-white',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#1f3b34]">
                        {profile.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span
                          className={cn(
                            'rounded-full border px-1.5 py-0.5 text-[9px] font-bold',
                            meta.badgeClass,
                          )}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="rounded-full border border-[#dbe6e0] bg-white px-1.5 py-0.5 text-[9px] font-semibold text-[#566e66]">
                          {profile.isSystem ? 'Sistem' : 'Özel'}
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#d6e4dd] bg-white px-2 py-0.5 text-[10px] font-bold text-[#2b4d43]">
                      <Users className="h-2.5 w-2.5" />
                      {memberCount}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-[#597169]">
                    <span className="font-semibold text-[#174d3d]">
                      {summary.editCount} düzenle
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#1f527d]">
                      {summary.viewCount} izle
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#8c6b64]">
                      {summary.noneCount} gizli
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Active Profile Matrix Editor */}
        {activeProfile ? (
          <section className="rounded-3xl border border-[#d6e4dd] bg-white p-5 shadow-[0_6px_22px_rgba(32,56,49,.04)]">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e8f0ec] pb-4">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold',
                      ACCESS_LEVEL_META[activeProfile.baseLevel].badgeClass,
                    )}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {ACCESS_LEVEL_META[activeProfile.baseLevel].label}
                  </span>
                  <span className="rounded-full border border-[#dbe6e0] bg-[#f7fbf9] px-2.5 py-0.5 text-[10px] font-bold text-[#3f5d54]">
                    Atanan kişi: {assignedToActive}
                  </span>
                  {isLockedAdminProfile ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#d4e1db] bg-[#f4f8f6] px-2.5 py-0.5 text-[10px] font-bold text-[#3c564e]">
                      <Lock className="h-3 w-3" /> Sistem Kilitli (Tam Yetki)
                    </span>
                  ) : null}
                </div>

                {!activeProfile.isSystem && canManage ? (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="active-profile-name-input"
                        className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                      >
                        Profil Adı
                      </label>
                      <input
                        id="active-profile-name-input"
                        type="text"
                        value={dirty ? draftName : activeProfile.name}
                        onChange={(event) => {
                          setDraftName(event.target.value);
                          if (!dirty) {
                            setDraftDescription(activeProfile.description);
                            setDraftModules({ ...activeProfile.modules });
                          }
                          setDirty(true);
                        }}
                        className="h-8 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs font-semibold text-[#1f3430] outline-none focus:border-[#236b58] focus:bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="active-profile-desc-input"
                        className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                      >
                        Açıklama
                      </label>
                      <input
                        id="active-profile-desc-input"
                        type="text"
                        value={
                          dirty ? draftDescription : activeProfile.description
                        }
                        onChange={(event) => {
                          setDraftDescription(event.target.value);
                          if (!dirty) {
                            setDraftName(activeProfile.name);
                            setDraftModules({ ...activeProfile.modules });
                          }
                          setDirty(true);
                        }}
                        className="h-8 w-full rounded-lg border border-[#d0ded7] bg-[#fbfdfb] px-2.5 text-xs text-[#1f3430] outline-none focus:border-[#236b58] focus:bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <h3 className="text-base font-bold text-[#1f3b34]">
                      {activeProfile.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#546d65]">
                      {activeProfile.description}
                    </p>
                  </div>
                )}
              </div>

              {canManage ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleDuplicateProfile(activeProfile)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d4e1db] bg-[#f8fbf9] px-2.5 py-1.5 text-[11px] font-bold text-[#2b5447] transition hover:bg-[#edf6f1] disabled:opacity-50"
                  >
                    <Copy className="h-3 w-3" />
                    Kopyala
                  </button>
                  {!activeProfile.isSystem ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void handleDeleteCustomProfile(activeProfile)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#f0c9bd] bg-[#fff7f4] px-2.5 py-1.5 text-[11px] font-bold text-[#9e3322] transition hover:bg-[#ffebe5] disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      Sil
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Quick Presets Row */}
            {canManage && !isLockedAdminProfile ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e6efe9] bg-[#f9fcfa] px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-[#4c675e]">
                  Hızlı şablon uygula:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('all-view')}
                    className="rounded-lg border border-[#c3d9ec] bg-[#eef6fc] px-2.5 py-1 text-[10px] font-bold text-[#1f527d] transition hover:bg-[#e1effa]"
                  >
                    Tümünü İzleyici Yap
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('subcontractor')}
                    className="rounded-lg border border-[#edd29f] bg-[#fff7e4] px-2.5 py-1 text-[10px] font-bold text-[#8d5c16] transition hover:bg-[#fceec9]"
                  >
                    Alt Yüklenici Varsayılanı
                  </button>
                  {activeProfile.baseLevel !== 'viewer' ? (
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('all-edit')}
                      className="rounded-lg border border-[#b7dccb] bg-[#e7f5ef] px-2.5 py-1 text-[10px] font-bold text-[#174d3d] transition hover:bg-[#d8efe4]"
                    >
                      Tümünü Düzenleyici Yap
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* 9-Module Permission Matrix */}
            <div className="mt-4 divide-y divide-[#edf3ef] rounded-2xl border border-[#e0ebe5]">
              {PERMISSION_MODULES.map((mod) => {
                const currentLevel = effectiveDraftModules[mod.id];
                const editForbidden =
                  !mod.allowEdit ||
                  activeProfile.baseLevel === 'viewer' ||
                  isLockedAdminProfile;
                const controlsDisabled = !canManage || isLockedAdminProfile;

                return (
                  <div
                    key={mod.id}
                    className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1f3b34]">
                        {mod.label}
                      </p>
                      <p className="text-[11px] text-[#5c746c]">
                        {mod.description}
                      </p>
                    </div>
                    <fieldset className="m-0 inline-flex shrink-0 items-center rounded-xl border border-[#d6e4dd] bg-[#f6faf8] p-0.5">
                      <legend className="sr-only">
                        {mod.label} erişim seviyesi
                      </legend>
                      <button
                        type="button"
                        disabled={controlsDisabled}
                        onClick={() => handleModuleLevelChange(mod.id, 'none')}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-55',
                          currentLevel === 'none'
                            ? 'bg-[#8c6b64] text-white shadow-sm'
                            : 'text-[#62756f] hover:bg-white',
                        )}
                      >
                        <EyeOff className="h-3 w-3" />
                        Gizli
                      </button>
                      <button
                        type="button"
                        disabled={controlsDisabled}
                        onClick={() => handleModuleLevelChange(mod.id, 'view')}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-55',
                          currentLevel === 'view'
                            ? 'bg-[#1f527d] text-white shadow-sm'
                            : 'text-[#44637a] hover:bg-white',
                        )}
                      >
                        <Eye className="h-3 w-3" />
                        İzleyici
                      </button>
                      <button
                        type="button"
                        disabled={controlsDisabled || editForbidden}
                        title={
                          activeProfile.baseLevel === 'viewer'
                            ? 'İzleyici profilleri veritabanı düzeyinde salt okunurdur.'
                            : !mod.allowEdit
                              ? 'Genel Bakış özet ekranı yalnızca görüntülenebilir.'
                              : undefined
                        }
                        onClick={() => handleModuleLevelChange(mod.id, 'edit')}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40',
                          currentLevel === 'edit'
                            ? 'bg-[#236b58] text-white shadow-sm'
                            : 'text-[#285a4a] hover:bg-white',
                        )}
                      >
                        <Pencil className="h-3 w-3" />
                        Düzenleyici
                      </button>
                    </fieldset>
                  </div>
                );
              })}
            </div>

            {/* Save / Reset Footer */}
            {canManage && !isLockedAdminProfile ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#e8f0ec] pt-4">
                <button
                  type="button"
                  disabled={saving || !dirty}
                  onClick={() => {
                    setDraftName(activeProfile.name);
                    setDraftDescription(activeProfile.description);
                    setDraftModules({ ...activeProfile.modules });
                    setDirty(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4e1db] bg-white px-3 py-1.5 text-xs font-bold text-[#4a645c] transition hover:bg-[#f4f8f6] disabled:opacity-45"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Değişiklikleri Geri Al
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  {assignedToActive > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving || !dirty}
                      onClick={() => void handleSaveActiveProfile(false)}
                      className="h-9 text-xs font-bold"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Yalnızca Profili Kaydet
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    disabled={saving || (!dirty && assignedToActive === 0)}
                    onClick={() => void handleSaveActiveProfile(true)}
                    className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1c5747]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {saving
                      ? 'Kaydediliyor…'
                      : assignedToActive > 0
                        ? `Kaydet & ${assignedToActive} Kişiye Uygula`
                        : 'Profili Kaydet'}
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      {/* Bottom Live Access Audit Matrix */}
      <section className="rounded-3xl border border-[#d6e4dd] bg-white p-5 shadow-[0_6px_22px_rgba(32,56,49,.04)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#236b58]">
              Canlı Erişim Denetim Tablosu
            </p>
            <h3 className="mt-0.5 text-base font-bold text-[#1f3b34]">
              Kim Hangi Modüle Erişebiliyor? ({filteredAuditMembers.length} /{' '}
              {teamMembers.length} kişi)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#6b827a]" />
              <input
                type="search"
                value={auditQuery}
                onChange={(event) => setAuditQuery(event.target.value)}
                placeholder="Kişi, firma veya profil ara…"
                aria-label="Denetim tablosunda kişi ara"
                className="h-8 w-52 rounded-lg border border-[#d0ded7] bg-[#fbfdfb] pl-8 pr-2.5 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white"
              />
            </div>
            <div className="inline-flex items-center rounded-xl border border-[#d6e4dd] bg-[#f6faf8] p-0.5 text-[11px] font-bold">
              {(
                [
                  { id: 'all', label: 'Tümü' },
                  { id: 'admin', label: 'Yönetici' },
                  { id: 'editor', label: 'Düzenleyici' },
                  { id: 'subcontractor', label: 'Alt Yüklenici' },
                  { id: 'viewer', label: 'İzleyici' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAuditLevelFilter(tab.id)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 transition',
                    auditLevelFilter === tab.id
                      ? 'bg-[#236b58] text-white'
                      : 'text-[#4e675f] hover:bg-white',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#e0ebe5]">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#e0ebe5] bg-[#f6faf8] text-[10px] font-bold uppercase tracking-[0.06em] text-[#4e685f]">
                <th className="sticky left-0 z-10 bg-[#f6faf8] px-3.5 py-2.5">
                  Kullanıcı & Profil
                </th>
                {PERMISSION_MODULES.map((mod) => (
                  <th key={mod.id} className="px-2 py-2.5 text-center">
                    {mod.shortLabel}
                  </th>
                ))}
                {onJumpToTeamMember ? (
                  <th className="px-3 py-2.5 text-right">İşlem</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf3ef]">
              {filteredAuditMembers.length === 0 ? (
                <tr>
                  <td
                    colSpan={PERMISSION_MODULES.length + (onJumpToTeamMember ? 2 : 1)}
                    className="px-4 py-8 text-center text-xs text-[#647b73]"
                  >
                    Filtreye uyan ekip üyesi bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredAuditMembers.map((member) => {
                  const accessLevel = normalizeAccessLevel(
                    member.accessLevel,
                    member.isAdmin,
                  );
                  const assignedProfileId = member.isAdmin
                    ? 'admin'
                    : member.permissionProfileId || accessLevel;
                  const assignedProfile = profileById.get(assignedProfileId);
                  const effective = getEffectiveMemberModules(
                    member,
                    profileById,
                  );
                  const hasCustomOverride =
                    !member.isAdmin &&
                    assignedProfile &&
                    !modulesEqual(effective, assignedProfile.modules);

                  return (
                    <tr
                      key={member.email}
                      className="transition hover:bg-[#f9fcfa]"
                    >
                      <th
                        scope="row"
                        aria-label={member.label || member.email}
                        className="sticky left-0 z-10 bg-white px-3.5 py-2.5 text-left align-middle font-normal"
                      >
                        <div className="min-w-[210px] max-w-[260px]">
                          <p className="truncate font-bold text-[#1f3b34]">
                            {member.label || member.email}
                          </p>
                          <p className="truncate text-[10px] text-[#607870]">
                            {member.email}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <span
                              className={cn(
                                'rounded-full border px-1.5 py-0.5 text-[9px] font-bold',
                                ACCESS_LEVEL_META[accessLevel].badgeClass,
                              )}
                            >
                              {assignedProfile?.name ??
                                ACCESS_LEVEL_META[accessLevel].shortLabel}
                            </span>
                            {member.companyName ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-[#e3d7be] bg-[#fdfaf1] px-1.5 py-0.5 text-[9px] font-semibold text-[#795722]">
                                <Building2 className="h-2.5 w-2.5" />
                                {member.companyName}
                              </span>
                            ) : null}
                            {hasCustomOverride ? (
                              <span className="rounded-full border border-[#d6cde8] bg-[#f5f1fc] px-1.5 py-0.5 text-[9px] font-bold text-[#523980]">
                                Kişisel İstisna
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </th>
                      {PERMISSION_MODULES.map((mod) => (
                        <td
                          key={mod.id}
                          className="px-1.5 py-2.5 text-center align-middle"
                        >
                          <PermissionPill level={effective[mod.id]} />
                        </td>
                      ))}
                      {onJumpToTeamMember ? (
                        <td className="px-3 py-2.5 text-right align-middle">
                          <button
                            type="button"
                            onClick={() => onJumpToTeamMember(member.email)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#d6e4dd] bg-[#f8fbf9] px-2.5 py-1 text-[10px] font-bold text-[#235648] transition hover:bg-[#ebf5f0]"
                          >
                            <Pencil className="h-2.5 w-2.5" />
                            Düzenle
                          </button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
