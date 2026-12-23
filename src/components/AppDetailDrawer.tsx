import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { Check, Copy, Download, Edit3, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AppEntry, AppRelease } from '../types';
import { formatBytes, formatNumber, formatSafeDate } from '../types';
import { AppIconTile } from './AppIconTile';

interface AppDetailDrawerProps {
  app: AppEntry | null;
  isAdmin: boolean;
  onClose: () => void;
  onDownload: (app: AppEntry, release?: AppRelease) => Promise<void>;
  onOpenNewRelease: (app: AppEntry) => void;
  onOpenEditApp: (app: AppEntry) => void;
  onDeleted: (appName: string) => void;
}

export function AppDetailDrawer({
  app,
  isAdmin,
  onClose,
  onDownload,
  onOpenNewRelease,
  onOpenEditApp,
  onDeleted,
}: AppDetailDrawerProps) {
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [loadingReleases, setLoadingReleases] = useState(false);
  const [copiedHash, setCopiedHash] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setPreviewFailed(false);
    if (!app) {
      setReleases([]);
      setConfirmDelete(false);
      return;
    }

    let cancelled = false;
    const loadReleases = async () => {
      setLoadingReleases(true);
      const path = `apps/${app.id}/releases`;
      try {
        const q = query(collection(db, path), orderBy('versionCode', 'desc'), limit(20));
        const snap = await getDocs(q);
        if (!cancelled) {
          setReleases(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AppRelease, 'id'>),
            }))
          );
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      } finally {
        if (!cancelled) setLoadingReleases(false);
      }
    };

    void loadReleases();
    return () => {
      cancelled = true;
    };
  }, [app]);

  if (!app) return null;

  const sizeLabel = formatBytes(app.apkSizeBytes);

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHash(value);
      setTimeout(() => setCopiedHash(''), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleDeleteApp = async () => {
    setDeleting(true);
    try {
      for (const rel of releases) {
        await deleteDoc(doc(db, 'apps', app.id, 'releases', rel.id));
      }
      await deleteDoc(doc(db, 'apps', app.id));
      onDeleted(app.name);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `apps/${app.id}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${app.name} details`}
    >
      <div className="flex-1" onClick={onClose} />
      <aside className="relative w-full max-w-xl bg-white dark:bg-[#080F1C] border-l border-slate-200 dark:border-slate-800 h-full flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800/80">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppIconTile
              iconKey={app.iconKey}
              iconUrl={app.iconUrl}
              alt={`${app.name} icon`}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
                {app.name}
              </h2>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {app.packageName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
            aria-label="Close details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {app.previewImage && !previewFailed && (
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-slate-100 dark:bg-[#0A1220] aspect-[16/10]">
              <img
                src={app.previewImage}
                alt={`${app.name} preview`}
                referrerPolicy="no-referrer"
                onError={() => setPreviewFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Primary Download Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800/80">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono-tabular text-slate-900 dark:text-slate-200">
                  v{app.latestVersion}
                </span>
                <span aria-hidden="true">·</span>
                <span>{app.category}</span>
                {sizeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{sizeLabel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{app.minAndroid}</span>
              </div>
              {app.downloadCount > 0 && (
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {formatNumber(app.downloadCount)} downloads
                </p>
              )}
            </div>

            {app.downloadUrl ? (
              <button
                type="button"
                onClick={() => void onDownload(app)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                Download APK
              </button>
            ) : (
              <span className="text-xs text-slate-500">APK link unavailable</span>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Overview
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {app.description}
            </p>
          </div>

          {/* SHA-256 Checksum */}
          {app.sha256 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <span>SHA-256 verification</span>
              </div>
              <div className="flex items-center justify-between gap-3 bg-slate-50 dark:bg-[#060B14] border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5">
                <code className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">
                  {app.sha256}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(app.sha256)}
                  className="inline-flex items-center gap-1.5 text-xs text-cyan-700 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedHash === app.sha256 ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Admin Actions */}
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => onOpenNewRelease(app)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New release
              </button>
              <button
                type="button"
                onClick={() => onOpenEditApp(app)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit app
              </button>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : (
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDeleteApp()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                  >
                    {deleting ? 'Deleting…' : 'Confirm delete'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Release History */}
          {(loadingReleases || releases.length > 0) && (
            <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800/80">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Release history
              </h3>

              {loadingReleases ? (
                <div className="h-20 bg-slate-100 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/60 rounded-xl animate-pulse" />
              ) : (
                <div className="space-y-3">
                  {releases.map((rel) => {
                    const relSize = formatBytes(rel.apkSizeBytes);
                    return (
                      <article
                        key={rel.id}
                        className="bg-slate-50 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 rounded-xl p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                            <span className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                              v{rel.version}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{rel.channel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatSafeDate(rel.releaseDate, rel.createdAt)}</span>
                          </div>
                          {rel.downloadUrl && (
                            <button
                              type="button"
                              onClick={() => void onDownload(app, rel)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              APK
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {rel.notes}
                        </p>

                        {rel.highlights && rel.highlights.length > 0 && (
                          <ul className="space-y-1 text-xs text-slate-500 dark:text-slate-400 list-disc list-inside">
                            {rel.highlights.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        )}

                        {relSize && (
                          <p className="text-xs text-slate-500 font-mono-tabular">{relSize}</p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
