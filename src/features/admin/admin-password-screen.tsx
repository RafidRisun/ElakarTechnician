/**
 * Administrator password form, including mandatory initial rotation and inline
 * reauthentication after expiry. Password fields remain component state until successful reset.
 */
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";
import { AppText } from "@/components/app-ui";
import {
  AdminButton,
  AdminError,
  AdminField,
  AdminNotice,
  AdminPage,
  AdminPanel,
} from "@/features/admin/components/ui";
import { useAdmin } from "@/features/admin/admin-session";
import { useI18n } from "@/context/i18n-context";
import { AdminApiError } from "@/features/admin/admin-api";
import { AdminLoginForm } from "@/features/admin/components/login-form";

export default function AdminPassword() {
  const { t } = useI18n();
  const { user, changePassword } = useAdmin();
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  // Validate matching length-bounded new passwords before the write. Failed
  // credentials/expiry retain entered fields; successful rotation clears them and re-enters Studio.
  const submit = async () => {
    if (lock.current) return;
    if (next.length < 10 || next.length > 128 || next !== confirm) {
      setInvalid(true);
      return;
    }
    lock.current = true;
    setBusy(true);
    setInvalid(false);
    setError(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      router.replace("/admin");
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <AdminPage>
      <View style={{ maxWidth: 640, width: "100%", alignSelf: "center" }}>
        <AdminPanel
          title={t("adminPasswordTitle")}
          detail={t("adminPasswordDetail")}
        >
          {user?.mustChangePassword ? (
            <AdminNotice>
              <AppText style={tw`text-sm leading-6`}>
                {t("adminPasswordRequired")}
              </AppText>
            </AdminNotice>
          ) : null}
          <AdminField
            label={t("adminCurrentPassword")}
            secureTextEntry
            autoComplete="current-password"
            value={current}
            onChangeText={setCurrent}
            editable={!busy}
            maxLength={128}
            testID="admin-current-password"
          />
          <AdminField
            label={t("adminNewPassword")}
            secureTextEntry
            autoComplete="new-password"
            value={next}
            onChangeText={setNext}
            editable={!busy}
            maxLength={128}
            testID="admin-new-password"
          />
          <AdminField
            label={t("adminConfirmPassword")}
            secureTextEntry
            autoComplete="new-password"
            value={confirm}
            onChangeText={setConfirm}
            editable={!busy}
            maxLength={128}
            onSubmitEditing={() => void submit()}
            testID="admin-confirm-password"
          />
          {invalid ? (
            <AdminNotice tone="error">
              <AppText style={tw`text-sm text-red-900`}>
                {t("adminPasswordMismatch")}
              </AppText>
            </AdminNotice>
          ) : null}
          {error instanceof AdminApiError &&
          (error.code.includes("password") ||
            error.code.includes("credentials")) ? (
            <AdminNotice tone="error">
              <AppText style={tw`text-sm text-red-900`}>
                {t("adminPasswordError")}
              </AppText>
            </AdminNotice>
          ) : error ? (
            <AdminError error={error} />
          ) : null}
          {error instanceof AdminApiError &&
          error.status === 401 &&
          error.code === "admin_session_expired" ? (
            <AdminPanel title={t("adminLogin")}>
              <AdminLoginForm onSuccess={() => setError(null)} />
            </AdminPanel>
          ) : null}
          <AdminButton
            label={busy ? t("adminBusy") : t("adminChangePassword")}
            onPress={() => void submit()}
            disabled={busy || !current || !next || !confirm}
            testID="admin-change-password"
          />
        </AdminPanel>
      </View>
    </AdminPage>
  );
}
