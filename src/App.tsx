import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ArrowLeft, Menu, Moon, Search, Sun } from 'lucide-react';
import { AppDetailDrawer } from './components/AppDetailDrawer';
import { AppIconTile } from './components/AppIconTile';
import { DeveloperConsole } from './components/DeveloperConsole';
import { DeveloperModal } from './components/DeveloperModal';
import { InfoModal } from './components/InfoModal';
import { JaidiLogo } from './components/JaidiLogo';
import { NavDrawer, type InfoModalPage } from './components/NavDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { SubmitAppModal } from './components/SubmitAppModal';
import { UploadApkModal, type UploadModalMode } from './components/UploadApkModal';
import { DEFAULT_DEVELOPER_PROFILE } from './data/seedCatalog';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  CONSTRAINTS,
  deriveTagline,
  slugify,
  todayDayKey,
  type AppEntry,
  type AppRelease,
  type AppSubmission,
  type DeveloperProfile,
} from './types';

function isSecretAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('admin') === 'true' || window.location.hash === '#admin';
}

function getInitialTheme(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  try {
    return localStorage.getItem('jaidi-theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isSecretAdminRoute());
  const [storeView, setStoreView] = useState<'home' | 'programs'>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [infoPage, setInfoPage] = useState<InfoModalPage | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [apps, setApps] = useState<AppEntry[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);
  const [submissions, setSubmissions] = useState<AppSubmission[]>([]);
  const [profile, setProfile] = useState<Omit<DeveloperProfile, 'updatedAt'>>(
    DEFAULT_DEVELOPER_PROFILE
  );

  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModalMode, setUploadModalMode] = useState<UploadModalMode>('new-app');
  const [uploadTargetApp, setUploadTargetApp] = useState<AppEntry | null>(null);
  const [siteSettingsOpen, setSiteSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');

  // Apply dual theme class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#060B14' : '#FFFFFF');
    }
    try {
      localStorage.setItem('jaidi-theme', theme);
    } catch {
      // Ignore storage failures
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const navigatePublic = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
    setIsAdminRoute(false);
    setStoreView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isSecretAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3200);
  };

  // Auth listener + trusted admin verification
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

  // Real-time apps catalog subscription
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
          const ta = a.createdAt?.toMillis?.() ?? Date.now();
          const tb = b.createdAt?.toMillis?.() ?? Date.now();
          return tb - ta;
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

  // Public site settings
  useEffect(() => {
    if (!authReady) return;
    const ref = doc(db, 'developerProfile', 'main');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as DeveloperProfile;
          setProfile({
            studioName: data.studioName || DEFAULT_DEVELOPER_PROFILE.studioName,
            founderName: data.founderName || DEFAULT_DEVELOPER_PROFILE.founderName,
            tagline: data.tagline || DEFAULT_DEVELOPER_PROFILE.tagline,
            bio: data.bio || DEFAULT_DEVELOPER_PROFILE.bio,
            contactEmail: data.contactEmail || DEFAULT_DEVELOPER_PROFILE.contactEmail,
            githubUrl: data.githubUrl || '',
            websiteUrl: data.websiteUrl || '',
            location: data.location || '',
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'developerProfile/main');
      }
    );
    return unsub;
  }, [authReady]);

  // Admin-only pending review queue
  useEffect(() => {
    if (!authReady || !isAdmin || !user) {
      setSubmissions([]);
      return;
    }
    const q = query(collection(db, 'appSubmissions'), orderBy('createdAt', 'desc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setSubmissions(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AppSubmission, 'id'>),
          }))
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'appSubmissions');
      }
    );
    return unsub;
  }, [authReady, isAdmin, user]);

  const publicApps = useMemo(
    () => apps.filter((app) => app.status === 'published' || app.status === 'beta'),
    [apps]
  );

  const selectedApp = useMemo(
    () => apps.find((a) => a.id === selectedAppId) || null,
    [apps, selectedAppId]
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setAuthError(
          `Domain "${host}" is not authorized yet in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Sign-in popup was blocked by your browser. Allow popups and try again.');
      } else if (!msg.includes('popup-closed-by-user')) {
        setAuthError(
          'Google sign-in could not complete. If you use Brave Shields, turn Shields off for this site and retry.'
        );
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
      showToast('APK download link is not available yet.');
      return;
    }

    const link = document.createElement('a');
    link.href = targetUrl;
    link.download = fileName;
    link.target = targetUrl.startsWith('https://') ? '_blank' : '_self';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();

    showToast(`Downloading ${app.name} v${versionLabel}`);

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

  const handleDeleteApp = async (app: AppEntry) => {
    try {
      const releasesSnap = await getDocs(query(collection(db, 'apps', app.id, 'releases'), limit(50)));
      for (const relDoc of releasesSnap.docs) {
        await deleteDoc(relDoc.ref);
      }
      await deleteDoc(doc(db, 'apps', app.id));
      if (selectedAppId === app.id) setSelectedAppId(null);
      showToast(`Deleted ${app.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `apps/${app.id}`);
    }
  };

  const handleApproveSubmission = async (sub: AppSubmission) => {
    if (!user || !isAdmin) return;
    const baseSlug = slugify(sub.name);
    const appId = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    const releaseId = `v${slugify(sub.version)}-1`;
    const safePackage =
      sub.packageName && CONSTRAINTS.PACKAGE_PATTERN.test(sub.packageName)
        ? sub.packageName
        : `com.jaidilabs.${baseSlug.replace(/-/g, '').slice(0, 24) || 'app'}`;
    const safeFileName = `${baseSlug}-v${sub.version}.apk`.slice(0, 180);
    const safeTagline = deriveTagline(sub.description, sub.name);
    const safeMinAndroid = (sub.minAndroid || 'Android 9.0+').slice(0, CONSTRAINTS.MIN_ANDROID_MAX);

    try {
      await setDoc(doc(db, 'apps', appId), {
        name: sub.name.slice(0, CONSTRAINTS.NAME_MAX),
        slug: baseSlug,
        packageName: safePackage.slice(0, CONSTRAINTS.PACKAGE_MAX),
        tagline: safeTagline.slice(0, CONSTRAINTS.TAGLINE_MAX),
        description: sub.description.slice(0, CONSTRAINTS.DESC_MAX),
        category: sub.category,
        iconKey: 'layers',
        iconUrl: (sub.iconUrl || '').slice(0, CONSTRAINTS.URL_MAX),
        previewImage: '',
        latestVersion: sub.version.slice(0, CONSTRAINTS.VERSION_MAX),
        latestVersionCode: 1,
        minAndroid: safeMinAndroid,
        apkSizeBytes: 0,
        sha256: '',
        downloadUrl: sub.downloadUrl.slice(0, CONSTRAINTS.URL_MAX),
        apkFileName: safeFileName,
        sourceType: 'external',
        downloadCount: 0,
        status: 'published',
        featured: false,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'apps', appId, 'releases', releaseId), {
        appId,
        version: sub.version.slice(0, CONSTRAINTS.VERSION_MAX),
        versionCode: 1,
        channel: 'stable',
        releaseDate: todayDayKey(),
        notes: `Approved and published on ${profile.studioName}.`,
        highlights: [],
        apkSizeBytes: 0,
        sha256: '',
        downloadUrl: sub.downloadUrl.slice(0, CONSTRAINTS.URL_MAX),
        apkFileName: safeFileName,
        minAndroid: safeMinAndroid,
        downloadCount: 0,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'appSubmissions', sub.id), {
        status: 'approved',
      });

      showToast(`Approved and published ${sub.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `apps/${appId}`);
    }
  };

  const handleRejectSubmission = async (sub: AppSubmission) => {
    try {
      await deleteDoc(doc(db, 'appSubmissions', sub.id));
      showToast(`Rejected ${sub.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `appSubmissions/${sub.id}`);
    }
  };

  const handleSaveSiteSettings = async (settings: {
    studioName: string;
    tagline: string;
    contactEmail: string;
  }) => {
    try {
      await setDoc(doc(db, 'developerProfile', 'main'), {
        studioName: settings.studioName.slice(0, CONSTRAINTS.STUDIO_NAME_MAX),
        founderName: (profile.founderName || settings.studioName).slice(0, 80),
        tagline: settings.tagline.slice(0, CONSTRAINTS.SITE_TAGLINE_MAX),
        bio: (profile.bio || 'Official Android app storefront.').slice(0, 1000),
        contactEmail: settings.contactEmail.slice(0, CONSTRAINTS.EMAIL_MAX),
        location: (profile.location || '').slice(0, 80),
        githubUrl: (profile.githubUrl || '').slice(0, 240),
        websiteUrl: (profile.websiteUrl || '').slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      showToast('Site settings saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'developerProfile/main');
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
    <div className="min-h-screen bg-white text-slate-900 dark:bg-[#060B14] dark:text-slate-100 flex flex-col transition-colors duration-200">
      {isAdminRoute ? (
        <DeveloperConsole
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          signingIn={signingIn}
          authError={authError}
          apps={apps}
          submissions={submissions}
          profile={profile}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onNavigatePublic={navigatePublic}
          onOpenNewApp={openNewAppModal}
          onOpenEditApp={openEditAppModal}
          onDeleteApp={handleDeleteApp}
          onApproveSubmission={handleApproveSubmission}
          onRejectSubmission={handleRejectSubmission}
          onSaveSiteSettings={handleSaveSiteSettings}
        />
      ) : (
        <>
          {/* Clean 3-Column Header: Hamburger (left) | JL Monogram ONLY (dead center) | Theme Toggle + Search (right) */}
          <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#060B14]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 transition-colors duration-200">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center">
              {/* Left: Hamburger Menu Button */}
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open navigation menu"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>
              </div>

              {/* Center: ONLY the transparent JL monogram icon */}
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setStoreView('home');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  aria-label="Jaidi Labs Home"
                  className="inline-flex items-center justify-center p-1.5 rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <JaidiLogo className="h-8 w-auto" />
                </button>
              </div>

              {/* Right: Theme Toggle (Sun/Moon) next to Search Icon */}
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark navy mode'}
                  title={theme === 'dark' ? 'Light mode' : 'Dark Navy mode'}
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>

                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search apps"
                  title="Search apps"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <Search className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-5 pb-14 space-y-7">
            {/* Hero Brand Banner (Home view only): strictly JL monogram + "by Jaidi Labs" */}
            {storeView === 'home' ? (
              <section
                aria-label="Jaidi Labs"
                className="rounded-3xl bg-slate-100 dark:bg-[#0D1119] border border-slate-200 dark:border-slate-800/80 py-14 sm:py-16 px-6 flex flex-col items-center justify-center gap-4 transition-colors duration-200"
              >
                <JaidiLogo className="h-20 sm:h-24 w-auto" />
                <p className="text-sm sm:text-base tracking-wide text-slate-500 dark:text-slate-400">
                  by{' '}
                  <span className="font-display font-semibold text-slate-900 dark:text-white">
                    Jaidi Labs
                  </span>
                </p>
              </section>
            ) : (
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStoreView('home')}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Home
                </button>
              </div>
            )}

            {/* 2-Column App Grid Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white uppercase">
                  {storeView === 'programs' ? 'Programs' : 'LATEST APPS'}
                </h1>
              </div>

              {loadingApps ? (
                <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
                  {[1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-slate-100 dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800/80 p-3.5 sm:p-4 space-y-3 animate-pulse"
                    >
                      <div className="w-full aspect-square rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
                      <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800/70" />
                      <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800/70" />
                    </div>
                  ))}
                </div>
              ) : publicApps.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 dark:bg-[#0A1220] border border-dashed border-slate-300 dark:border-slate-800 px-6 py-16 text-center space-y-2">
                  <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    No apps published yet. Check back soon!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
                  {publicApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedAppId(app.id)}
                      className="group text-left rounded-2xl bg-slate-50 hover:bg-slate-100/90 dark:bg-[#0A1220] dark:hover:bg-[#0F192B] border border-slate-200 dark:border-slate-800/80 hover:border-cyan-500/50 p-3 sm:p-4 flex flex-col gap-3 transition-all duration-200 cursor-pointer"
                    >
                      <div className="w-full overflow-hidden rounded-2xl transition-transform duration-200 group-hover:scale-[1.015]">
                        <AppIconTile
                          iconKey={app.iconKey}
                          iconUrl={app.iconUrl}
                          alt={`${app.name} icon`}
                          size="full"
                        />
                      </div>

                      <div className="min-w-0 space-y-0.5 px-0.5">
                        <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate group-hover:text-cyan-700 dark:group-hover:text-cyan-300 transition-colors">
                          {app.name}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          Jaidi Labs · {app.category}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </main>

          {/* Clean Footer — no social icons, no login/admin links */}
          <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-[#050911] transition-colors duration-200">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 flex flex-col items-center text-center gap-3">
              <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setInfoPage('faq')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  FAQ
                </button>
                <button
                  type="button"
                  onClick={() => setInfoPage('dmca')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  DMCA Policy
                </button>
                <button
                  type="button"
                  onClick={() => setInfoPage('privacy')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setInfoPage('feedback')}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Feedback
                </button>
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                © {new Date().getFullYear()} Jaidi Labs
              </p>
            </div>
          </footer>
        </>
      )}

      {/* Slide-Out Navigation Drawer */}
      <NavDrawer
        open={drawerOpen}
        activeView={storeView}
        onClose={() => setDrawerOpen(false)}
        onSelectHome={() => {
          setStoreView('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectPrograms={() => {
          setStoreView('programs');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenInfo={(page) => setInfoPage(page)}
      />

      {/* Search Bar Overlay */}
      <SearchOverlay
        open={searchOpen}
        query={searchQuery}
        apps={publicApps}
        onQueryChange={setSearchQuery}
        onSelectApp={(id) => setSelectedAppId(id)}
        onClose={() => setSearchOpen(false)}
      />

      {/* Info & Feedback Modal */}
      <InfoModal
        page={infoPage}
        contactEmail={profile.contactEmail}
        onClose={() => setInfoPage(null)}
        onFeedbackSent={() => showToast('Feedback sent')}
      />

      {/* Public App Submission Modal (kept wired if needed by admin or future flow) */}
      <SubmitAppModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onSubmitted={(appName) => showToast(`${appName} submitted for review`)}
      />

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

      {/* Admin Add / Edit / Publish Release Modal */}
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

      {/* Admin Site Settings Modal */}
      {user && isAdmin && (
        <DeveloperModal
          open={siteSettingsOpen}
          profile={profile}
          onClose={() => setSiteSettingsOpen(false)}
          onSaved={(msg) => showToast(msg)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0A1220] border border-cyan-500/40 text-sm text-slate-900 dark:text-white shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
