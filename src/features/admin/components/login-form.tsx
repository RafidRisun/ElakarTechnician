/**
 * Reusable administrator credential form used on login and inline recovery.
 * Credentials stay local; callers decide what to show or where to navigate after authentication.
 */
import { useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";
import { AppText } from "@/components/app-ui";
import { useAdmin } from "@/features/admin/admin-session";
import { useI18n } from "@/context/i18n-context";
import { AdminApiError } from "@/features/admin/admin-api";
import type { AdminUser } from "@/features/admin/admin-model";
import { AdminButton, AdminError, AdminField, AdminNotice } from "./ui";

export function AdminLoginForm({
  onSuccess,
}: {
  onSuccess: (user: AdminUser) => void;
}) {
  const { t } = useI18n();
  const { login } = useAdmin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  // Authenticate only once per press/keyboard burst and clear the password on
  // success. Recovery callbacks do not automatically resubmit an interrupted content write.
  const submit = async () => {
    if (lock.current || !username.trim() || !password) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const user = await login(username, password);
      setPassword("");
      onSuccess(user);
    } catch (e) {
      setError(e);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <View testID="admin-login" style={tw`gap-5`}>
      <AdminField
        label={t("adminUsername")}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        editable={!busy}
        maxLength={100}
        testID="admin-username"
      />
      <AdminField
        label={t("adminPassword")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        editable={!busy}
        maxLength={128}
        testID="admin-password"
        onSubmitEditing={() => void submit()}
      />
      {error instanceof AdminApiError && error.status === 401 ? (
        <AdminNotice tone="error">
          <AppText style={tw`text-sm text-red-900`}>
            {t("adminInvalidLogin")}
          </AppText>
        </AdminNotice>
      ) : error ? (
        <AdminError error={error} />
      ) : null}
      <AdminButton
        label={busy ? t("adminBusy") : t("adminSignIn")}
        disabled={busy || !username.trim() || !password}
        onPress={() => void submit()}
        testID="admin-login-submit"
      />
    </View>
  );
}
