import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Loader2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CONSTRAINTS, type DeveloperProfile } from '../types';

interface DeveloperModalProps {
  open: boolean;
  profile: Omit<DeveloperProfile, 'updatedAt'>;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function DeveloperModal({ open, profile, onClose, onSaved }: DeveloperModalProps) {
  const [studioName, setStudioName] = useState(profile.studioName);
  const [tagline, setTagline] = useState(profile.tagline);
  const [contactEmail, setContactEmail] = useState(profile.contactEmail);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setStudioName(profile.studioName);
    setTagline(profile.tagline);
    setContactEmail(profile.contactEmail);
    setErrorMsg('');
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = studioName.trim();
    const cleanTagline = tagline.trim();
    const cleanEmail = contactEmail.trim();

    if (cleanTitle.length < CONSTRAINTS.STUDIO_NAME_MIN) {
      setErrorMsg('Hero title must be at least 2 characters.');
      return;
    }
    if (cleanTagline.length < CONSTRAINTS.SITE_TAGLINE_MIN) {
      setErrorMsg('Tagline must be at least 4 characters.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid contact email address.');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'developerProfile', 'main'), {
        studioName: cleanTitle.slice(0, CONSTRAINTS.STUDIO_NAME_MAX),
        founderName: (profile.founderName || cleanTitle).slice(0, 80),
        tagline: cleanTagline.slice(0, CONSTRAINTS.SITE_TAGLINE_MAX),
        bio: (profile.bio || 'Official Android app storefront.').slice(0, 1000),
        contactEmail: cleanEmail.slice(0, CONSTRAINTS.EMAIL_MAX),
        location: (profile.location || '').slice(0, 80),
        githubUrl: (profile.githubUrl || '').slice(0, 240),
        websiteUrl: (profile.websiteUrl || '').slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      onSaved('Site settings saved');
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'developerProfile/main');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit site settings"
    >
      <div className="bg-[#0A1220] border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <h2 className="font-display text-lg font-semibold text-white">Site settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Hero title</label>
            <input
              required
              type="text"
              maxLength={CONSTRAINTS.STUDIO_NAME_MAX}
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Tagline</label>
            <textarea
              required
              rows={2}
              maxLength={CONSTRAINTS.SITE_TAGLINE_MAX}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Contact email</label>
            <input
              required
              type="email"
              maxLength={CONSTRAINTS.EMAIL_MAX}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-300 hover:text-white rounded-lg border border-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-lg bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
