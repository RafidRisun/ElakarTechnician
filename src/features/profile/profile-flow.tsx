/**
 * Owns unsaved profile fields, tentative photo selection and serialized account
 * actions across the profile stack. Saved account data remains in the session Query.
 */
import { errorCode, ApiError } from "@/lib/http/api-error";

import {
  confirmProfileCode,
  saveProfileDetails,
  sendProfileCode,
  verifyProviderDemo,
} from "./profile-api";
import { smsProof, VerificationMode } from "@/features/auth/phone-verification";
import {
  SmsChallengeState,
  useSmsChallenge,
  useVerificationMode,
} from "@/features/auth/use-phone-verification";
import { getCurrentProvider } from "@/features/auth/auth-api";
import { Point } from "@/domain/location";
import { ProviderProfile } from "@/features/profile/profile-model";
import {
  normalizePrivateDetails,
  privateDetailsDraft,
  PrivateDetailsDraft,
  privateDetailsError,
} from "@/lib/private-details";
import {
  pickProfilePhoto,
  ProfilePhoto,
  uploadProfilePhoto,
} from "@/features/profile/profile-photo";
import { usePathname, useRouter } from "expo-router";
import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useProviderSession } from "@/features/auth/provider-session";

type Draft = PrivateDetailsDraft & {
  name: string;
  area: string;
  location: Point | null;
};
// Translate nullable saved details into editable form values and copy the pin.
// This is the explicit baseline used on entry, cancel and confirmed save.
const draftFor = (profile: ProviderProfile): Draft => ({
  ...privateDetailsDraft(profile),
  name: profile.name,
  area: profile.area,
  location: { latitude: profile.latitude, longitude: profile.longitude },
});
type Flow = {
  profile: ProviderProfile;
  draft: Draft;
  busy: boolean;
  saving: boolean;
  error: string | null;
  feedback: "profileSaved" | null;
  selectedPhoto: ProfilePhoto | null;
  partialSave: boolean;
  update: (fields: Partial<Draft>) => void;
  edit: () => void;
  cancel: () => void;
  changeLocation: () => void;
  save: () => Promise<void>;
  photo: () => Promise<void>;
  verify: () => Promise<void>;
  verificationMode: VerificationMode | undefined;
  modeError: string | null;
  reloadMode: () => void;
  sms: SmsChallengeState;
  sendCode: () => Promise<void>;
  logout: () => Promise<void>;
};
const ProfileFlow = createContext<Flow | null>(null);

