import { errorCode } from "@/components/feedback";
import { api, ApiError, Point, ProviderProfile } from "@/lib/api";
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
} from "@/lib/profile-photo";
import { usePathname, useRouter } from "expo-router";
import {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useApp } from "./app-context";

type Draft = PrivateDetailsDraft & {
  name: string;
  area: string;
  location: Point | null;
};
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
  logout: () => Promise<void>;
};
const ProfileFlow = createContext<Flow | null>(null);

// The stack owns requests and drafts: browser Back may unmount an editor during a write.
export function ProfileFlowProvider({
  profile,
  children,
}: PropsWithChildren<{ profile: ProviderProfile }>) {
  const { setProfile, signOut } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const currentPath = useRef(pathname);
  useEffect(() => {
    currentPath.current = pathname;
  }, [pathname]);
  const [draft, setDraft] = useState(() => draftFor(profile));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Flow["feedback"]>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<ProfilePhoto | null>(null);
  const [partialSave, setPartialSave] = useState(false);
  const preserveDraft = useRef(false);
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const action = async (work: () => Promise<void>) => {
    if (lock.current || !active.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setFeedback(null);
    setPartialSave(false);
    try {
      await work();
    } catch (e) {
      if (active.current) setError(errorCode(e));
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  };
  return (
    <ProfileFlow.Provider
      value={{
        profile,
        draft,
        busy,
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
          action(async () => {
            preserveDraft.current = true;
            const submission = draft;
            const photoToSave = selectedPhoto;
            const invalid = privateDetailsError(submission);
            if (invalid) throw new ApiError(invalid);
            if (!submission.location) throw new ApiError("invalid_location");
            let updated = await api<ProviderProfile>("/me", {
              method: "PUT",
              body: {
                ...normalizePrivateDetails(submission),
                name: submission.name.trim(),
                area: submission.area.trim(),
                latitude: submission.location.latitude,
                longitude: submission.location.longitude,
              },
            });
            if (!active.current) return;
            setProfile(updated);
            if (photoToSave) {
              try {
                updated = await uploadProfilePhoto(photoToSave);
              } catch (e) {
                if (active.current) setPartialSave(true);
                throw e;
              }
              if (!active.current) return;
            }
            setSelectedPhoto(null);
            preserveDraft.current = false;
            setProfile(updated);
            setDraft(draftFor(updated));
            setFeedback("profileSaved");
            // Back may already have removed details/edit while this request was pending.
            if (currentPath.current === "/profile")
              router.push("/profile/details");
            else router.dismissTo("/profile/details");
          }),
        photo: () =>
          action(async () => {
            const selected = await pickProfilePhoto();
            if (!selected || !active.current) return;
            preserveDraft.current = true;
            setSelectedPhoto(selected);
          }),
        verify: () =>
          action(async () => {
            const updated = await api<ProviderProfile>("/me/verify-demo", {
              method: "POST",
              body: { confirmSimulation: true },
            });
            if (active.current) setProfile(updated);
          }),
        logout: () =>
          action(async () => {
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
