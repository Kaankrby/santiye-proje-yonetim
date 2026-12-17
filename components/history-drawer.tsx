'use client';

import { CircleDashed } from 'lucide-react';

import { formatAuditDate } from '@/lib/format';
import type { LiveAuditLog } from '@/lib/supabase-live';
import { cn } from '@/lib/utils';

export function HistoryDrawer({
  open,
  loading,
  audits,
  canRestore = true,
  onClose,
  onRestore,
}: {
  open: boolean;
  loading: boolean;
  audits: LiveAuditLog[];
  canRestore?: boolean;
  onClose: () => void;
  onRestore: (audit: LiveAuditLog) => void;
}) {
  return (
    <>
      <button
        type="button"
        className={cn('history-overlay', open && 'history-overlay-open')}
        onClick={onClose}
        aria-label="Değişiklik geçmişini kapat"
        tabIndex={open ? 0 : -1}
      />
      <aside
        className={cn('history-drawer', open && 'history-drawer-open')}
        aria-hidden={!open}
        inert={!open}
        aria-label="Değişiklik geçmişi"
      >
        <div className="history-drawer-head">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#4d625c]">
              Supabase audit
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#263c37]">
              Değişiklik geçmişi
            </h2>
          </div>
          <button
            type="button"
            className="history-close-button"
            onClick={onClose}
            aria-label="Geçmişi kapat"
          >
            ×
          </button>
        </div>
        <div className="history-drawer-body">
          {loading ? (
            <div className="history-empty">
              <CircleDashed className="h-4 w-4 animate-spin" /> Geçmiş okunuyor
            </div>
          ) : audits.length ? (
            audits.map((audit) => {
              const values = audit.newValues ?? audit.oldValues;
              const title =
                (typeof values?.name === 'string' && values.name) ||
                (typeof values?.subject === 'string' && values.subject) ||
                (typeof values?.code === 'string' && values.code) ||
                `${audit.entityType} kaydı`;
              return (
                <article className="history-entry" key={audit.id}>
                  <div className="history-entry-top">
                    <span
                      className={`history-action history-action-${audit.action.toLowerCase()}`}
                    >
                      {audit.action === 'INSERT'
                        ? 'EKLENDİ'
                        : audit.action === 'UPDATE'
                          ? 'GÜNCELLENDİ'
                          : 'SİLİNDİ'}
                    </span>
                    <time>{formatAuditDate(audit.createdAt)}</time>
                  </div>
                  <h3>{title}</h3>
                  <p>
                    {audit.actorName ||
                      audit.actorEmail ||
                      'Sistem kullanıcısı'}
                  </p>
                  {canRestore && audit.oldValues && audit.action !== 'INSERT' ? (
                    <button
                      type="button"
                      className="history-restore-button"
                      onClick={() => onRestore(audit)}
                    >
                      Bu sürümü geri yükle
                    </button>
                  ) : null}
                </article>
              );
            })
          ) : (
            <div className="history-empty">Henüz audit kaydı bulunmuyor.</div>
          )}
        </div>
      </aside>
    </>
  );
}
