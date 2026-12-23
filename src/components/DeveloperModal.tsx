import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Loader2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { DeveloperProfile } from '../types';

interface DeveloperModalProps {
  open: boolean;
  profile: Omit<DeveloperProfile, 'updatedAt'>;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function DeveloperModal({ open, profile, onClose, onSaved }: DeveloperModalProps) {
  const [studioName, setStudioName] = useState(profile.studioName);
  const [founderName, setFounderName] = useState(profile.founderName);
  const [tagline, setTagline] = useState(profile.tagline);
  const [bio, setBio] = useState(profile.bio);
  const [contactEmail, setContactEmail] = useState(profile.contactEmail);
  const [location, setLocation] = useState(profile.location);
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl);
  const [websiteUrl, setWebsiteUrl] = useState(profile.websiteUrl);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setStudioName(profile.studioName);
    setFounderName(profile.founderName);
    setTagline(profile.tagline);
    setBio(profile.bio);
    setContactEmail(profile.contactEmail);
    setLocation(profile.location);
    setGithubUrl(profile.githubUrl);
    setWebsiteUrl(profile.websiteUrl);
    setErrorMsg('');
  }, [open, profile]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (githubUrl.trim() && !githubUrl.trim().startsWith('https://')) {
      setErrorMsg('GitHub URL must start with https://');
      return;
    }
    if (websiteUrl.trim() && !websiteUrl.trim().startsWith('https://')) {
      setErrorMsg('Website URL must start with https://');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'developerProfile', 'main'), {
        studioName: studioName.trim().slice(0, 60),
        founderName: founderName.trim().slice(0, 80),
        tagline: tagline.trim().slice(0, 160),
        bio: bio.trim().slice(0, 1000),
        contactEmail: contactEmail.trim().slice(0, 120),
        location: location.trim().slice(0, 80),
        githubUrl: githubUrl.trim().slice(0, 240),
        websiteUrl: websiteUrl.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      onSaved('Developer profile updated');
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
      aria-label="Edit developer profile"
    >
      <div className="bg-[#0A1220] border border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80">
          <h2 className="font-display text-lg font-semibold text-white">Edit developer profile</h2>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Studio name</label>
              <input
                required
                type="text"
                maxLength={60}
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Developer name</label>
              <input
                required
                type="text"
                maxLength={80}
                value={founderName}
                onChange={(e) => setFounderName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Tagline</label>
            <input
              required
              type="text"
              maxLength={160}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Biography</label>
            <textarea
              required
              rows={3}
              maxLength={1000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Contact email</label>
              <input
                required
                type="email"
                maxLength={120}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Location</label>
              <input
                type="text"
                maxLength={80}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">GitHub (optional)</label>
              <input
                type="url"
                maxLength={240}
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Website (optional)</label>
              <input
                type="url"
                maxLength={240}
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm bg-[#060B14] border border-slate-800 rounded-lg text-white placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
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
              Save profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
