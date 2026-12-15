'use client';

import {
  AlertTriangle,
  Building2,
  CircleDashed,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { APP_NAME } from '@/lib/app-config';

export type AuthGateState =
  | 'checking'
  | 'unauthenticated'
  | 'unauthorized'
  | 'error';

export function AuthGate({
  state,
  userEmail,
  errorMessage,
  busy = false,
  onLogin,
  onLogout,
  onRetry,
}: {
  state: AuthGateState;
  userEmail?: string;
  errorMessage?: string;
  busy?: boolean;
  onLogin: () => void | Promise<void>;
  onLogout: () => void | Promise<void>;
  onRetry: () => void | Promise<void>;
}) {
  return (
    <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-clip bg-[#18352e] px-4 py-8 text-[#203230]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(226,189,120,0.16),transparent_44%),radial-gradient(circle_at_bottom_right,rgba(69,138,113,0.28),transparent_48%)]"
      />

      <main className="relative z-10 w-full max-w-[440px]">
        <div className="overflow-hidden rounded-3xl border border-[#3a5c51] bg-[#fcfaf4] shadow-[0_24px_70px_rgba(6,19,15,0.45)]">
          <header className="border-b border-[#e5dfd2] bg-[#1d3f36] px-5 py-5 text-[#f4f7f4] sm:px-6">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#dcbf7a]/40 bg-[#254d42] text-[#e2bd78] shadow-[0_8px_20px_rgba(8,24,19,0.2)]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-[#f7f4eb] sm:text-lg">
                  {APP_NAME}
                </h1>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#d9bd82]">
                  Kapalı Devre Yetkili Portalı
                </p>
              </div>
            </div>
          </header>

          <div className="space-y-5 px-5 py-6 sm:px-6 sm:py-7">
            {state === 'checking' ? (
              <div className="flex flex-col items-center py-4 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d6e4dd] bg-[#eef6f2] text-[#236b58]">
                  <CircleDashed
                    className="h-7 w-7 animate-spin"
                    aria-hidden="true"
                  />
                </div>
                <output className="mt-4 block text-sm font-semibold leading-6 text-[#233c36]">
                  Yetkili oturumu ve erişim izni doğrulanıyor…
                </output>
                <p className="mt-1.5 text-xs leading-5 text-[#5b726a]">
                  Kimlik bilgileriniz ve yetkili ekip kaydınız kontrol ediliyor.
                </p>
              </div>
            ) : null}

            {state === 'unauthenticated' ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#d5e3dc] bg-[#edf6f1] text-[#236b58]">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[#1c352f]">
                      Yalnızca Yetkili Ekip Erişimi
                    </h2>
                    <p className="mt-1.5 text-xs leading-5 text-[#4f675f]">
                      Bu portala yalnızca proje yöneticisi tarafından yetkili
                      ekip listesine kaydedilen Google hesapları giriş yapabilir
                      ve içerikleri görüntüleyebilir.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#e3dfd3] bg-[#f6f2e8] px-3.5 py-3 text-[11px] leading-5 text-[#5c533c]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#423a26]">
                    <ShieldCheck
                      className="h-3.5 w-3.5 text-[#236b58]"
                      aria-hidden="true"
                    />
                    Kapalı Devre Güvenlik İlkesi
                  </span>
                  <p className="mt-1">
                    Oturum açılmadan veya yetkili listede doğrulanmadan hiçbir
                    proje kaydı, belge ya da saha verisi yüklenmez.
                  </p>
                </div>

                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void onLogin()}
                  className="h-11 w-full rounded-xl bg-[#236b58] text-xs font-bold text-white shadow-[0_8px_20px_rgba(35,107,88,0.22)] hover:bg-[#1b5647]"
                >
                  {busy ? (
                    <CircleDashed
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                  )}
                  Google ile Giriş Yap
                </Button>
              </div>
            ) : null}

            {state === 'unauthorized' ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#efd0c5] bg-[#fff3ef] text-[#a33824]">
                    <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[#1c352f]">
                      Bu Hesabın Erişim Yetkisi Bulunmuyor
                    </h2>
                    <p className="mt-1.5 text-xs leading-5 text-[#4f675f]">
                      Google oturumunuz açık olsa dahi yetkili ekip listesinde
                      yer almayan hesaplar hiçbir içeriği görüntüleyemez. Erişim
                      için hesabınızın bir proje yöneticisi tarafından yetkili
                      listesine eklenmesi gerekir.
                    </p>
                  </div>
                </div>

                {userEmail ? (
                  <div className="rounded-xl border border-[#dfe5e1] bg-white px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#667d75]">
                      Oturum Açık Google Hesabı
                    </p>
                    <p className="mt-0.5 break-all text-xs font-bold text-[#1f352f]">
                      {userEmail}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-col gap-2.5">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => void onRetry()}
                    className="h-10 w-full rounded-xl bg-[#236b58] text-xs font-bold text-white hover:bg-[#1b5647]"
                  >
                    <RefreshCw
                      className={
                        busy ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'
                      }
                      aria-hidden="true"
                    />
                    Yetkiyi Tekrar Kontrol Et
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void onLogout()}
                    className="h-10 w-full rounded-xl border-[#d4dfd9] bg-white text-xs font-bold text-[#2b4a41] hover:bg-[#f2f7f4]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Çıkış Yap / Farklı Hesap Seç
                  </Button>
                </div>
              </div>
            ) : null}

            {state === 'error' ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#ebd2a2] bg-[#fff8e8] text-[#8d5d14]">
                    <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[#1c352f]">
                      Erişim Doğrulanamadı
                    </h2>
                    <p
                      role="alert"
                      className="mt-1.5 text-xs leading-5 text-[#7a4b15]"
                    >
                      {errorMessage?.trim() ||
                        'Oturum ve yetki bilgileri kontrol edilirken beklenmeyen bir bağlantı hatası oluştu.'}
                    </p>
                  </div>
                </div>

                {userEmail ? (
                  <div className="rounded-xl border border-[#dfe5e1] bg-white px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#667d75]">
                      Aktif Hesap
                    </p>
                    <p className="mt-0.5 break-all text-xs font-bold text-[#1f352f]">
                      {userEmail}
                    </p>
                  </div>
                ) : null}

                <div className="flex flex-col gap-2.5">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => void onRetry()}
                    className="h-10 w-full rounded-xl bg-[#236b58] text-xs font-bold text-white hover:bg-[#1b5647]"
                  >
                    <RefreshCw
                      className={
                        busy ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'
                      }
                      aria-hidden="true"
                    />
                    Tekrar Dene
                  </Button>
                  {userEmail ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void onLogout()}
                      className="h-10 w-full rounded-xl border-[#d4dfd9] bg-white text-xs font-bold text-[#2b4a41] hover:bg-[#f2f7f4]"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Çıkış Yap
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <footer className="border-t border-[#ece7da] bg-[#f6f3ea] px-5 py-3 text-center text-[10px] font-medium text-[#64736d] sm:px-6">
            Google OAuth 2.0 · Sunucu Taraflı Yetki Kontrolü
          </footer>
        </div>
      </main>
    </div>
  );
}
