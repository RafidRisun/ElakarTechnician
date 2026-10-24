import { createContext, PropsWithChildren, useContext, useRef, useState } from 'react';
import { ServiceCategory } from '@/data/app-data';
import { ApiError, Point } from '@/lib/api';
import { ProfilePhoto, uploadProfilePhoto } from '@/lib/profile-photo';
import { useApp } from './app-context';

import { emptyPrivateDetails, normalizePrivateDetails, privateDetailsError, PrivateDetailsDraft } from '@/lib/private-details';

type SignupDraft = PrivateDetailsDraft & {
  name: string; phone: string; password: string; confirmPassword: string;
  service: ServiceCategory | null; area: string; location: Point | null;
  photo: ProfilePhoto | null;
};
const emptyDraft: SignupDraft = {
  ...emptyPrivateDetails,
  name: '', phone: '', password: '', confirmPassword: '', service: null,
  area: '', location: null, photo: null,
};
type SignupState = {
  draft: SignupDraft;
  update: (fields: Partial<SignupDraft>) => void;
  reset: () => void;
  accountCreated: boolean;
  saving: boolean;
  completed: boolean;
  error: string | null;
  clearError: () => void;
  finish: (skipPhoto: boolean) => Promise<void>;
};
const SignupContext = createContext<SignupState | null>(null);

export function credentialsError(draft: SignupDraft): string | null {
  if (draft.name.trim().length < 2 || draft.name.trim().length > 100) return 'invalid_name';
  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(draft.phone.trim().replace(/[ -]/g, ''))) return 'invalid_phone';
  if (!draft.password.trim() || draft.password.length < 10 || draft.password.length > 128) return 'invalid_password';
  if (draft.password !== draft.confirmPassword) return 'password_mismatch';
  return null;
}

// Scoped to the auth stack: back keeps the draft, leaving/reloading discards it.
export function SignupProvider({ children }: PropsWithChildren) {
  const { register, setProfile } = useApp();
  const [draft, setDraft] = useState<SignupDraft>(emptyDraft);
  const [accountCreated, setAccountCreated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const finish = async (skipPhoto: boolean) => {
    if (submitting.current || completed) return;
    // Own the request here, not in a screen that browser Back can unmount.
    // React state updates replace draft objects, so this is an immutable snapshot.
    const submission = draft;
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      if (!accountCreated) {
        const invalid = credentialsError(submission) ?? privateDetailsError(submission);
        if (invalid) throw new ApiError(invalid);
        if (!submission.service) throw new ApiError('invalid_service');
        if (!submission.location) throw new ApiError('invalid_location');
        await register({
          ...normalizePrivateDetails(submission),
          name: submission.name.trim(), phone: submission.phone.trim(), password: submission.password,
          service: submission.service, area: submission.area.trim(),
          latitude: submission.location.latitude, longitude: submission.location.longitude,
        });
        setAccountCreated(true);
        setDraft(current => ({ ...current, password: '', confirmPassword: '' }));
      }
      if (!skipPhoto && submission.photo) setProfile(await uploadProfilePhoto(submission.photo));
      setDraft(emptyDraft);
      setCompleted(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.code : 'network_error');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return <SignupContext.Provider value={{
    draft, accountCreated, saving, completed, error, finish,
    clearError: () => setError(null),
    update: fields => { if (!submitting.current) setDraft(current => ({ ...current, ...fields })); },
    reset: () => {
      if (submitting.current) return;
      setDraft(emptyDraft); setAccountCreated(false); setCompleted(false); setError(null);
    },
  }}>{children}</SignupContext.Provider>;
}
export function useSignup() {
  const value = useContext(SignupContext);
  if (!value) throw new Error('useSignup must be used inside SignupProvider');
  return value;
}
