/**
 * Owns the five-step registration draft and the final register-then-photo workflow.
 * Passwords, selected images and unfinished fields stay in React memory, outside Query.
 */
import {
  createContext,
  PropsWithChildren,
  useContext,
  useRef,
  useState,
} from "react";
import type { ServiceCategory } from "@/domain/services";
import { ApiError, errorCode } from "@/lib/http/api-error";
import { usePathname } from "expo-router";
import { sendSignupCode } from "./auth-api";
import {
  authWriteUncertain,
  mobileNumber,
  smsProof,
  VerificationMode,
} from "./phone-verification";
import {
  SmsChallengeState,
  useSmsChallenge,
  useVerificationMode,
} from "./use-phone-verification";
import { Point } from "@/domain/location";
import {
  ProfilePhoto,
  uploadProfilePhoto,
} from "@/features/profile/profile-photo";
import { useProviderSession } from "@/features/auth/provider-session";
import { tokenVersion } from "@/lib/http/session-token";

import {
  emptyPrivateDetails,
  normalizePrivateDetails,
  privateDetailsError,
  PrivateDetailsDraft,
} from "@/lib/private-details";

type SignupDraft = PrivateDetailsDraft & {
  name: string;
  phone: string;
  password: string;
  confirmPassword: string;
  service: ServiceCategory | null;
  area: string;
  location: Point | null;
  photo: ProfilePhoto | null;
};
const emptyDraft: SignupDraft = {
  ...emptyPrivateDetails,
  name: "",
  phone: "",
  password: "",
  confirmPassword: "",
  service: null,
  area: "",
  location: null,
  photo: null,
};
type SignupState = {
  draft: SignupDraft;
  update: (fields: Partial<SignupDraft>) => void;
  reset: () => void;
  accountCreated: boolean;
  saving: boolean;
  completed: boolean;
  signinNotice: SigninNotice | null;
  setSigninNotice: (notice: SigninNotice | null) => void;
  error: string | null;
  clearError: () => void;
  mode: VerificationMode | undefined;
  modeError: string | null;
  reloadMode: () => void;
  sms: SmsChallengeState;
  sendCode: () => Promise<void>;
  registrationUncertain: boolean;
  checkRegistration: () => Promise<void>;
  finish: (skipPhoto: boolean) => Promise<void>;
};
const SignupContext = createContext<SignupState | null>(null);
export type SigninNotice = "passwordResetComplete" | "passwordResetUncertain";

export function passwordError(password: string, confirmation: string) {
  if (!password.trim() || password.length < 10 || password.length > 128)
    return "invalid_password";
  if (password !== confirmation) return "password_mismatch";
  return null;
}

// Shared prerequisite validation is reused by the first form, deep-link guards
// and final submission so bypassing a screen does not bypass its requirements.
export function credentialsError(draft: SignupDraft): string | null {
  if (draft.name.trim().length < 2 || draft.name.trim().length > 100)
    return "invalid_name";
  if (!mobileNumber(draft.phone)) return "invalid_phone";
  return passwordError(draft.password, draft.confirmPassword);
}

