import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Edit3,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { AppEntry, AppSubmission, DeveloperProfile } from '../types';
import { CONSTRAINTS, formatBytes, formatNumber, formatSafeDate } from '../types';
import { AppIconTile } from './AppIconTile';
import { JaidiLogo } from './JaidiLogo';

interface DeveloperConsoleProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  authError?: string;
  apps: AppEntry[];
  submissions: AppSubmission[];
  profile: Omit<DeveloperProfile, 'updatedAt'>;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigatePublic: () => void;
  onOpenNewApp: () => void;
  onOpenEditApp: (app: AppEntry) => void;
  onDeleteApp: (app: AppEntry) => Promise<void>;
  onApproveSubmission: (submission: AppSubmission) => Promise<void>;
  onRejectSubmission: (submission: AppSubmission) => Promise<void>;
  onSaveSiteSettings: (settings: {
    studioName: string;
    tagline: string;
    contactEmail: string;
  }) => Promise<void>;
}

type AdminTab = 'apps' | 'pending' | 'settings';

export function DeveloperConsole({
  user,
  authReady,
  isAdmin,
  signingIn,
  authError,
  apps,
  submissions,
  profile,
  theme = 'dark',
  onToggleTheme,
  onSignIn,
  onSignOut,
  onNavigatePublic,
  onOpenNewApp,
  onOpenEditApp,
  onDeleteApp,
  onApproveSubmission,
  onRejectSubmission,
  onSaveSiteSettings,
}: DeveloperConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('apps');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [siteTitle, setSiteTitle] = useState(profile.studioName);
  const [siteTagline, setSiteTagline] = useState(profile.tagline);
  const [siteEmail, setSiteEmail] = useState(profile.contactEmail);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  useEffect(() => {
    setSiteTitle(profile.studioName);
    setSiteTagline(profile.tagline);
    setSiteEmail(profile.contactEmail);
  }, [profile]);

  const pendingSubmissions = submissions.filter((s) => s.status === 'pending');

  const handleConfirmDelete = async (app: AppEntry) => {
    setBusyId(app.id);
    try {
      await onDeleteApp(app);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (sub: AppSubmission) => {
    setBusyId(sub.id);
    try {
      await onApproveSubmission(sub);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (sub: AppSubmission) => {
    setBusyId(sub.id);
    try {
      await onRejectSubmission(sub);
    } finally {
      setBusyId(null);
    }
  };

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');

    const cleanTitle = siteTitle.trim();
    const cleanTagline = siteTagline.trim();
    const cleanEmail = siteEmail.trim();

    if (cleanTitle.length < CONSTRAINTS.STUDIO_NAME_MIN) {
      setSettingsError('Hero title must be at least 2 characters.');
      return;
    }
    if (cleanTagline.length < CONSTRAINTS.SITE_TAGLINE_MIN) {
      setSettingsError('Tagline must be at least 4 characters.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setSettingsError('Enter a valid contact email.');
      return;
    }

    setSavingSettings(true);
    try {
      await onSaveSiteSettings({
        studioName: cleanTitle,
        tagline: cleanTagline,
        contactEmail: cleanEmail,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-[#060B14] dark:text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#060B14]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onNavigatePublic}
            className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <JaidiLogo size="xs" />
            <span>{profile.studioName}</span>
          </button>

          {isAdmin && user ? (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('apps')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'apps'
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Apps ({apps.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pending')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'pending'
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Pending review ({pendingSubmissions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'settings'
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Site settings
              </button>
            </nav>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark navy mode'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
            {isAdmin && user ? (
              <button
                type="button"
                onClick={onOpenNewApp}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add new app
              </button>
            ) : (
              <button
                type="button"
                onClick={onNavigatePublic}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Storefront
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10">
        {!authReady ? (
          <div className="py-24 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-cyan-500 dark:text-cyan-400 animate-spin" />
          </div>
        ) : !user ? (
          <div className="max-w-md mx-auto my-12 bg-slate-50 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-8 text-center space-y-6">
            <div className="flex justify-center">
              <JaidiLogo framed size="lg" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Admin sign in
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Sign in with your verified administrator Google account to manage apps, review
                submissions, and update site settings.
              </p>
            </div>
            {authError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-200 text-left leading-relaxed">
                {authError}
              </div>
            )}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void onSignIn()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                Sign in with Google
              </button>
              <button
                type="button"
                onClick={onNavigatePublic}
                className="w-full px-5 py-2.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                Back to storefront
              </button>
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="max-w-md mx-auto my-12 bg-slate-50 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-8 text-center space-y-5">
            <div className="space-y-2">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Admin access required
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Signed in as{' '}
                <span className="text-slate-900 dark:text-slate-200">{user.email}</span>. This
                dashboard is restricted to authorized admin accounts.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Switch account
              </button>
              <button
                type="button"
                onClick={onNavigatePublic}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 cursor-pointer"
              >
                Open storefront
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800/80">
              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Admin dashboard
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Signed in as{' '}
                  <span className="text-slate-900 dark:text-slate-200">{user.email}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onNavigatePublic}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  View site
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 rounded-xl w-fit max-w-full overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('apps')}
                className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'apps'
                    ? 'bg-white text-cyan-800 shadow-sm dark:bg-slate-800 dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Published Apps ({apps.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pending')}
                className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'pending'
                    ? 'bg-white text-cyan-800 shadow-sm dark:bg-slate-800 dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Pending Review ({pendingSubmissions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'settings'
                    ? 'bg-white text-cyan-800 shadow-sm dark:bg-slate-800 dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Site Settings
              </button>
            </div>

            {activeTab === 'apps' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Manage catalog
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenNewApp}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add / Publish App
                  </button>
                </div>

                {apps.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 dark:bg-[#0A1220] border border-dashed border-slate-300 dark:border-slate-800 px-6 py-14 text-center space-y-4">
                    <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      No apps published yet
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Click Add / Publish App to add your first Android APK to the public
                      storefront.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenNewApp}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Add first app
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800/80 rounded-xl bg-white dark:bg-[#0A1220]">
                    <table className="w-full text-left border-collapse min-w-[680px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800/80 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-5">App</th>
                          <th className="py-3 px-4">Version</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Downloads</th>
                          <th className="py-3 px-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
                        {apps.map((app) => {
                          const sizeText = formatBytes(app.apkSizeBytes);
                          return (
                            <tr
                              key={app.id}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                            >
                              <td className="py-3.5 px-5">
                                <div className="flex items-center gap-3">
                                  <AppIconTile
                                    iconKey={app.iconKey}
                                    iconUrl={app.iconUrl}
                                    alt={`${app.name} icon`}
                                    size="sm"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-900 dark:text-white truncate max-w-[200px]">
                                      {app.name}
                                    </div>
                                    <div className="text-xs font-mono text-slate-500 truncate max-w-[220px]">
                                      {app.packageName}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-mono-tabular text-slate-800 dark:text-slate-200">
                                v{app.latestVersion}
                                {sizeText ? (
                                  <span className="block text-xs text-slate-500">{sizeText}</span>
                                ) : null}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                                {app.category}
                              </td>
                              <td className="py-3.5 px-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                                {app.status}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                                {formatNumber(app.downloadCount)}
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                {confirmDeleteId === app.id ? (
                                  <div className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === app.id}
                                      onClick={() => void handleConfirmDelete(app)}
                                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"
                                    >
                                      {busyId === app.id ? 'Deleting…' : 'Confirm'}
                                    </button>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center gap-3">
                                    <button
                                      type="button"
                                      onClick={() => onOpenEditApp(app)}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer whitespace-nowrap"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(app.id)}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer whitespace-nowrap"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === 'pending' && (
              <section className="space-y-4">
                <div className="space-y-0.5">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Pending Review
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Apps submitted by public visitors. Approve to publish directly to the
                    storefront, or reject to remove.
                  </p>
                </div>

                {pendingSubmissions.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 dark:bg-[#0A1220] border border-dashed border-slate-300 dark:border-slate-800 px-6 py-14 text-center">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      No pending app submissions right now.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pendingSubmissions.map((sub) => (
                      <article
                        key={sub.id}
                        className="bg-slate-50 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-start justify-between gap-5"
                      >
                        <div className="flex items-start gap-4 min-w-0 flex-1">
                          <AppIconTile
                            iconKey="layers"
                            iconUrl={sub.iconUrl || undefined}
                            alt={`${sub.name} submitted icon`}
                            size="md"
                          />
                          <div className="space-y-2 min-w-0 flex-1">
                            <div className="space-y-0.5">
                              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                                {sub.name}
                              </h3>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                                <span className="text-slate-900 dark:text-slate-200">
                                  v{sub.version}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{sub.category}</span>
                                <span aria-hidden="true">·</span>
                                <span>{sub.minAndroid || 'Android 9.0+'}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatSafeDate(undefined, sub.createdAt)}</span>
                              </div>
                            </div>

                            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                              {sub.description}
                            </p>

                            <a
                              href={sub.downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-700 dark:text-cyan-400 hover:underline break-all"
                            >
                              {sub.downloadUrl}
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === sub.id}
                            onClick={() => void handleApprove(sub)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {busyId === sub.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            Approve & Publish
                          </button>
                          <button
                            type="button"
                            disabled={busyId === sub.id}
                            onClick={() => void handleReject(sub)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'settings' && (
              <section className="max-w-xl bg-slate-50 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 sm:p-7 space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Site settings
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Customize your site title, tagline, and public contact email.
                  </p>
                </div>

                {settingsError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-200">
                    {settingsError}
                  </div>
                )}

                <form onSubmit={handleSettingsSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Site title
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={CONSTRAINTS.STUDIO_NAME_MAX}
                      value={siteTitle}
                      onChange={(e) => setSiteTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#060B14] border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Tagline
                    </label>
                    <textarea
                      required
                      rows={3}
                      maxLength={CONSTRAINTS.SITE_TAGLINE_MAX}
                      value={siteTagline}
                      onChange={(e) => setSiteTagline(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#060B14] border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Contact email
                    </label>
                    <input
                      required
                      type="email"
                      maxLength={CONSTRAINTS.EMAIL_MAX}
                      value={siteEmail}
                      onChange={(e) => setSiteEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#060B14] border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                      Save site settings
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
