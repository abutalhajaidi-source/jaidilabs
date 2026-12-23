import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowRight,
  Check,
  Download,
  Edit3,
  ExternalLink,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { AppDetailDrawer } from './components/AppDetailDrawer';
import { AppIconTile } from './components/AppIconTile';
import { DeveloperModal } from './components/DeveloperModal';
import { FeedbackModal } from './components/FeedbackModal';
import { JaidiLogo } from './components/JaidiLogo';
import { UploadApkModal, type UploadModalMode } from './components/UploadApkModal';
import {
  DEFAULT_DEVELOPER_PROFILE,
  DEVELOPER_AVATAR_IMG,
  HERO_BANNER_IMG,
  SHOWCASE_APPS,
  seedInitialCatalog,
} from './data/seedCatalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  formatBytes,
  formatNumber,
  formatSafeDate,
  todayDayKey,
  type AppCategory,
  type AppEntry,
  type AppRelease,
  type DeveloperProfile,
  type DownloadEvent,
  type FeedbackMessage,
} from './types';

const FILTER_CATEGORIES: ('All' | AppCategory)[] = [
  'All',
  'Media',
  'Audio',
  'Utility',
  'Productivity',
  'Tools',
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [apps, setApps] = useState<AppEntry[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [events, setEvents] = useState<DownloadEvent[]>([]);
  const [profile, setProfile] = useState<Omit<DeveloperProfile, 'updatedAt'>>(
    DEFAULT_DEVELOPER_PROFILE
  );
  const [feedbackList, setFeedbackList] = useState<FeedbackMessage[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | AppCategory>('All');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModalMode, setUploadModalMode] = useState<UploadModalMode>('new-app');
  const [uploadTargetApp, setUploadTargetApp] = useState<AppEntry | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [devEditOpen, setDevEditOpen] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3200);
  };

  // Auth listener + admin verification against trusted Firestore collection
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const emailVerified = currentUser.emailVerified === true;
      const email = currentUser.email?.toLowerCase() || '';
      if (emailVerified && BOOTSTRAPPED_ADMIN_EMAILS.includes(email)) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
        setIsAdmin(emailVerified && adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Real-time apps subscription (scoped securely based on admin status)
  useEffect(() => {
    if (!authReady) return;
    setLoadingApps(true);
    const appsPath = 'apps';
    const q = isAdmin
      ? query(collection(db, appsPath), limit(50))
      : query(
          collection(db, appsPath),
          where('status', 'in', ['published', 'beta']),
          limit(50)
        );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppEntry, 'id'>),
        }));
        items.sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return b.downloadCount - a.downloadCount;
        });
        setApps(items);
        setLoadingApps(false);
      },
      (error) => {
        setLoadingApps(false);
        handleFirestoreError(error, OperationType.LIST, appsPath);
      }
    );

    return unsub;
  }, [authReady, isAdmin]);

  // Real-time download events for live 7-day chart
  useEffect(() => {
    if (!authReady) return;
    const eventsPath = 'downloadEvents';
    const q = query(collection(db, eventsPath), orderBy('createdAt', 'desc'), limit(150));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        setEvents(
          snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DownloadEvent, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, eventsPath);
      }
    );

    return unsub;
  }, [authReady]);

  // Public developer profile
  useEffect(() => {
    if (!authReady) return;
    const ref = doc(db, 'developerProfile', 'main');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as DeveloperProfile;
          setProfile({
            studioName: data.studioName,
            founderName: data.founderName,
            tagline: data.tagline,
            bio: data.bio,
            contactEmail: data.contactEmail,
            githubUrl: data.githubUrl,
            websiteUrl: data.websiteUrl,
            location: data.location,
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'developerProfile/main');
      }
    );
    return unsub;
  }, [authReady]);

  // Admin-only feedback inbox subscription
  useEffect(() => {
    if (!authReady || !isAdmin || !user) {
      setFeedbackList([]);
      return;
    }
    const q = query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(30));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setFeedbackList(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FeedbackMessage, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'feedback');
      }
    );
    return unsub;
  }, [authReady, isAdmin, user]);

  const displayApps = useMemo<(AppEntry & { isShowcase?: boolean })[]>(
    () => (apps.length > 0 ? apps : SHOWCASE_APPS),
    [apps]
  );

  const usingShowcase = apps.length === 0 && !loadingApps;

  const selectedApp = useMemo(
    () => displayApps.find((a) => a.id === selectedAppId) || null,
    [displayApps, selectedAppId]
  );

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayApps.filter((app) => {
      const catMatch = activeCategory === 'All' || app.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.tagline.toLowerCase().includes(q) ||
        app.packageName.toLowerCase().includes(q)
      );
    });
  }, [displayApps, activeCategory, searchQuery]);

  const stats = useMemo(() => {
    const totalDownloads = displayApps.reduce((sum, item) => sum + (item.downloadCount || 0), 0);
    const verifiedApks = displayApps.filter((item) => Boolean(item.sha256)).length;
    const latestApp = [...displayApps].sort((a, b) => {
      const ta = a.updatedAt?.toMillis?.() || 0;
      const tb = b.updatedAt?.toMillis?.() || 0;
      return tb - ta;
    })[0];
    return {
      totalDownloads,
      activeApps: displayApps.length,
      verifiedApks,
      latestLabel: latestApp
        ? `${latestApp.name.replace(/^JAIDI\s+/i, '')} v${latestApp.latestVersion}`
        : '—',
    };
  }, [displayApps]);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      if (err instanceof Error && !err.message.includes('popup-closed-by-user')) {
        showToast('Sign-in was cancelled or blocked.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out');
  };

  const handleDownload = async (app: AppEntry, release?: AppRelease) => {
    const targetUrl = release?.downloadUrl || app.downloadUrl;
    const fileName = release?.apkFileName || app.apkFileName || `${app.slug}.apk`;
    const versionLabel = release?.version || app.latestVersion;

    if (!targetUrl) {
      showToast('No APK binary has been attached yet.');
      return;
    }

    // Trigger browser file download immediately
    const link = document.createElement('a');
    link.href = targetUrl;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(`Downloading ${app.name} v${versionLabel}`);

    // Atomically record real-time download stats in Firestore
    try {
      await updateDoc(doc(db, 'apps', app.id), {
        downloadCount: increment(1),
      });
      if (release) {
        await updateDoc(doc(db, 'apps', app.id, 'releases', release.id), {
          downloadCount: increment(1),
        });
      }
      await addDoc(collection(db, 'downloadEvents'), {
        appId: app.id,
        appName: app.name.slice(0, 60),
        version: versionLabel.slice(0, 30),
        dayKey: todayDayKey(),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `apps/${app.id}`);
    }
  };

  const handleSeedCatalog = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      await seedInitialCatalog(user.uid);
      showToast('Official JAIDI LABS catalog added');
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleFeedbackStatus = async (item: FeedbackMessage) => {
    const nextStatus = item.status === 'new' ? 'reviewed' : 'new';
    try {
      await updateDoc(doc(db, 'feedback', item.id), { status: nextStatus });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `feedback/${item.id}`);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'feedback', id));
      showToast('Feedback removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `feedback/${id}`);
    }
  };

  const openNewAppModal = () => {
    setUploadModalMode('new-app');
    setUploadTargetApp(null);
    setUploadModalOpen(true);
  };

  const openNewReleaseModal = (app: AppEntry) => {
    setUploadModalMode('new-release');
    setUploadTargetApp(app);
    setUploadModalOpen(true);
  };

  const openEditAppModal = (app: AppEntry) => {
    setUploadModalMode('edit-app');
    setUploadTargetApp(app);
    setUploadModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-slate-100 flex flex-col">
      {/* Top Bar Contract: exactly 3 single-line zones */}
      <header className="sticky top-0 z-40 bg-[#060B14]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            JAIDI LABS
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a
              href="#apps"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Apps
            </a>
            <a
              href="#releases"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Releases
            </a>
            <a
              href="#analytics"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Analytics
            </a>
            <a
              href="#developer"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Developer
            </a>
          </nav>

          <div className="shrink-0">
            {isAdmin && user ? (
              <button
                type="button"
                onClick={openNewAppModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload APK
              </button>
            ) : user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {signingIn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Developer login
              </button>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-6">
        {/* Hero Split */}
        <section className="py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <JaidiLogo framed size="xl" />

            <div className="space-y-3">
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                {profile.studioName}
              </h1>
              <p className="text-lg text-slate-300 max-w-xl leading-relaxed">
                {profile.tagline}
              </p>
              <p className="text-xs text-slate-400">
                Developed and designed by <span className="text-cyan-300 font-medium">{profile.founderName}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#apps"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0"
              >
                Browse apps
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg border border-slate-700/80 text-slate-200 hover:bg-slate-800/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Contact studio
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[260px] lg:min-h-0">
            <div className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-800/80 bg-[#0A1220]">
              <img
                src={HERO_BANNER_IMG}
                alt="JAIDI LABS Android hardware studio showcase"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060B14]/70 via-transparent to-transparent" />
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Live KPI Row */}
        <section
          aria-label="Live distribution metrics"
          className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-800/80 py-7 gap-y-6 gap-x-8"
        >
          <div className="space-y-1">
            <p className="text-xs text-slate-400">Total downloads</p>
            <p className="font-mono-tabular text-2xl font-semibold text-white">
              {formatNumber(stats.totalDownloads)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-400">Active apps</p>
            <p className="font-mono-tabular text-2xl font-semibold text-white">
              {formatNumber(stats.activeApps)}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-400">Verified APKs</p>
            <p className="font-mono-tabular text-2xl font-semibold text-white">
              {formatNumber(stats.verifiedApks)}
            </p>
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-slate-400">Latest release</p>
            <p className="font-mono-tabular text-xl font-semibold text-cyan-300 truncate">
              {stats.latestLabel}
            </p>
          </div>
        </section>

        {/* Apps Catalog Section */}
        <section id="apps" className="py-16 space-y-8 scroll-mt-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Our apps
              </h2>
              <p className="text-sm text-slate-400">
                Official Android builds published directly by JAIDI LABS.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search apps or package..."
                  className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm bg-[#0A1220] border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                />
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={openNewAppModal}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-cyan-500/40 text-cyan-300 hover:bg-cyan-950/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Add app
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeCategory === cat
                    ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/30'
                    : 'text-slate-400 hover:text-white border border-transparent hover:bg-slate-800/50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {isAdmin && usingShowcase && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 rounded-xl bg-[#0A1220] border border-cyan-500/25">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-white">Preview catalog active</p>
                <p className="text-xs text-slate-400">
                  Sync JAIDI GALLERY and JAIDI MUSIC to your database to attach real .apk files and track live downloads.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedCatalog()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {seeding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Sync to cloud
              </button>
            </div>
          )}

          {loadingApps ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-80 rounded-2xl bg-[#0A1220] border border-slate-800/80 animate-pulse"
                />
              ))}
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="rounded-2xl bg-[#0A1220] border border-dashed border-slate-800 px-6 py-14 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-white">No matching apps found</p>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Try clearing your search term or switching the category filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {filteredApps.map((app) => (
                <article
                  key={app.id}
                  className="group bg-[#0A1220] border border-slate-800/80 hover:border-cyan-500/40 rounded-2xl overflow-hidden flex flex-col transition-colors duration-200"
                >
                  {app.previewImage && (
                    <button
                      type="button"
                      onClick={() => setSelectedAppId(app.id)}
                      className="relative aspect-[16/10] w-full overflow-hidden bg-[#060B14] border-b border-slate-800/70 text-left cursor-pointer"
                    >
                      <img
                        src={app.previewImage}
                        alt={`${app.name} Android interface preview`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0A1220]/70 via-transparent to-transparent" />
                    </button>
                  )}

                  <div className="p-6 flex flex-col justify-between flex-1 gap-6">
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        <AppIconTile iconKey={app.iconKey} size="md" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="font-display text-lg font-bold text-white truncate">
                            {app.name}
                          </h3>
                          <p className="text-sm text-slate-400 line-clamp-2">{app.tagline}</p>
                        </div>
                      </div>

                      {/* Zero-pill inline metadata */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 font-mono-tabular">
                        <span className="text-slate-200">v{app.latestVersion}</span>
                        <span aria-hidden="true">·</span>
                        <span>{app.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{app.minAndroid}</span>
                        {app.apkSizeBytes > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatBytes(app.apkSizeBytes)}</span>
                          </>
                        )}
                        {app.downloadCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatNumber(app.downloadCount)} downloads</span>
                          </>
                        )}
                        {app.status !== 'published' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-400 capitalize">{app.status}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => setSelectedAppId(app.id)}
                        className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-800/80 text-white hover:bg-slate-700/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Explore
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          app.downloadUrl ? void handleDownload(app) : setSelectedAppId(app.id)
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {app.downloadUrl ? (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            Download APK
                          </>
                        ) : (
                          <>
                            Release notes
                            <ArrowRight className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Studio Craft Principles Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-slate-800/70">
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-white">Direct signed builds</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Every APK is packaged and published straight from JAIDI LABS without third-party re-hosts.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-white">SHA-256 verification</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Uploaded packages automatically receive a cryptographic digest so users can confirm file integrity.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-white">Zero trackers or ads</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Designed to stay lightweight, offline-friendly, and fast on both flagship and everyday Android phones.
              </p>
            </div>
          </div>
        </section>

        {/* Releases Index Table */}
        <section id="releases" className="py-12 border-t border-slate-800/80 space-y-6 scroll-mt-16">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-white tracking-tight">
              Release index
            </h2>
            <p className="text-sm text-slate-400">
              Latest published builds, minimum Android compatibility, and checksum verification status.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-800/80 rounded-xl bg-[#0A1220]">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs font-medium text-slate-400">
                  <th className="py-3 px-5">Application</th>
                  <th className="py-3 px-4">Version</th>
                  <th className="py-3 px-4">Requirement</th>
                  <th className="py-3 px-4">Integrity</th>
                  <th className="py-3 px-4 text-right">Downloads</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {displayApps.map((app) => (
                    <tr
                      key={app.id}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => setSelectedAppId(app.id)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-medium text-white group-hover:text-cyan-300 transition-colors">
                            {app.name}
                          </div>
                          <div className="text-xs font-mono text-slate-500">{app.packageName}</div>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular text-slate-200">
                        v{app.latestVersion}
                      </td>
                      <td className="py-3.5 px-4 text-slate-400">{app.minAndroid}</td>
                      <td className="py-3.5 px-4 text-xs">
                        {app.sha256 ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-400">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            SHA-256 verified
                          </span>
                        ) : (
                          <span className="text-slate-500">Pending APK</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                        {formatNumber(app.downloadCount)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            app.downloadUrl ? void handleDownload(app) : setSelectedAppId(app.id)
                          }
                          className="text-xs font-medium text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {app.downloadUrl ? 'Download' : 'View notes'}
                        </button>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </section>

        {/* Real-Time Download Analytics */}
        <section id="analytics" className="py-12 border-t border-slate-800/80 space-y-6 scroll-mt-16">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-white tracking-tight">
              Real-time analytics
            </h2>
            <p className="text-sm text-slate-400">
              Live install counts and 7-day download velocity updated instantaneously.
            </p>
          </div>
          <AnalyticsPanel apps={displayApps} events={events} />
        </section>

        {/* Developer Details & Contact */}
        <section id="developer" className="py-16 border-t border-slate-800/80 space-y-10 scroll-mt-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 bg-[#0A1220] border border-slate-800/80 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-slate-700/70 shrink-0 bg-[#060B14]">
                <img
                  src={DEVELOPER_AVATAR_IMG}
                  alt={profile.founderName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="space-y-3 min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {profile.founderName}
                    </h2>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>Founder, {profile.studioName}</span>
                      {profile.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <MapPin className="w-3 h-3" />
                          <span>{profile.location}</span>
                        </>
                      )}
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setDevEditOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">{profile.bio}</p>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium">
                  {profile.githubUrl && (
                    <a
                      href={profile.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                    >
                      GitHub
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {profile.websiteUrl && (
                    <a
                      href={profile.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                    >
                      Website
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#0A1220] border border-slate-800/80 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <h3 className="font-display text-lg font-semibold text-white">
                  Contact & Feedback
                </h3>
                <a
                  href={`mailto:${profile.contactEmail}`}
                  className="flex items-center gap-3.5 p-3.5 rounded-xl bg-[#060B14] border border-slate-800 hover:border-cyan-500/40 transition-colors group"
                >
                  <div className="w-10 h-10 rounded-lg bg-cyan-950/50 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <span className="text-sm text-slate-200 group-hover:text-white truncate">
                    {profile.contactEmail}
                  </span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(true)}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Send feedback
                </button>
                {user && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Admin-only Private Feedback Inbox */}
          {isAdmin && (
            <div className="bg-[#0A1220] border border-slate-800/80 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Inbox className="w-5 h-5 text-cyan-400" />
                  <h3 className="font-display text-lg font-semibold text-white">
                    Feedback inbox
                  </h3>
                </div>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  {feedbackList.length} messages · private to admin
                </span>
              </div>

              {feedbackList.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No user feedback messages yet.</p>
              ) : (
                <div className="divide-y divide-slate-800/60">
                  {feedbackList.map((item) => (
                    <div
                      key={item.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="font-semibold text-white text-sm">
                            {item.senderName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.senderEmail}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.appName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatSafeDate(undefined, item.createdAt)}</span>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed">{item.message}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleFeedbackStatus(item)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                            item.status === 'reviewed'
                              ? 'border-emerald-500/30 text-emerald-300 bg-emerald-950/30'
                              : 'border-slate-700 text-slate-300 hover:bg-slate-800/60'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {item.status === 'reviewed' ? 'Reviewed' : 'Mark reviewed'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteFeedback(item.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
                          aria-label="Delete message"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Clean Brand Footer mirroring reference identity */}
      <footer className="border-t border-slate-800/80 bg-[#050911]">
        <div className="max-w-6xl mx-auto px-6 py-12 flex flex-col items-center text-center space-y-5">
          <div className="flex flex-col items-center gap-2.5">
            <JaidiLogo framed size="md" />
            <p className="text-sm text-slate-400">
              by <span className="font-display font-semibold text-white">Jaidi Labs</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500">
            <a href="#apps" className="hover:text-slate-300 transition-colors">
              Apps
            </a>
            <a href="#releases" className="hover:text-slate-300 transition-colors">
              Releases
            </a>
            <a href="#analytics" className="hover:text-slate-300 transition-colors">
              Analytics
            </a>
            <a href="#developer" className="hover:text-slate-300 transition-colors">
              Developer
            </a>
            <span>© {new Date().getFullYear()} JAIDI LABS</span>
          </div>
        </div>
      </footer>

      {/* App Detail Slide-Over Drawer */}
      <AppDetailDrawer
        app={selectedApp}
        isAdmin={isAdmin}
        onClose={() => setSelectedAppId(null)}
        onDownload={handleDownload}
        onOpenNewRelease={openNewReleaseModal}
        onOpenEditApp={openEditAppModal}
        onDeleted={(name) => showToast(`Deleted ${name}`)}
      />

      {/* Upload / Edit / Publish Release Modal */}
      {user && isAdmin && (
        <UploadApkModal
          open={uploadModalOpen}
          mode={uploadModalMode}
          ownerUid={user.uid}
          targetApp={uploadTargetApp}
          onClose={() => setUploadModalOpen(false)}
          onSuccess={(msg) => showToast(msg)}
        />
      )}

      {/* Developer Profile Edit Modal */}
      {isAdmin && (
        <DeveloperModal
          open={devEditOpen}
          profile={profile}
          onClose={() => setDevEditOpen(false)}
          onSaved={(msg) => showToast(msg)}
        />
      )}

      {/* Public Contact & Feedback Modal */}
      <FeedbackModal
        open={feedbackOpen}
        apps={displayApps}
        onClose={() => setFeedbackOpen(false)}
      />

      {/* Subtle Action Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#0F1A2D] border border-cyan-500/40 text-sm text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
