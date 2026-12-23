import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, Link2, Loader2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  APP_CATEGORIES,
  CONSTRAINTS,
  isValidHttpsUrl,
  type AppCategory,
} from '../types';
import { AppIconTile } from './AppIconTile';

interface SubmitAppModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted: (appName: string) => void;
}

export function SubmitAppModal({ open, onClose, onSubmitted }: SubmitAppModalProps) {
  const [name, setName] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [category, setCategory] = useState<AppCategory>('Utility');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [packageName, setPackageName] = useState('');
  const [minAndroid, setMinAndroid] = useState('Android 9.0+');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedName, setSubmittedName] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setVersion('1.0.0');
    setCategory('Utility');
    setDescription('');
    setIconUrl('');
    setDownloadUrl('');
    setPackageName('');
    setMinAndroid('Android 9.0+');
    setErrorMsg('');
    setSubmittedName('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanVersion = version.trim();
    const cleanDesc = description.trim();
    const cleanIcon = iconUrl.trim();
    const cleanDownload = downloadUrl.trim();
    const cleanPkg = packageName.trim();
    const cleanMinAndroid = minAndroid.trim();

    if (cleanName.length < CONSTRAINTS.NAME_MIN || cleanName.length > CONSTRAINTS.NAME_MAX) {
      setErrorMsg('App name must be between 2 and 60 characters.');
      return;
    }
    if (!cleanVersion || cleanVersion.length > CONSTRAINTS.VERSION_MAX) {
      setErrorMsg('Please enter a valid version (e.g. 1.0.0).');
      return;
    }
    if (cleanDesc.length < CONSTRAINTS.DESC_MIN || cleanDesc.length > CONSTRAINTS.DESC_MAX) {
      setErrorMsg('Description must be at least 10 characters.');
      return;
    }
    if (cleanIcon && !isValidHttpsUrl(cleanIcon)) {
      setErrorMsg('Icon URL must be empty or start with https://');
      return;
    }
    if (!isValidHttpsUrl(cleanDownload) || cleanDownload.length < 10) {
      setErrorMsg('APK Download Link must be a valid https:// URL.');
      return;
    }
    if (cleanPkg && !CONSTRAINTS.PACKAGE_PATTERN.test(cleanPkg)) {
      setErrorMsg('Package ID must look like com.example.myapp (or leave it blank).');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'appSubmissions'), {
        name: cleanName,
        packageName: cleanPkg,
        version: cleanVersion,
        minAndroid: cleanMinAndroid.slice(0, CONSTRAINTS.MIN_ANDROID_MAX),
        category,
        description: cleanDesc,
        iconUrl: cleanIcon,
        downloadUrl: cleanDownload,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setSubmittedName(cleanName);
      onSubmitted(cleanName);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'appSubmissions');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Submit an App"
    >
      <div className="bg-[#0A1220] border border-slate-800 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/80">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Submit an App</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Submissions go into Pending Review before appearing on the public storefront.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedName ? (
          <div className="p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-cyan-950/60 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-xl font-bold text-white">Submitted for review</h3>
              <p className="text-sm text-slate-400 max-w-sm mx-auto leading-relaxed">
                <span className="text-white font-medium">{submittedName}</span> is now in the
                Pending Review queue. It will appear publicly once approved by the admin.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
            >
              Back to storefront
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center gap-4 pb-2">
              <AppIconTile
                iconKey="layers"
                iconUrl={isValidHttpsUrl(iconUrl) ? iconUrl.trim() : undefined}
                alt="Submitted app icon preview"
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <label className="block text-xs font-medium text-slate-400">
                  Icon URL (optional, https://)
                </label>
                <input
                  type="url"
                  maxLength={CONSTRAINTS.URL_MAX}
                  value={iconUrl}
                  onChange={(e) => setIconUrl(e.target.value)}
                  placeholder="https://example.com/app-icon.png"
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  App Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={CONSTRAINTS.NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Quick Notes"
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Version *
                </label>
                <input
                  required
                  type="text"
                  maxLength={CONSTRAINTS.VERSION_MAX}
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AppCategory)}
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                >
                  {APP_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Package ID (optional)
                </label>
                <input
                  type="text"
                  maxLength={CONSTRAINTS.PACKAGE_MAX}
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  placeholder="com.studio.app"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                APK Download Link * (https://)
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="url"
                  maxLength={CONSTRAINTS.URL_MAX}
                  value={downloadUrl}
                  onChange={(e) => setDownloadUrl(e.target.value)}
                  placeholder="https://github.com/user/repo/releases/download/v1.0/app.apk"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Description *
              </label>
              <textarea
                required
                rows={4}
                maxLength={CONSTRAINTS.DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what your Android app does, key features, and highlights..."
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white rounded-lg border border-slate-800 hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit for Review
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
