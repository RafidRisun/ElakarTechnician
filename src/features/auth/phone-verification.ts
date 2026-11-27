import { ApiError, errorCode } from "@/lib/http/api-error";

export type VerificationMode = "sms" | "demo";
export type SmsChallenge = {
  challengeId: string;
  expiresAt: string;
  resendAt: string;
  delivery: "accepted" | "unknown";
};
export type SmsProof = { challengeId: string; code: string };

// An interrupted request or a generic server/gateway failure may follow a
// committed write. An explicit OTP refusal has a known outcome.
export function authWriteUncertain(error: unknown) {
  const reason = errorCode(error);
  return (
    reason === "network_error" ||
    (reason === "service_unavailable" &&
      error instanceof ApiError &&
      error.status >= 500)
  );
}

export function asciiDigits(value: string) {
  return value.replace(/[০-৯]/g, (digit) =>
    String(digit.charCodeAt(0) - 0x09e6),
  );
}

export function mobileNumber(value: string) {
  const digits = asciiDigits(value).replace(/[\s-]/g, "");
  return /^(?:\+?88)?(01[3-9]\d{8})$/.exec(digits)?.[1] ?? null;
}

export function verificationMode(value: unknown): VerificationMode {
  if (value === "sms" || value === "demo") return value;
  throw new ApiError("otp_unavailable", 503);
}

export function smsProof(
  challenge: SmsChallenge | null,
  input: string,
): SmsProof {
  if (!challenge) throw new ApiError("otp_required");
  if (Date.parse(challenge.expiresAt) <= Date.now())
    throw new ApiError("otp_expired");
  const code = asciiDigits(input.trim());
  if (!/^\d{6}$/.test(code)) throw new ApiError("otp_code_length");
  return { challengeId: challenge.challengeId, code };
}
