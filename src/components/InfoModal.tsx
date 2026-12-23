import React, { useEffect, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { InfoModalPage } from './NavDrawer';

interface InfoModalProps {
  page: InfoModalPage | null;
  contactEmail: string;
  onClose: () => void;
  onFeedbackSent: () => void;
}

export function InfoModal({ page, contactEmail, onClose, onFeedbackSent }: InfoModalProps) {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [appName, setAppName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!page) return;
    setSent(false);
    setErrorMsg('');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, onClose]);

  if (!page) return null;

  const titles: Record<InfoModalPage, string> = {
    faq: 'FAQ',
    dmca: 'DMCA Policy',
    privacy: 'Privacy Policy',
    feedback: 'Feedback',
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = senderName.trim();
    const cleanEmail = senderEmail.trim();
    const cleanApp = appName.trim() || 'General';
    const cleanMsg = message.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setErrorMsg('Please enter your name (at least 2 characters).');
      return;
    }
    if (cleanEmail.length < 5 || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (cleanMsg.length < 10 || cleanMsg.length > 1500) {
      setErrorMsg('Message must be between 10 and 1500 characters.');
      return;
    }

    setSending(true);
    try {
      await addDoc(collection(db, 'feedback'), {
        senderName: cleanName,
        senderEmail: cleanEmail,
        appName: cleanApp.slice(0, 80),
        message: cleanMsg,
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setSenderName('');
      setSenderEmail('');
      setAppName('');
      setMessage('');
      setSent(true);
      onFeedbackSent();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'feedback');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titles[page]}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] bg-white dark:bg-[#0A1220] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800/80">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {titles[page]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {page === 'faq' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  How do I install an APK from Jaidi Labs?
                </h3>
                <p>
                  Tap any app card, select Download APK, and open the downloaded file on your
                  Android device. If prompted, allow installs from your browser in Android Settings.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Are all apps free to download?
                </h3>
                <p>
                  Every published release listed on this storefront is available directly without
                  account registration.
                </p>
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  How can I report a bug or request a feature?
                </h3>
                <p>
                  Open the menu and select Feedback to send a message directly to the Jaidi Labs
                  team.
                </p>
              </div>
            </div>
          )}

          {page === 'dmca' && (
            <div className="space-y-4">
              <p>
                Jaidi Labs respects the intellectual property rights of developers and copyright
                holders. If you believe any listed application or asset infringes your copyright,
                please send a removal request containing:
              </p>
              <ul className="list-disc list-inside space-y-1.5">
                <li>Identification of the copyrighted work claimed to be infringed.</li>
                <li>The exact name and link of the listing on this storefront.</li>
                <li>Your contact information and a statement of good-faith ownership.</li>
              </ul>
              {contactEmail && (
                <p>
                  Send DMCA notices to{' '}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="font-medium text-cyan-700 dark:text-cyan-400 underline"
                  >
                    {contactEmail}
                  </a>
                  . Valid notices are reviewed and acted upon promptly.
                </p>
              )}
            </div>
          )}

          {page === 'privacy' && (
            <div className="space-y-4">
              <p>
                Jaidi Labs is built with a privacy-first mindset. Regular visitors can browse and
                download apps without creating an account.
              </p>
              <ul className="list-disc list-inside space-y-1.5">
                <li>
                  Theme preference (Dark Navy or Light mode) is stored locally on your device.
                </li>
                <li>
                  Anonymous download counters help track which versions are most useful without
                  identifying individual users.
                </li>
                <li>
                  Contact details submitted through the Feedback form are private and visible only
                  to the site administrator to respond to your inquiry.
                </li>
              </ul>
            </div>
          )}

          {page === 'feedback' &&
            (sent ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-500/30 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Feedback received
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Thank you for sharing your message with Jaidi Labs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                {errorMsg && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-200">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Your name *
                    </label>
                    <input
                      required
                      type="text"
                      maxLength={80}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Name"
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#060B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Email *
                    </label>
                    <input
                      required
                      type="email"
                      maxLength={120}
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#060B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    App name (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="e.g. General or app title"
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#060B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Message *
                  </label>
                  <textarea
                    required
                    rows={4}
                    maxLength={1500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your feedback, bug report, or suggestion..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#060B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-500 dark:bg-cyan-400 text-white dark:text-slate-950 hover:bg-cyan-600 dark:hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {sending && <Loader2 className="w-4 h-4 animate-spin" />}
                    Send feedback
                  </button>
                </div>
              </form>
            ))}
        </div>
      </div>
    </div>
  );
}
