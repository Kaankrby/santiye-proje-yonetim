'use client';

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SyntheticEvent,
} from 'react';
import {
  ClipboardList,
  ImagePlus,
  Maximize2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  COVER_FOCAL_POINTS,
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_SUBTITLE,
  isSafeCoverImageUrl,
  resolveHeroCopy,
  type CoverFocalPoint,
  type ProjectProfile,
} from '@/lib/project-profile';
import { cn } from '@/lib/utils';

const FOCAL_LABELS: Record<CoverFocalPoint, string> = {
  top: 'Üst Kadraj',
  center: 'Orta Kadraj',
  bottom: 'Alt Kadraj',
};

const FOCAL_BG_POSITIONS: Record<CoverFocalPoint, string> = {
  top: 'center 18%',
  center: 'center center',
  bottom: 'center 82%',
};

export async function compressProjectCoverImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Görsel verisi boş.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Geçersiz görsel dosyası.'));
      img.onload = () => {
        const maxWidth = 1600;
        const maxHeight = 960;
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

type HeroDraft = {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  coverImageUrl: string;
  coverCaption: string;
  coverFocalPoint: CoverFocalPoint;
};

function draftFromProfile(profile: ProjectProfile): HeroDraft {
  return {
    heroEyebrow: profile.heroEyebrow,
    heroTitle: profile.heroTitle,
    heroSubtitle: profile.heroSubtitle,
    coverImageUrl: profile.coverImageUrl,
    coverCaption: profile.coverCaption,
    coverFocalPoint: profile.coverFocalPoint,
  };
}

export function ProjectHeroBanner({
  profile,
  projectName,
  projectCode,
  projectLocation,
  hasActivePackage,
  isOverview,
  canEdit,
  canOpenPlan = true,
  canCreateRecord = true,
  onOpenPlan,
  onOpenNewRecord,
  onSaveProfile,
}: {
  profile: ProjectProfile;
  projectName: string;
  projectCode: string;
  projectLocation?: string;
  hasActivePackage: boolean;
  isOverview: boolean;
  canEdit: boolean;
  canOpenPlan?: boolean;
  canCreateRecord?: boolean;
  onOpenPlan: () => void;
  onOpenNewRecord: () => void;
  onSaveProfile: (next: ProjectProfile) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<HeroDraft>(() =>
    draftFromProfile(profile),
  );
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const activeFields = editing ? draft : profile;
  const heroCopy = resolveHeroCopy(activeFields, {
    projectName,
    hasActivePackage,
  });
  const validCoverUrl = isSafeCoverImageUrl(activeFields.coverImageUrl)
    ? activeFields.coverImageUrl.trim()
    : '';
  const showArtisticCover = isOverview && Boolean(validCoverUrl);
  const bgPosition =
    FOCAL_BG_POSITIONS[activeFields.coverFocalPoint] ?? 'center center';
  const coverPlaqueLabel =
    activeFields.coverCaption.trim() ||
    projectLocation?.trim() ||
    profile.location.trim() ||
    projectCode;

  function openEditor() {
    setDraft(draftFromProfile(profile));
    setErrorMessage(null);
    setEditing(true);
  }

  function closeEditor() {
    setDraft(draftFromProfile(profile));
    setErrorMessage(null);
    setEditing(false);
  }

  async function handleCoverFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    setErrorMessage(null);
    try {
      const compressed = await compressProjectCoverImage(file);
      setDraft((cur) => ({ ...cur, coverImageUrl: compressed }));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Görsel işlenemedi.',
      );
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (!canEdit || saving) return;
    const trimmedUrl = draft.coverImageUrl.trim();
    if (trimmedUrl && !isSafeCoverImageUrl(trimmedUrl)) {
      setErrorMessage(
        'Kapak görseli için geçerli bir görsel dosyası veya https:// bağlantısı girin.',
      );
      return;
    }
    setSaving(true);
    setErrorMessage(null);
    try {
      await onSaveProfile({
        ...profile,
        heroEyebrow: draft.heroEyebrow.trim(),
        heroTitle: draft.heroTitle.trim(),
        heroSubtitle: draft.heroSubtitle.trim(),
        coverImageUrl: trimmedUrl,
        coverCaption: draft.coverCaption.trim(),
        coverFocalPoint: draft.coverFocalPoint,
        updatedAt: new Date().toISOString(),
      });
      setEditing(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Başlık ve görsel kaydedilemedi.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      {showArtisticCover ? (
        <section
          aria-label="Proje vitrin başlığı"
          className="group relative overflow-hidden rounded-[22px] border border-[#1d3e34]/20 bg-[#122b24] shadow-[0_20px_50px_rgba(18,43,36,0.15)]"
        >
          {/* Mobile top architectural plate */}
          <div className="relative h-48 w-full overflow-hidden lg:hidden">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
              style={{
                backgroundImage: `url(${JSON.stringify(validCoverUrl)})`,
                backgroundPosition: bgPosition,
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#122b24] via-[#122b24]/25 to-transparent"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Proje kapak görselini büyüt"
              className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0e231d]/65 px-2.5 py-1 text-[10px] font-semibold text-[#eef6f2] backdrop-blur-md transition hover:bg-[#0e231d]/85"
            >
              <Maximize2 className="h-3 w-3 text-[#e4be77]" />
              <span>Büyüt</span>
            </button>
          </div>

          {/* Desktop full-bleed artistic architectural background */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden bg-cover transition-transform duration-700 ease-out group-hover:scale-[1.018] lg:block"
            style={{
              backgroundImage: `url(${JSON.stringify(validCoverUrl)})`,
              backgroundPosition: bgPosition,
            }}
          />
          {/* Desktop layered emerald editorial veil: crisp typography left, luminous architecture right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{
              background:
                'linear-gradient(100deg, rgba(14,37,30,0.96) 0%, rgba(18,46,38,0.91) 36%, rgba(20,51,42,0.58) 57%, rgba(16,42,35,0.16) 78%, rgba(14,37,30,0.06) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{
              background:
                'linear-gradient(to top, rgba(12,31,25,0.55) 0%, rgba(12,31,25,0.08) 38%, rgba(12,31,25,0.12) 100%)',
            }}
          />
          {/* Subtle architectural drawing-sheet hairline frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 hidden rounded-[15px] border border-white/12 lg:block"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-5 top-5 hidden h-5 w-5 border-r-2 border-t-2 border-[#e4be77]/65 lg:block"
          />

          {/* Content Grid */}
          <div className="relative z-10 grid items-end gap-5 px-5 pb-6 pt-2 sm:px-7 sm:pb-7 lg:min-h-[285px] lg:grid-cols-12 lg:px-9 lg:py-9">
            <div className="min-w-0 lg:col-span-7 xl:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <p className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#e6c37d]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#e6c37d] shadow-[0_0_8px_rgba(230,195,125,0.75)]" />
                  {heroCopy.eyebrow}
                </p>
                {canEdit && !editing ? (
                  <button
                    type="button"
                    onClick={openEditor}
                    className="no-print inline-flex items-center gap-1 rounded-full border border-white/18 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#d9ebe3] backdrop-blur-xs transition hover:border-white/35 hover:bg-white/20 hover:text-white"
                    title="Ana sayfa başlığını ve kapak görselini düzenle"
                  >
                    <Pencil className="h-2.5 w-2.5 text-[#e6c37d]" />
                    <span>Özelleştir</span>
                  </button>
                ) : null}
              </div>

              <h1 className="mt-2.5 max-w-[18ch] break-words text-[26px] font-semibold leading-[1.06] tracking-[-0.035em] text-[#faf8f1] sm:max-w-[22ch] sm:text-[34px] xl:text-[40px]">
                {heroCopy.title}
              </h1>

              <p className="mt-3 max-w-[540px] text-[13px] leading-[1.6] text-[#cadcd5] sm:text-[14px]">
                {heroCopy.subtitle}
              </p>

              <div className="no-print mt-5 flex flex-wrap items-center gap-2.5">
                {canOpenPlan ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 border-white/25 bg-white/12 text-[#f6faf8] backdrop-blur-md hover:border-white/40 hover:bg-white/20 hover:text-white sm:h-9"
                    onClick={onOpenPlan}
                  >
                    <ClipboardList className="h-4 w-4" /> Ana iş planı
                  </Button>
                ) : null}
                {canCreateRecord ? (
                  <Button
                    type="button"
                    className="h-10 bg-[#dca852] font-bold text-[#132c25] shadow-[0_10px_24px_rgba(0,0,0,0.26)] hover:bg-[#e7b766] sm:h-9"
                    onClick={onOpenNewRecord}
                  >
                    <Plus className="h-4 w-4" /> Yeni kayıt
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Desktop architectural image caption & lightbox trigger */}
            <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:items-end lg:justify-end">
              <div className="inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-white/18 bg-[#0e241d]/68 px-3.5 py-2 text-right backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.22)]">
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#e6c37d]">
                    {projectCode}
                  </p>
                  <p className="truncate text-[12px] font-medium text-[#edf5f1]">
                    {coverPlaqueLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Proje kapak görselini tam ekran görüntüle"
                  title="Görseli büyüt"
                  className="no-print flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/18 bg-white/10 text-[#f3f8f5] transition hover:bg-white/22"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="page-heading">
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-2">
              <p className="eyebrow">
                <span className="h-1.5 w-1.5 rounded-full bg-[#d29d47]" />{' '}
                {heroCopy.eyebrow}
              </p>
              {canEdit && !editing ? (
                <button
                  type="button"
                  onClick={openEditor}
                  className="no-print inline-flex items-center gap-1 rounded-full border border-[#d6e2dc] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#48655c] transition hover:border-[#9dc0b1] hover:bg-[#f0f7f3] hover:text-[#1e4b3e]"
                  title="Ana sayfa başlığını ve kapak görselini özelleştir"
                >
                  <Pencil className="h-2.5 w-2.5 text-[#b5812f]" />
                  <span>{isOverview ? 'Başlık & Görsel' : 'Başlığı Düzenle'}</span>
                </button>
              ) : null}
            </div>
            <h1>{heroCopy.title}</h1>
            <p className="page-lead">{heroCopy.subtitle}</p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            {canOpenPlan ? (
              <Button
                variant="outline"
                className="h-10 border-[#d2ddda] bg-white text-[#355b50] sm:h-9"
                onClick={onOpenPlan}
              >
                <ClipboardList className="h-4 w-4" /> Ana iş planı
              </Button>
            ) : null}
            {canCreateRecord ? (
              <Button
                className="h-10 bg-[#236b58] text-white shadow-[0_8px_20px_rgba(35,107,88,.18)] hover:bg-[#1d594a] sm:h-9"
                onClick={onOpenNewRecord}
              >
                <Plus className="h-4 w-4" /> Yeni kayıt
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {/* Inline Hero Text & Cover Visual Customizer */}
      {editing && canEdit ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          aria-label="Ana sayfa başlık ve kapak görseli düzenleyici"
          className="no-print rounded-2xl border border-[#b9d9ca] bg-white p-4 shadow-[0_12px_30px_rgba(24,53,46,0.08)] sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eaf1ed] pb-3">
            <div>
              <p className="text-xs font-extrabold text-[#18352e]">
                Ana Sayfa Başlığı &amp; Proje Görselini Özelleştir
              </p>
              <p className="text-[11px] text-[#5e756e]">
                Yazdığınız metinler ve eklediğiniz kapak görseli yukarıda anlık
                önizlenir; kaydettiğinizde bulut proje künyesine işlenir.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setDraft((cur) => ({
                    ...cur,
                    heroEyebrow: '',
                    heroTitle: '',
                    heroSubtitle: '',
                  }))
                }
                className="h-8 gap-1 border-[#d6e1dc] text-[11px] text-[#456158]"
              >
                <RotateCcw className="h-3 w-3" /> Varsayılan Metinler
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeEditor}
                className="h-8 text-[11px]"
              >
                Vazgeç
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saving}
                className="h-8 gap-1.5 bg-[#236b58] text-[11px] font-bold text-white hover:bg-[#1a5243]"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Kaydediliyor…' : 'Kaydet'}
              </Button>
            </div>
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#efc4b8] bg-[#fff2ee] px-3 py-2 text-[11px] font-semibold text-[#9e3322]"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="mt-4 grid gap-3.5 md:grid-cols-2">
            <label className="space-y-1 text-[11px] font-semibold text-[#2b4941]">
              <span>Üst Etiket (Eyebrow)</span>
              <input
                type="text"
                placeholder={DEFAULT_HERO_EYEBROW}
                value={draft.heroEyebrow}
                onChange={(e) =>
                  setDraft((cur) => ({ ...cur, heroEyebrow: e.target.value }))
                }
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[#2b4941]">
              <span>Ana Sayfa Başlığı</span>
              <input
                type="text"
                placeholder={`${projectName} iş planı hazır.`}
                value={draft.heroTitle}
                onChange={(e) =>
                  setDraft((cur) => ({ ...cur, heroTitle: e.target.value }))
                }
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[11px] font-semibold text-[#2b4941] md:col-span-2">
              <span>Alt Açıklama Metni</span>
              <textarea
                rows={2}
                placeholder={DEFAULT_HERO_SUBTITLE}
                value={draft.heroSubtitle}
                onChange={(e) =>
                  setDraft((cur) => ({ ...cur, heroSubtitle: e.target.value }))
                }
                className="w-full rounded-lg border border-[#d6e1dc] px-3 py-2 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-[#ebf1ee] pt-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                className="h-9 gap-1.5 border-[#b8d6c8] bg-[#f1f9f5] text-xs font-bold text-[#1f5c4a] hover:bg-[#e3f3ec]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {uploadingCover
                  ? 'Görsel hazırlanıyor…'
                  : draft.coverImageUrl
                    ? 'Kapak Görselini Değiştir'
                    : 'Kapak Görseli Yükle'}
              </Button>
              {draft.coverImageUrl ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDraft((cur) => ({ ...cur, coverImageUrl: '' }))
                  }
                  className="h-9 gap-1 border-[#efc4b8] bg-[#fff5f2] text-xs font-semibold text-[#9e3322] hover:bg-[#ffe8e2]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Kaldır
                </Button>
              ) : null}
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => void handleCoverFileChange(e)}
              />
            </div>

            {draft.coverImageUrl ? (
              <>
                <div className="space-y-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#5e756e]">
                    Görsel Kadrajı
                  </span>
                  <div className="inline-flex rounded-lg border border-[#d6e1dc] bg-[#f7faf8] p-0.5">
                    {COVER_FOCAL_POINTS.map((point) => (
                      <button
                        key={point}
                        type="button"
                        onClick={() =>
                          setDraft((cur) => ({
                            ...cur,
                            coverFocalPoint: point,
                          }))
                        }
                        className={cn(
                          'rounded-md px-2.5 py-1 text-[11px] font-semibold transition',
                          draft.coverFocalPoint === point
                            ? 'bg-[#236b58] text-white shadow-xs'
                            : 'text-[#436057] hover:text-[#18352e]',
                        )}
                      >
                        {FOCAL_LABELS[point]}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="min-w-[200px] flex-1 space-y-1 text-[11px] font-semibold text-[#2b4941]">
                  <span>Görsel Alt Yazısı (Plaket)</span>
                  <input
                    type="text"
                    placeholder="Örn. Dış Cephe Render · Ümraniye Yerleşkesi"
                    value={draft.coverCaption}
                    onChange={(e) =>
                      setDraft((cur) => ({
                        ...cur,
                        coverCaption: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
                  />
                </label>
              </>
            ) : null}
          </div>
        </form>
      ) : null}

      {/* Fullscreen Architectural Cover Lightbox */}
      {lightboxOpen && validCoverUrl ? (
        <dialog
          open
          aria-label="Proje kapak görseli önizleme"
          className="fixed inset-0 z-90 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-[#0a1a15]/88 p-4 backdrop-blur-md sm:p-8"
        >
          <button
            type="button"
            aria-label="Önizlemeyi kapat"
            onClick={() => setLightboxOpen(false)}
            className="absolute inset-0 cursor-default"
          />
          <figure className="relative z-10 m-0 flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#102720] shadow-2xl">
            <figcaption className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <div className="min-w-0">
                <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#e6c37d]">
                  {projectCode} · {heroCopy.eyebrow}
                </p>
                <p className="truncate text-sm font-semibold text-[#f5f8f6]">
                  {coverPlaqueLabel || projectName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Kapat"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </figcaption>
            <div
              aria-hidden="true"
              className="aspect-[16/9] w-full bg-[#0b1c17] bg-contain bg-center bg-no-repeat"
              style={{
                backgroundImage: `url(${JSON.stringify(validCoverUrl)})`,
              }}
            />
          </figure>
        </dialog>
      ) : null}
    </div>
  );
}
