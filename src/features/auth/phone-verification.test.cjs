/* global __dirname */
const assert = require("node:assert/strict");
const path = require("node:path");
const root = path.resolve(__dirname, "../../..");
const createLoader = require("../../../scripts/test-support/load-typescript.cjs");

// Render the in-memory challenge hook with a controlled clock. Effects never
// initiate a write; this harness does not need a native device or an SMS sender.
const slots = [];
let cursor = 0;
let clock = Date.parse("2026-11-24T00:00:00Z");
const load = createLoader(root, {
  react: {
    useState(initial) {
      const index = cursor++;
      if (index === slots.length)
        slots.push(typeof initial === "function" ? initial() : initial);
      return [
        slots[index],
        (next) => {
          slots[index] = next;
        },
      ];
    },
    useEffect: () => {},
  },
  "@/lib/api": {},
});
const { ApiError } = load("src/lib/http/api-error.ts");
const { authWriteUncertain, mobileNumber, smsProof, verificationMode } = load(
  "src/features/auth/phone-verification.ts",
);
const { useSmsChallenge: invokeWithTestState } = load(
  "src/features/auth/use-phone-verification.ts",
);
const render = () => {
  cursor = 0;
  return invokeWithTestState();
};
const hasCode = (expected) => (e) =>
  e instanceof ApiError && e.code === expected;

async function main() {
  for (const number of ["01712345678", "৮৮০১৭১২৩৪৫৬৭৮", "+৮৮ ০১৭১২-৩৪৫৬৭৮"]) {
    assert.equal(mobileNumber(number), "01712345678");
  }
  assert.equal(mobileNumber("+88 01122-345678"), null);
  assert.equal(verificationMode("sms"), "sms");
  assert.equal(verificationMode("demo"), "demo");
  for (const mode of [undefined, null, "manual", true]) {
    assert.throws(() => verificationMode(mode), hasCode("otp_unavailable"));
  }
  const result = {
    challengeId: "challenge",
    delivery: "unknown",
    resendAt: new Date(clock + 60_000).toISOString(),
    expiresAt: new Date(clock + 300_000).toISOString(),
  };
  assert.throws(() => smsProof(null, "123456"), hasCode("otp_required"));
  assert.throws(() => smsProof(result, "12xy56"), hasCode("otp_code_length"));
  let requests = 0;
  const acceptedByGateway = async () => {
    requests++;
    return result;
  };
  await render().send(acceptedByGateway);
  render().setCode("০১২৩৪৫");
  assert.equal(
    render().ready,
    true,
    "unknown delivery still allows entering a received code",
  );
  assert.deepEqual(smsProof(render().challenge, render().code), {
    challengeId: "challenge",
    code: "012345",
  });
  await assert.rejects(
    () => render().send(acceptedByGateway),
    hasCode("otp_cooldown"),
  );
  assert.equal(
    requests,
    1,
    "no automatic retries or second request in the cooldown",
  );

  clock += 60_001;
  const failedSend = (reason, status) =>
    render().send(async () => {
      throw new ApiError(reason, status);
    });
  for (const reason of ["otp_send_limit", "otp_cooldown"]) {
    await assert.rejects(() => failedSend(reason), hasCode(reason));
    assert.equal(
      render().ready,
      true,
      "a pre-dispatch refusal preserves the usable code",
    );
    clock += 60_001;
  }
  await assert.rejects(
    () => failedSend("otp_delivery_rejected"),
    hasCode("otp_delivery_rejected"),
  );
  assert.equal(
    render().challenge,
    null,
    "a rejected dispatch supersedes the previous challenge",
  );
  assert.equal(render().resendSeconds, 60);
  clock += 60_001;
  await assert.rejects(
    () => failedSend("network_error"),
    hasCode("otp_send_uncertain"),
  );
  assert.equal(render().resendSeconds, 60);
  clock += 60_001;
  await render().send(acceptedByGateway);
  clock += 60_001;
  await assert.rejects(
    () => failedSend("service_unavailable", 502),
    hasCode("otp_send_uncertain"),
  );
  assert.equal(render().challenge, null, "a proxy error can follow dispatch");
  assert.equal(render().resendSeconds, 60);
  assert.equal(authWriteUncertain(new ApiError("otp_unavailable", 503)), false);
  assert.equal(authWriteUncertain(new ApiError("otp_invalid", 400)), false);
  clock += 60_001;
  assert.throws(() => smsProof(result, "123456"), hasCode("otp_expired"));
  render().clear();
  assert.equal(render().ready, false);
  assert.equal(render().code, "");
  console.log(
    "PASS phone normalization, explicit verification modes, bilingual OTP input and SMS challenge lifecycle",
  );
}
const realNow = Date.now;
Date.now = () => clock;
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    Date.now = realNow;
  });