// Scoped to the auth stack: back keeps the draft, leaving/reloading discards it.
export function SignupProvider({ children }: PropsWithChildren) {
  const { register, signIn, setProfile } = useProviderSession();
  const [draft, setDraft] = useState<SignupDraft>(emptyDraft);
  const [accountCreated, setAccountCreated] = useState(false);
  const [registrationUncertain, setRegistrationUncertain] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [signinNotice, setSigninNotice] = useState<SigninNotice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const sms = useSmsChallenge();
  const pathname = usePathname();
  const config = useVerificationMode(
    pathname === "/auth/photo" && !accountCreated,
  );
  const mode = config.error ? undefined : config.data;
  const action = async (work: () => Promise<void>) => {
    if (submitting.current || completed) return;
    submitting.current = true;
    setSaving(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      const reason = errorCode(e);
      sms.handleProofError(reason);
      setError(reason);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  const acceptAccount = () => {
    setAccountCreated(true);
    setRegistrationUncertain(false);
    sms.clear();
    setDraft((current) => ({ ...current, password: "", confirmPassword: "" }));
  };
  const checkRegistration = () =>
    action(async () => {
      if (!registrationUncertain) return;
      try {
        await signIn(mobileNumber(draft.phone)!, draft.password);
      } catch (e) {
        if (errorCode(e) === "invalid_credentials") {
          setRegistrationUncertain(false);
          throw new ApiError("otp_registration_unconfirmed");
        }
        throw e;
      }
      acceptAccount();
    });
  const finish = (skipPhoto: boolean) =>
    action(async () => {
      if (registrationUncertain) return;
      const submission = draft;
      if (!accountCreated) {
        const invalid =
          credentialsError(submission) ?? privateDetailsError(submission);
        if (invalid) throw new ApiError(invalid);
        if (!submission.service) throw new ApiError("invalid_service");
        if (!submission.location) throw new ApiError("invalid_location");
        if (!mode) throw new ApiError("otp_unavailable");
        const proof =
          mode === "sms" ? smsProof(sms.challenge, sms.code) : undefined;
        try {
          await register({
            ...normalizePrivateDetails(submission),
            ...proof,
            name: submission.name.trim(),
            phone: mobileNumber(submission.phone)!,
            password: submission.password,
            service: submission.service,
            area: submission.area.trim(),
            latitude: submission.location.latitude,
            longitude: submission.location.longitude,
          });
        } catch (e) {
          if (authWriteUncertain(e)) {
            setRegistrationUncertain(true);
          }
          throw e;
        }
        // Remember the successful account write before the separate photo upload.
        // A later upload retry must reuse this session rather than register the phone again.
        acceptAccount();
      }
      if (!skipPhoto && submission.photo) {
        // Registration has established a new token version. Bind this upload to it
        // so an account switch during the request cannot adopt another session's result.
        const session = tokenVersion();
        const updated = await uploadProfilePhoto(submission.photo);
        if (session !== tokenVersion())
          throw new ApiError("session_expired", 401);
        await setProfile(updated);
      }
      // Only full completion or explicit photo skip clears the remaining working
      // draft; a failed upload leaves the selected image available for retry.
      setDraft(emptyDraft);
      setCompleted(true);
    });
  return (
    <SignupContext.Provider
      value={{
        draft,
        accountCreated,
        saving,
        completed,
        signinNotice,
        setSigninNotice,
        error,
        mode,
        modeError: config.error ? errorCode(config.error) : null,
        reloadMode: () => void config.refetch(),
        sms,
        registrationUncertain,
        checkRegistration,
        sendCode: () =>
          action(async () => {
            const phone = mobileNumber(draft.phone);
            if (!phone) throw new ApiError("invalid_phone");
            if (mode !== "sms") throw new ApiError("otp_unavailable");
            await sms.send(() => sendSignupCode(phone));
          }),
        finish,
        clearError: () => setError(null),
        update: (fields) => {
          if (!submitting.current) {
            if (
              fields.phone !== undefined &&
              mobileNumber(fields.phone) !== mobileNumber(draft.phone)
            ) {
              sms.clear();
              setRegistrationUncertain(false);
            }
            setDraft((current) => ({ ...current, ...fields }));
          }
        },
        reset: () => {
          if (submitting.current) return;
          setDraft(emptyDraft);
          setAccountCreated(false);
          setRegistrationUncertain(false);
          sms.clear();
          setCompleted(false);
          setSigninNotice(null);
          setError(null);
        },
      }}
    >
      {children}
    </SignupContext.Provider>
  );
}
export function useSignup() {
  const value = useContext(SignupContext);
  if (!value) throw new Error("useSignup must be used inside SignupProvider");
  return value;
}