// The stack owns requests and drafts: browser Back may unmount an editor during a write.
export function ProfileFlowProvider({
  profile,
  children,
}: PropsWithChildren<{ profile: ProviderProfile }>) {
  const { setProfile, signOut, isCurrentSession } = useProviderSession();
  const router = useRouter();
  const pathname = usePathname();
  const currentPath = useRef(pathname);
  useEffect(() => {
    currentPath.current = pathname;
  }, [pathname]);
  const [draft, setDraft] = useState(() => draftFor(profile));
  const [pending, setPending] = useState<"save" | "other" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Flow["feedback"]>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<ProfilePhoto | null>(null);
  const [partialSave, setPartialSave] = useState(false);
  const sms = useSmsChallenge();
  const profileMode =
    profile.verificationMode === "sms" || profile.verificationMode === "demo"
      ? profile.verificationMode
      : undefined;
  const config = useVerificationMode(!profileMode);
  const mode = profileMode ?? (config.error ? undefined : config.data);
  // This flag protects unfinished edits when saved profile data refreshes or the
  // user returns to Edit after an error, picker cancellation or another profile action.
  const preserveDraft = useRef(false);
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  // All account actions share one synchronous lock. The mounted flag prevents
  // late requests from updating a flow that has already left the profile stack.
  const action = async (kind: "save" | "other", work: () => Promise<void>) => {
    if (lock.current || !active.current) return;
    lock.current = true;
    setPending(kind);
    setError(null);
    setFeedback(null);
    setPartialSave(false);
    try {
      await work();
    } catch (e) {
      if (active.current) setError(errorCode(e));
    } finally {
      lock.current = false;
      if (active.current) setPending(null);
    }
  };
  // Another handset may have confirmed this account, or a prior confirm
  // response may have been lost. Read the owned profile to reconcile it.
  const verificationAction = (work: () => Promise<void>) =>
    action("other", async () => {
      try {
        await work();
      } catch (e) {
        const reason = errorCode(e);
        sms.handleProofError(reason);
        if (reason !== "phone_already_verified" && reason !== "network_error")
          throw e;
        const updated = await getCurrentProvider();
        if (!updated.phoneVerified) throw e;
        if (active.current && isCurrentSession()) {
          await setProfile(updated);
          sms.clear();
        }
      }
    });
  return (
    <ProfileFlow.Provider
      value={{
        profile,
        draft,
        busy: pending !== null,
        saving: pending === "save",
        error,
        feedback,
        selectedPhoto,
        partialSave,
        update: (fields) => {
          if (!lock.current) {
            preserveDraft.current = true;
            setDraft((current) => ({ ...current, ...fields }));
          }
        },
        edit: () => {
          if (lock.current) return;
          // Draft ownership outlives transient errors, picker cancellation and verification.
          if (!preserveDraft.current) {
            setDraft(draftFor(profile));
            setSelectedPhoto(null);
          }
          setFeedback(null);
          router.push("/profile/edit");
        },
        changeLocation: () => {
          if (!lock.current) router.push("/profile/location");
        },
        cancel: () => {
          if (lock.current) return;
          preserveDraft.current = false;
          setDraft(draftFor(profile));
          setSelectedPhoto(null);
          setPartialSave(false);
          setError(null);
          setFeedback(null);
          router.dismissTo("/profile/details");
        },
        save: () =>
          action("save", async () => {
            preserveDraft.current = true;
            const submission = draft;
            const photoToSave = selectedPhoto;
            const invalid = privateDetailsError(submission);
            if (invalid) throw new ApiError(invalid);
            if (!submission.location) throw new ApiError("invalid_location");
            // Details and photo are separate server writes. Commit confirmed text/pin
            // data first so a photo failure can truthfully report that only part of Save succeeded.
            let updated = await saveProfileDetails({
              ...normalizePrivateDetails(submission),
              name: submission.name.trim(),
              area: submission.area.trim(),
              latitude: submission.location.latitude,
              longitude: submission.location.longitude,
            });
            if (!active.current || !isCurrentSession()) return;
            await setProfile(updated);
            if (!active.current || !isCurrentSession()) return;
            // Keep the chosen photo and working fields on upload failure. The previous
            // details response is already cached, so retry does not pretend those edits were rolled back.
            if (photoToSave) {
              try {
                updated = await uploadProfilePhoto(photoToSave);
              } catch (e) {
                if (active.current) setPartialSave(true);
                throw e;
              }
              if (!active.current || !isCurrentSession()) return;
            }
            setSelectedPhoto(null);
            preserveDraft.current = false;
            await setProfile(updated);
            if (!active.current || !isCurrentSession()) return;
            setDraft(draftFor(updated));
            setFeedback("profileSaved");
            // Back may already have removed details/edit while this request was pending.
            if (currentPath.current === "/profile")
              router.push("/profile/details");
            else router.dismissTo("/profile/details");
          }),
        photo: () =>
          action("other", async () => {
            const selected = await pickProfilePhoto();
            if (!selected || !active.current) return;
            preserveDraft.current = true;
            setSelectedPhoto(selected);
          }),
        verificationMode: mode,
        modeError: config.error ? errorCode(config.error) : null,
        reloadMode: () => void config.refetch(),
        sms,
        sendCode: () =>
          verificationAction(async () => {
            if (mode !== "sms") throw new ApiError("otp_unavailable");
            await sms.send(sendProfileCode);
          }),
        verify: () =>
          verificationAction(async () => {
            if (!mode) throw new ApiError("otp_unavailable");
            const updated =
              mode === "demo"
                ? await verifyProviderDemo()
                : await confirmProfileCode(smsProof(sms.challenge, sms.code));
            if (active.current && isCurrentSession()) {
              await setProfile(updated);
              sms.clear();
            }
          }),
        logout: () =>
          action("other", async () => {
            await signOut();
            router.replace("/choose");
          }),
      }}
    >
      {children}
    </ProfileFlow.Provider>
  );
}
export function useProfileFlow() {
  const value = useContext(ProfileFlow);
  if (!value) throw new Error("Profile screens require ProfileFlowProvider");
  return value;
}
