'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Printer, QrCode, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { APP_SHORT_NAME, getPortalUrl } from '@/lib/app-config';
import { buildQrSvgDataUri } from '@/lib/qr-svg';
import type { RoomHandover } from '@/lib/room-handover';
import { cn } from '@/lib/utils';

const noopSubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function buildRoomDeepLink(roomCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : getPortalUrl() || 'https://proje.example.com';
  return `${origin}/?room=${encodeURIComponent(roomCode)}`;
}

export function RoomQrModal({
  rooms,
  title,
  onClose,
}: {
  rooms: RoomHandover[];
  title: string;
  onClose: () => void;
}) {
  const mounted = useSyncExternalStore(
    noopSubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const [copiedCode, setCopiedCode] = useState('');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'placard'>(() =>
    rooms.length === 1 ? 'placard' : 'grid',
  );

  useEffect(() => {
    if (typeof document === 'undefined' || !rooms.length) return;
    document.body.dataset.printMode = 'qr';
    return () => {
      delete document.body.dataset.printMode;
    };
  }, [rooms.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!mounted || typeof document === 'undefined' || !rooms.length) return null;

  async function copyLink(roomCode: string) {
    try {
      await navigator.clipboard.writeText(buildRoomDeepLink(roomCode));
      setCopiedCode(roomCode);
      setTimeout(() => setCopiedCode(''), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return createPortal(
    <div
      id="qr-modal-portal-root"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="QR penceresini kapat"
        className="no-print fixed inset-0 bg-black/60 backdrop-blur-xs"
      />
      <dialog
        open
        id="qr-modal-dialog"
        aria-label={title}
        className="relative z-10 m-0 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl"
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#e5ede9] bg-[#fafcfb] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <QrCode className="h-4 w-4 shrink-0 text-[#236b58]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#203230]">
                {title}
              </p>
              <p className="text-[11px] text-[#556d65]">
                Telefon kamerasıyla okutulduğunda doğrudan ilgili mahal kartı ve
                4 disiplin onay ekranı açılır.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <fieldset
              aria-label="QR yazdırma düzeni"
              className="m-0 inline-flex items-center rounded-lg border border-[#d6e4dd] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                aria-pressed={layoutMode === 'grid'}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[11px] font-bold transition',
                  layoutMode === 'grid'
                    ? 'bg-[#236b58] text-white'
                    : 'text-[#486259] hover:bg-[#f2f7f4]',
                )}
              >
                A4 Çoklu Etiket (6/Sayfa)
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('placard')}
                aria-pressed={layoutMode === 'placard'}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[11px] font-bold transition',
                  layoutMode === 'placard'
                    ? 'bg-[#236b58] text-white'
                    : 'text-[#486259] hover:bg-[#f2f7f4]',
                )}
              >
                Tam Kapı Kartı (1/Sayfa)
              </button>
            </fieldset>
            <Button
              type="button"
              size="sm"
              onClick={() => window.print()}
              className="h-8 bg-[#236b58] text-white hover:bg-[#1d594a]"
            >
              <Printer className="h-3.5 w-3.5" /> Etiketleri Yazdır
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="QR etiketlerini kapat"
              className="h-8 w-8 text-[#355249]"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div
          id="qr-labels-grid"
          data-layout={layoutMode}
          className={cn(
            'grid gap-4 overflow-y-auto p-5',
            layoutMode === 'placard'
              ? 'grid-cols-1 justify-items-center'
              : 'sm:grid-cols-2 lg:grid-cols-3',
          )}
        >
          {rooms.map((room) => {
            const url = buildRoomDeepLink(room.code);
            const qrSrc = buildQrSvgDataUri(url);
            const metaLine = [
              room.floor,
              room.areaSqm ? `${room.areaSqm} m²` : '',
              room.regime,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <div
                key={room.code}
                data-placard={layoutMode === 'placard' ? 'true' : 'false'}
                className={cn(
                  'qr-door-card flex break-inside-avoid flex-col items-center rounded-xl border border-[#d6e4dd] bg-[#fcfefd] text-center',
                  layoutMode === 'placard'
                    ? 'w-full max-w-[440px] border-2 border-[#18352e] bg-white p-8 shadow-sm'
                    : 'w-full p-4',
                )}
              >
                <p
                  className={cn(
                    'font-extrabold uppercase tracking-[0.14em] text-[#9a6b2b]',
                    layoutMode === 'placard' ? 'text-[11px]' : 'text-[9px]',
                  )}
                >
                  {APP_SHORT_NAME.toLocaleUpperCase('tr-TR')} · QA/QC KAPI KARTI
                </p>
                <p
                  className={cn(
                    'mt-1.5 font-mono font-extrabold text-[#18352e]',
                    layoutMode === 'placard' ? 'text-2xl' : 'text-sm',
                  )}
                >
                  {room.code}
                </p>
                <p
                  className={cn(
                    'mt-0.5 font-bold text-[#243a36]',
                    layoutMode === 'placard'
                      ? 'text-base leading-snug'
                      : 'line-clamp-2 text-xs',
                  )}
                >
                  {room.name}
                </p>
                <p
                  className={cn(
                    'mt-1 font-medium text-[#556d65]',
                    layoutMode === 'placard' ? 'text-xs' : 'text-[10px]',
                  )}
                >
                  {metaLine}
                </p>
                {/* oxlint-disable-next-line next/no-img-element */}
                <img
                  src={qrSrc}
                  alt={`${room.code} QR Kodu`}
                  className={cn(
                    'mt-3 rounded-lg border border-[#e3ece7] bg-white p-1.5',
                    layoutMode === 'placard' ? 'h-60 w-60' : 'h-40 w-40',
                  )}
                />
                <p
                  className={cn(
                    'mt-2.5 font-semibold text-[#29443c]',
                    layoutMode === 'placard' ? 'text-xs' : 'text-[10px]',
                  )}
                >
                  Mobil kamera ile okutarak mahal kartı & onay ekranını açın
                </p>
                <p
                  className={cn(
                    'mt-1 break-all font-mono text-[#5c726b]',
                    layoutMode === 'placard' ? 'text-[10px]' : 'text-[9px]',
                  )}
                >
                  {url}
                </p>
                <button
                  type="button"
                  onClick={() => void copyLink(room.code)}
                  className="no-print mt-2.5 inline-flex items-center gap-1 rounded-md border border-[#cfe0d7] bg-white px-2.5 py-1 text-[10px] font-bold text-[#236b58] hover:bg-[#eef7f2]"
                >
                  {copiedCode === room.code ? (
                    <>
                      <Check className="h-3 w-3" /> Kopyalandı
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Linki Kopyala
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </dialog>
    </div>,
    document.body,
  );
}
