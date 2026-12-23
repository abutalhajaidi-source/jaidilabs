import { useEffect } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { JaidiLogo } from './JaidiLogo';

export type InfoModalPage = 'faq' | 'dmca' | 'privacy' | 'feedback';

interface NavDrawerProps {
  open: boolean;
  activeView: 'home' | 'programs';
  onClose: () => void;
  onSelectHome: () => void;
  onSelectPrograms: () => void;
  onOpenInfo: (page: InfoModalPage) => void;
}

export function NavDrawer({
  open,
  activeView,
  onClose,
  onSelectHome,
  onSelectPrograms,
  onOpenInfo,
}: NavDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const itemClass = (active = false) =>
    `w-full flex items-center justify-between px-4 py-3.5 text-sm font-medium rounded-xl transition-colors cursor-pointer ${
      active
        ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-400/10 dark:text-cyan-300'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-white'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside className="relative w-72 max-w-[82vw] h-full bg-white dark:bg-[#080F1C] border-r border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <JaidiLogo size="xs" />
            <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Jaidi Labs
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          <button
            type="button"
            onClick={() => {
              onSelectHome();
              onClose();
            }}
            className={itemClass(activeView === 'home')}
          >
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectPrograms();
              onClose();
            }}
            className={itemClass(activeView === 'programs')}
          >
            <span>Programs</span>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          </button>

          <div className="my-2 border-t border-slate-200/80 dark:border-slate-800/80" />

          <button
            type="button"
            onClick={() => {
              onOpenInfo('faq');
              onClose();
            }}
            className={itemClass(false)}
          >
            <span>FAQ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenInfo('dmca');
              onClose();
            }}
            className={itemClass(false)}
          >
            <span>DMCA Policy</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenInfo('privacy');
              onClose();
            }}
            className={itemClass(false)}
          >
            <span>Privacy Policy</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenInfo('feedback');
              onClose();
            }}
            className={itemClass(false)}
          >
            <span>Feedback</span>
          </button>
        </nav>

        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800/80">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            © {new Date().getFullYear()} Jaidi Labs
          </p>
        </div>
      </aside>
    </div>
  );
}
