import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ApiError, errorCode } from "@/lib/http/api-error";
import {
  asciiDigits,
  authWriteUncertain,
  SmsChallenge,
  verificationMode,
} from "./phone-verification";

export function useVerificationMode(enabled: boolean) {
  return useQuery({
    queryKey: ["public", "phone-verification-mode"],
    enabled,
    queryFn: async ({ signal }) => {
      const config = await api<{ verificationMode?: unknown }>("/config", {
        signal,
      });
      return verificationMode(config.verificationMode);
    },
  });
}

// A challenge and its typed code live only in the current form.
// The timer updates the controls. Only an explicit button press can send an SMS.
export function useSmsChallenge() {
  const [challenge, setChallenge] = useState<SmsChallenge | null>(null);
  const [code, setCode] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const expiresAt = challenge ? Date.parse(challenge.expiresAt) : 0;
  const end = Math.max(resendAt, expiresAt);
  useEffect(() => {
    if (Date.now() >= end) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= end) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [end]);

  const clear = () => {
    setChallenge(null);
    setCode("");
    setResendAt(0);
  };
  const send = async (request: () => Promise<SmsChallenge>) => {
    if (Date.now() < resendAt) throw new ApiError("otp_cooldown");
    try {
      const result = await request();
      setChallenge(result);
      setCode("");
      setResendAt(Date.parse(result.resendAt));
    } catch (error) {
      const reason = errorCode(error);
      const uncertain = authWriteUncertain(error);
      // A lost send response may have superseded the previous code. Without
      // the new challenge ID we cannot submit it, or safely replay the send.
      if (
        uncertain ||
        reason === "otp_cooldown" ||
        reason === "otp_delivery_rejected"
      ) {
        setResendAt(Date.now() + 60_000);
        if (reason !== "otp_cooldown") {
          setChallenge(null);
          setCode("");
        }
        if (uncertain) throw new ApiError("otp_send_uncertain");
      }
      throw error;
    } finally {
      setNow(Date.now());
    }
  };
  const handleProofError = (reason: string) => {
    if (
      reason === "otp_expired" ||
      reason === "otp_attempts_exhausted" ||
      reason === "otp_required"
    ) {
      setChallenge(null);
      setCode("");
    }
  };
  const expired = !!challenge && expiresAt <= now;
  return {
    challenge,
    code,
    setCode,
    clear,
    send,
    handleProofError,
    expired,
    resendSeconds: Math.max(0, Math.ceil((resendAt - now) / 1000)),
    ready: !!challenge && !expired && /^\d{6}$/.test(asciiDigits(code)),
  };
}

export type SmsChallengeState = ReturnType<typeof useSmsChallenge>;
