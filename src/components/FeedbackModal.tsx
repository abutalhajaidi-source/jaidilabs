import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, Loader2, Send, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CONSTRAINTS, type AppEntry } from '../types';

interface FeedbackModalProps {
  open: boolean;
  apps: AppEntry[];
  onClose: () => void;
}

export function FeedbackModal({ open, apps, onClose }: FeedbackModalProps) {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [appName, setAppName] = useState('General');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const nameTrim = senderName.trim();
    const emailTrim = senderEmail.trim();
    const msgTrim = message.trim();

    if (nameTrim.length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (emailTrim.length < 5 || !emailTrim.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (msgTrim.length < CONSTRAINTS.FEEDBACK_MSG_MIN) {
      setErrorMsg('Please include at least 10 characters in your message.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'feedback'), {
        senderName: nameTrim.slice(0, 80),
        senderEmail: emailTrim.slice(0, 120),
        appName: appName.slice(0, 80),
        message: msgTrim.slice(0, CONSTRAINTS.FEEDBACK_MSG_MAX),
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setSubmitted(true);
      setSenderName('');
      setSenderEmail('');
      setMessage('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSubmitted(false);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Contact and feedback"
    >
      <div className="bg-[#0A1220] border border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <h2 className="font-display text-lg font-semibold text-white">Send feedback</h2>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="px-6 py-10 text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-cyan-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="font-display text-lg font-semibold text-white">Message received</h3>
              <p className="text-sm text-slate-400">
                Thank you for writing to JAIDI LABS. Your message is stored privately for review.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Your name</label>
              <input
                required
                type="text"
                maxLength={80}
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. Tariq Rahman"
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Email address
              </label>
              <input
                required
                type="email"
                maxLength={120}
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Related app</label>
              <select
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="General">General studio inquiry</option>
                {apps.map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Message</label>
              <textarea
                required
                rows={4}
                maxLength={CONSTRAINTS.FEEDBACK_MSG_MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share a bug report, feature request, or collaboration note..."
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-sm text-slate-300 hover:text-white rounded-lg border border-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Send message
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
