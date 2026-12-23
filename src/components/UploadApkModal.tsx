import React, { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { CheckCircle2, Link2, Loader2, Upload, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  APP_CATEGORIES,
  CONSTRAINTS,
  deriveTagline,
  formatBytes,
  isValidOptionalAssetUrl,
  slugify,
  todayDayKey,
  type AppCategory,
  type AppEntry,
  type AppIconKey,
  type AppStatus,
  type ReleaseChannel,
  type SourceType,
} from '../types';
import { AppIconTile } from './AppIconTile';

export type UploadModalMode = 'new-app' | 'new-release' | 'edit-app';

interface UploadApkModalProps {
  open: boolean;
  mode: UploadModalMode;
  ownerUid: string;
  targetApp?: AppEntry | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const ICON_OPTIONS: { key: AppIconKey; label: string }[] = [
  { key: 'layers', label: 'Layers' },
  { key: 'gallery', label: 'Gallery' },
  { key: 'music', label: 'Music' },
  { key: 'shield', label: 'Security' },
  { key: 'terminal', label: 'Developer' },
  { key: 'camera', label: 'Camera' },
  { key: 'sparkles', label: 'Design' },
  { key: 'zap', label: 'Performance' },
];

export function UploadApkModal({
  open,
  mode,
  ownerUid,
  targetApp,
  onClose,
  onSuccess,
}: UploadApkModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [packageName, setPackageName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<AppCategory>('Utility');
  const [iconKey, setIconKey] = useState<AppIconKey>('layers');
  const [iconUrl, setIconUrl] = useState('');
  const [previewImage, setPreviewImage] = useState('');
  const [status, setStatus] = useState<AppStatus>('published');
  const [featured, setFeatured] = useState(false);

  const [version, setVersion] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [channel, setChannel] = useState<ReleaseChannel>('stable');
  const [minAndroid, setMinAndroid] = useState('Android 9.0+');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [highlightsText, setHighlightsText] = useState('');

  const [sourceMode, setSourceMode] = useState<'external' | 'upload'>('external');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [apkFileName, setApkFileName] = useState('');
  const [apkSizeBytes, setApkSizeBytes] = useState(0);
  const [sha256, setSha256] = useState('');
  const [sourceType, setSourceType] = useState<SourceType>('external');

  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setUploadingFile(false);
    setUploadProgress(0);

    if (mode === 'edit-app' && targetApp) {
      setName(targetApp.name);
      setPackageName(targetApp.packageName);
      setTagline(targetApp.tagline);
      setDescription(targetApp.description);
      setCategory(targetApp.category);
      setIconKey(targetApp.iconKey);
      setIconUrl(targetApp.iconUrl || '');
      setPreviewImage(targetApp.previewImage || '');
      setStatus(targetApp.status);
      setFeatured(targetApp.featured);
      setVersion(targetApp.latestVersion);
      setVersionCode(String(targetApp.latestVersionCode));
      setMinAndroid(targetApp.minAndroid);
      setDownloadUrl(targetApp.downloadUrl);
      setApkFileName(targetApp.apkFileName);
      setApkSizeBytes(targetApp.apkSizeBytes);
      setSha256(targetApp.sha256);
      setSourceType(targetApp.sourceType);
      setSourceMode(targetApp.sourceType === 'uploaded' ? 'upload' : 'external');
      setReleaseNotes('');
      setHighlightsText('');
    } else if (mode === 'new-release' && targetApp) {
      setName(targetApp.name);
      setPackageName(targetApp.packageName);
      setVersion('');
      setVersionCode(String((targetApp.latestVersionCode || 1) + 1));
      setChannel('stable');
      setMinAndroid(targetApp.minAndroid);
      setReleaseNotes('');
      setHighlightsText('');
      setDownloadUrl('');
      setApkFileName('');
      setApkSizeBytes(0);
      setSha256('');
      setSourceType('external');
      setSourceMode('external');
    } else {
      setName('');
      setPackageName('com.jaidilabs.');
      setTagline('');
      setDescription('');
      setCategory('Utility');
      setIconKey('layers');
      setIconUrl('');
      setPreviewImage('');
      setStatus('published');
      setFeatured(false);
      setVersion('1.0.0');
      setVersionCode('1');
      setChannel('stable');
      setMinAndroid('Android 9.0+');
      setReleaseNotes('');
      setHighlightsText('');
      setDownloadUrl('');
      setApkFileName('');
      setApkSizeBytes(0);
      setSha256('');
      setSourceType('external');
      setSourceMode('external');
    }
  }, [open, mode, targetApp]);

  if (!open) return null;

  const handleFileUpload = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setErrorMsg('Please select a valid .apk Android package file.');
      return;
    }
    setErrorMsg('');
    setUploadingFile(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('apk', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/apks/upload', true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploadingFile(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as {
            downloadUrl: string;
            originalName: string;
            sizeBytes: number;
            sha256: string;
          };
          setDownloadUrl(data.downloadUrl);
          setApkFileName(data.originalName);
          setApkSizeBytes(data.sizeBytes);
          setSha256(data.sha256);
          setSourceType('uploaded');
          setUploadProgress(100);
        } catch {
          setErrorMsg('Server returned an unexpected response.');
        }
      } else {
        try {
          const err = JSON.parse(xhr.responseText) as { error?: string };
          setErrorMsg(err.error || 'APK upload failed.');
        } catch {
          setErrorMsg('APK upload failed. Please try again.');
        }
      }
    };

    xhr.onerror = () => {
      setUploadingFile(false);
      setErrorMsg('Network error while uploading APK file.');
    };

    xhr.send(formData);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedVersionCode = Math.max(1, parseInt(versionCode, 10) || 1);
    const trimmedSha = sha256.trim();
    const trimmedUrl = downloadUrl.trim();
    const trimmedIconUrl = iconUrl.trim();
    const trimmedPreviewUrl = previewImage.trim();

    if (!CONSTRAINTS.SHA256_PATTERN.test(trimmedSha)) {
      setErrorMsg('SHA-256 checksum must be empty or exactly 64 hexadecimal characters.');
      return;
    }

    if (sourceMode === 'external' && trimmedUrl && !trimmedUrl.startsWith('https://')) {
      setErrorMsg('Direct APK Link must start with https://');
      return;
    }

    if (!isValidOptionalAssetUrl(trimmedIconUrl)) {
      setErrorMsg('App Icon URL must be empty or start with https://');
      return;
    }

    if (!isValidOptionalAssetUrl(trimmedPreviewUrl)) {
      setErrorMsg('Preview Image URL must be empty or start with https://');
      return;
    }

    const effectiveSourceType: SourceType =
      sourceMode === 'external' && trimmedUrl
        ? 'external'
        : trimmedUrl.startsWith('/api/apks/')
          ? 'uploaded'
          : trimmedUrl.startsWith('https://')
            ? 'external'
            : 'pending';

    const effectiveFileName =
      apkFileName.trim() ||
      `${slugify(name || targetApp?.name || 'app')}-v${version.trim() || '1.0.0'}.apk`;

    setSaving(true);
    try {
      if (mode === 'new-app') {
        const cleanName = name.trim();
        const cleanPkg = packageName.trim();
        const cleanDesc = description.trim();
        const cleanTagline = tagline.trim() || deriveTagline(cleanDesc, cleanName);
        const cleanVersion = version.trim();
        const cleanNotes =
          releaseNotes.trim() || `Official release v${cleanVersion} published on JAIDI LABS.`;

        if (cleanName.length < CONSTRAINTS.NAME_MIN || cleanName.length > CONSTRAINTS.NAME_MAX) {
          throw new Error('App name must be between 2 and 60 characters.');
        }
        if (!CONSTRAINTS.PACKAGE_PATTERN.test(cleanPkg)) {
          throw new Error('Enter a valid Android package ID (e.g., com.jaidilabs.notes).');
        }
        if (cleanDesc.length < CONSTRAINTS.DESC_MIN) {
          throw new Error('Description must be at least 10 characters.');
        }
        if (!cleanVersion) {
          throw new Error('Version is required.');
        }

        const baseSlug = slugify(cleanName);
        const appId = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
        const releaseId = `v${slugify(cleanVersion)}-${parsedVersionCode}`;
        const highlights = highlightsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, CONSTRAINTS.HIGHLIGHTS_MAX);

        await setDoc(doc(db, 'apps', appId), {
          name: cleanName,
          slug: baseSlug,
          packageName: cleanPkg,
          tagline: cleanTagline.slice(0, CONSTRAINTS.TAGLINE_MAX),
          description: cleanDesc.slice(0, CONSTRAINTS.DESC_MAX),
          category,
          iconKey,
          iconUrl: trimmedIconUrl,
          previewImage: trimmedPreviewUrl,
          latestVersion: cleanVersion.slice(0, CONSTRAINTS.VERSION_MAX),
          latestVersionCode: parsedVersionCode,
          minAndroid: (minAndroid.trim() || 'Android 9.0+').slice(0, CONSTRAINTS.MIN_ANDROID_MAX),
          apkSizeBytes: Math.max(0, Math.floor(apkSizeBytes)),
          sha256: trimmedSha,
          downloadUrl: trimmedUrl,
          apkFileName: effectiveFileName.slice(0, 180),
          sourceType: effectiveSourceType,
          downloadCount: 0,
          status,
          featured,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'apps', appId, 'releases', releaseId), {
          appId,
          version: cleanVersion.slice(0, CONSTRAINTS.VERSION_MAX),
          versionCode: parsedVersionCode,
          channel,
          releaseDate: todayDayKey(),
          notes: cleanNotes.slice(0, CONSTRAINTS.NOTES_MAX),
          highlights,
          apkSizeBytes: Math.max(0, Math.floor(apkSizeBytes)),
          sha256: trimmedSha,
          downloadUrl: trimmedUrl,
          apkFileName: effectiveFileName.slice(0, 180),
          minAndroid: (minAndroid.trim() || 'Android 9.0+').slice(0, CONSTRAINTS.MIN_ANDROID_MAX),
          downloadCount: 0,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
        });

        onSuccess(`Published ${cleanName} v${cleanVersion}`);
        onClose();
      } else if (mode === 'new-release' && targetApp) {
        const cleanVersion = version.trim();
        const cleanNotes = releaseNotes.trim();
        if (!cleanVersion) {
          throw new Error('Version is required.');
        }
        if (cleanNotes.length < CONSTRAINTS.NOTES_MIN) {
          throw new Error('Release notes must be at least 4 characters.');
        }

        const releaseId = `v${slugify(cleanVersion)}-${parsedVersionCode}-${Date.now().toString(36).slice(-3)}`;
        const highlights = highlightsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, CONSTRAINTS.HIGHLIGHTS_MAX);

        await setDoc(doc(db, 'apps', targetApp.id, 'releases', releaseId), {
          appId: targetApp.id,
          version: cleanVersion.slice(0, CONSTRAINTS.VERSION_MAX),
          versionCode: parsedVersionCode,
          channel,
          releaseDate: todayDayKey(),
          notes: cleanNotes.slice(0, CONSTRAINTS.NOTES_MAX),
          highlights,
          apkSizeBytes: Math.max(0, Math.floor(apkSizeBytes)),
          sha256: trimmedSha,
          downloadUrl: trimmedUrl,
          apkFileName: effectiveFileName.slice(0, 180),
          minAndroid: (minAndroid.trim() || targetApp.minAndroid).slice(0, CONSTRAINTS.MIN_ANDROID_MAX),
          downloadCount: 0,
          ownerId: ownerUid,
          createdAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'apps', targetApp.id), {
          latestVersion: cleanVersion.slice(0, CONSTRAINTS.VERSION_MAX),
          latestVersionCode: parsedVersionCode,
          minAndroid: (minAndroid.trim() || targetApp.minAndroid).slice(0, CONSTRAINTS.MIN_ANDROID_MAX),
          apkSizeBytes: Math.max(0, Math.floor(apkSizeBytes)),
          sha256: trimmedSha,
          downloadUrl: trimmedUrl,
          apkFileName: effectiveFileName.slice(0, 180),
          sourceType: effectiveSourceType,
          updatedAt: serverTimestamp(),
        });

        onSuccess(`Released ${targetApp.name} v${cleanVersion}`);
        onClose();
      } else if (mode === 'edit-app' && targetApp) {
        const cleanName = name.trim();
        const cleanPkg = packageName.trim();
        const cleanDesc = description.trim();
        const cleanTagline = tagline.trim() || deriveTagline(cleanDesc, cleanName);
        const cleanVersion = version.trim() || targetApp.latestVersion;

        if (cleanName.length < CONSTRAINTS.NAME_MIN) {
          throw new Error('App name must be at least 2 characters.');
        }
        if (!CONSTRAINTS.PACKAGE_PATTERN.test(cleanPkg)) {
          throw new Error('Enter a valid Android package ID.');
        }
        if (cleanDesc.length < CONSTRAINTS.DESC_MIN) {
          throw new Error('Description must be at least 10 characters.');
        }

        await updateDoc(doc(db, 'apps', targetApp.id), {
          name: cleanName.slice(0, CONSTRAINTS.NAME_MAX),
          slug: slugify(cleanName),
          packageName: cleanPkg.slice(0, CONSTRAINTS.PACKAGE_MAX),
          tagline: cleanTagline.slice(0, CONSTRAINTS.TAGLINE_MAX),
          description: cleanDesc.slice(0, CONSTRAINTS.DESC_MAX),
          category,
          iconKey,
          iconUrl: trimmedIconUrl,
          previewImage: trimmedPreviewUrl,
          latestVersion: cleanVersion.slice(0, CONSTRAINTS.VERSION_MAX),
          latestVersionCode: parsedVersionCode,
          status,
          featured,
          minAndroid: (minAndroid.trim() || targetApp.minAndroid).slice(0, CONSTRAINTS.MIN_ANDROID_MAX),
          downloadUrl: trimmedUrl,
          apkFileName: effectiveFileName.slice(0, 180),
          apkSizeBytes: Math.max(0, Math.floor(apkSizeBytes)),
          sha256: trimmedSha,
          sourceType: effectiveSourceType,
          updatedAt: serverTimestamp(),
        });

        onSuccess(`Updated ${cleanName}`);
        onClose();
      }
    } catch (err) {
      if (err instanceof Error && !err.message.includes('Missing or insufficient permissions')) {
        setErrorMsg(err.message);
      } else {
        handleFirestoreError(err, OperationType.WRITE, 'apps');
      }
    } finally {
      setSaving(false);
    }
  };

  const title =
    mode === 'new-app'
      ? 'Add / Publish New App'
      : mode === 'new-release'
        ? `Publish release for ${targetApp?.name || 'app'}`
        : `Edit ${targetApp?.name || 'app'}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-[#0A1220] border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Attach a direct HTTPS APK link or upload an .apk binary file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-sm text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Direct APK Link / Upload Toggle */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-slate-200">Direct APK Link</label>
              <div className="flex items-center gap-1 p-1 bg-[#060B14] border border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSourceMode('external')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    sourceMode === 'external'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  HTTPS Link
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('upload')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    sourceMode === 'upload'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Upload .apk
                </button>
              </div>
            </div>

            {sourceMode === 'external' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 relative">
                  <Link2 className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    maxLength={CONSTRAINTS.URL_MAX}
                    value={downloadUrl}
                    onChange={(e) => {
                      setDownloadUrl(e.target.value);
                      setSourceType(e.target.value ? 'external' : 'pending');
                    }}
                    placeholder="https://github.com/user/repo/releases/download/v1.0/app.apk"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <input
                  type="text"
                  value={sha256}
                  onChange={(e) => setSha256(e.target.value)}
                  placeholder="Optional SHA-256 (64 hex chars)"
                  className="px-3 py-2 text-xs font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <input
                  type="number"
                  min={0}
                  value={apkSizeBytes || ''}
                  onChange={(e) => setApkSizeBytes(Number(e.target.value) || 0)}
                  placeholder="Optional file size (bytes)"
                  className="px-3 py-2 text-xs font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>
            ) : (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => !uploadingFile && fileInputRef.current?.click()}
                className="border border-dashed border-slate-700 hover:border-cyan-500/50 bg-[#060B14] rounded-xl p-5 text-center cursor-pointer transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".apk"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />
                {uploadingFile ? (
                  <div className="space-y-2 py-2">
                    <div className="flex items-center justify-center gap-2 text-cyan-400 text-sm">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading APK & computing SHA-256… {uploadProgress}%</span>
                    </div>
                    <div className="w-full max-w-xs mx-auto h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                ) : sourceType === 'uploaded' && downloadUrl ? (
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-emerald-400 text-sm font-medium">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{apkFileName}</span>
                    </div>
                    <p className="text-xs text-slate-400 font-mono-tabular">
                      {formatBytes(apkSizeBytes)} · SHA-256: {sha256.slice(0, 16)}…
                    </p>
                    <p className="text-xs text-cyan-400">Click or drop another .apk to replace</p>
                  </div>
                ) : (
                  <div className="space-y-1.5 py-2">
                    <Upload className="w-6 h-6 text-slate-500 mx-auto" />
                    <p className="text-sm text-slate-200 font-medium">
                      Drop your .apk file here, or click to browse
                    </p>
                    <p className="text-xs text-slate-500">
                      Max 150 MB · SHA-256 digest generated automatically on upload
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Core App Metadata */}
          {mode !== 'new-release' && (
            <div className="space-y-4 pt-2 border-t border-slate-800/80">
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
                    placeholder="e.g. JAIDI NOTES"
                    className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Package ID *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={CONSTRAINTS.PACKAGE_MAX}
                    value={packageName}
                    onChange={(e) => setPackageName(e.target.value)}
                    placeholder="com.jaidilabs.notes"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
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
                    Android Requirement
                  </label>
                  <input
                    type="text"
                    maxLength={CONSTRAINTS.MIN_ANDROID_MAX}
                    value={minAndroid}
                    onChange={(e) => setMinAndroid(e.target.value)}
                    placeholder="Android 9.0+"
                    className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Category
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
                    Visibility
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AppStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="published">Published (public)</option>
                    <option value="beta">Beta (public)</option>
                    <option value="draft">Draft (admin only)</option>
                  </select>
                </div>
              </div>

              {/* App Icon URL + Fallback Style */}
              <div className="flex items-center gap-4 pt-1">
                <AppIconTile
                  iconKey={iconKey}
                  iconUrl={iconUrl.trim() || undefined}
                  alt="App icon preview"
                  size="lg"
                />
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      App Icon URL (optional, https://)
                    </label>
                    <input
                      type="url"
                      maxLength={CONSTRAINTS.URL_MAX}
                      value={iconUrl}
                      onChange={(e) => setIconUrl(e.target.value)}
                      placeholder="https://example.com/icon.png"
                      className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">
                      Fallback Icon
                    </label>
                    <select
                      value={iconKey}
                      onChange={(e) => setIconKey(e.target.value as AppIconKey)}
                      className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                    >
                      {ICON_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Preview Image URL */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Preview Image URL (optional, https://)
                </label>
                <input
                  type="url"
                  maxLength={CONSTRAINTS.URL_MAX}
                  value={previewImage}
                  onChange={(e) => setPreviewImage(e.target.value)}
                  placeholder="https://example.com/screenshot.jpg"
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Short Tagline (optional — auto-generated from description if blank)
                </label>
                <input
                  type="text"
                  maxLength={CONSTRAINTS.TAGLINE_MAX}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="One-line summary shown on the app card"
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={CONSTRAINTS.DESC_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Full overview of features and compatibility..."
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 accent-cyan-400 rounded"
                />
                <span>Pin app at the top of the storefront</span>
              </label>
            </div>
          )}

          {/* New Release Notes Fields */}
          {mode === 'new-release' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800/80">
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
                  placeholder="1.1.0"
                  className="w-full px-3 py-2 text-sm font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Version code
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  value={versionCode}
                  onChange={(e) => setVersionCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as ReleaseChannel)}
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="stable">Stable</option>
                  <option value="beta">Beta</option>
                  <option value="alpha">Alpha</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Release notes *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={CONSTRAINTS.NOTES_MAX}
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  placeholder="What changed in this update?"
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Highlights (one per line, optional)
                </label>
                <textarea
                  rows={2}
                  value={highlightsText}
                  onChange={(e) => setHighlightsText(e.target.value)}
                  placeholder={'Faster startup\nImproved compatibility'}
                  className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white rounded-lg border border-slate-800 hover:bg-slate-800/50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingFile}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'new-app'
                ? 'Publish app'
                : mode === 'new-release'
                  ? 'Publish release'
                  : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
