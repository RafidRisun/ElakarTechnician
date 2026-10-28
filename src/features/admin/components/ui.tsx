/**
 * Course Studio visual primitives built on shared app text/input components.
 * They provide bilingual field pairs, localized errors and controlled confirmation dialogs.
 */
import { ElementRef, PropsWithChildren, ReactNode, Ref } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  TextInputProps,
  View,
} from "react-native";
import tw from "twrnc";
import {
  AppText,
  AppTextInput,
  colors,
  HeadingText,
} from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import { AdminApiError } from "@/features/admin/admin-api";

export function AdminButton({
  label,
  onPress,
  disabled,
  secondary,
  danger,
  small,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  danger?: boolean;
  small?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        tw` border items-center justify-center`,
        small ? tw`px-3 py-2` : tw`px-5 py-3`,
        {
          minHeight: small ? 36 : 44,
          backgroundColor: secondary
            ? "#ffffff"
            : danger
              ? "#B91C1C"
              : colors.urmi,
          borderColor: secondary ? "#D9E1E8" : danger ? "#B91C1C" : colors.urmi,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <AppText
        style={[
          tw`text-sm font-semibold`,
          { color: secondary ? (danger ? "#B91C1C" : colors.urmi) : "#ffffff" },
        ]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
export function AdminField({
  label,
  ...props
}: TextInputProps & { label: string }) {
  return (
    <View style={tw`gap-2 flex-1`}>
      <AppText style={tw`text-sm font-medium text-slate-700`}>{label}</AppText>
      <AppTextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor="#94A3B8"
        style={[
          tw`border border-slate-300  bg-white px-3 py-3 text-base text-slate-900`,
          {
            minHeight: props.multiline ? 112 : 46,
            textAlignVertical: props.multiline ? "top" : "center",
          },
          props.style,
        ]}
      />
    </View>
  );
}
// Each edit sends both language values so a controlled parent can replace the
// paired fields atomically without dropping whichever translation was not edited.
export function AdminPair({
  label,
  value,
  valueBn,
  onChange,
  multiline,
  disabled,
}: {
  label: string;
  value: string;
  valueBn: string;
  onChange: (value: string, valueBn: string) => void;
  multiline?: boolean;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <View style={[tw`gap-4 flex-row flex-wrap`, { minWidth: 0 }]}>
      <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 0 }}>
        <AdminField
          label={`${label} · ${t("adminEnglish")}`}
          value={value}
          onChangeText={(text) => onChange(text, valueBn)}
          multiline={multiline}
          editable={!disabled}
        />
      </View>
      <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 0 }}>
        <AdminField
          label={`${label} · ${t("adminBengali")}`}
          value={valueBn}
          onChangeText={(text) => onChange(value, text)}
          multiline={multiline}
          editable={!disabled}
        />
      </View>
    </View>
  );
}
export function AdminPanel({
  children,
  title,
  detail,
}: PropsWithChildren<{ title?: string; detail?: string }>) {
  return (
    <View style={tw`bg-white border border-slate-200  p-5 gap-5`}>
      {title ? (
        <View style={tw`gap-2`}>
          <HeadingText accessibilityRole="header" style={tw`text-xl font-bold`}>
            {title}
          </HeadingText>
          {detail ? (
            <AppText style={tw`text-sm text-slate-500 leading-6`}>
              {detail}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
export function AdminNotice({
  children,
  tone = "info",
}: PropsWithChildren<{ tone?: "info" | "error" | "success" }>) {
  return (
    <View
      accessibilityRole={tone === "error" ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={[
        tw`border  p-4 gap-3`,
        {
          backgroundColor:
            tone === "error"
              ? "#FFF7F6"
              : tone === "success"
                ? "#F0FDF4"
                : "#EFF6FB",
          borderColor:
            tone === "error"
              ? "#F5C8C3"
              : tone === "success"
                ? "#BDE6C8"
                : "#C8DDEC",
        },
      ]}
    >
      {children}
    </View>
  );
}
export function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  const { t } = useI18n();
  const e = error instanceof AdminApiError ? error : null;
  // Map stable API status/code values to translated messages. Detailed course
  // validation coordinates are rendered separately by the editor against its submitted draft.
  const key =
    e?.status === 401
      ? "adminExpired"
      : e?.status === 404
        ? "adminNotFound"
        : e?.status === 429
          ? "adminRateLimited"
          : e?.code === "network_error"
            ? "adminNetworkError"
            : e?.code === "edit_conflict"
              ? "adminConflict"
              : e?.status === 409
                ? "adminDuplicate"
                : e?.code === "invalid_course"
                  ? "adminValidation"
                  : "adminError";
  return (
    <AdminNotice tone="error">
      <AppText style={tw`text-sm leading-6 text-red-900`}>{t(key)}</AppText>
      {retry ? (
        <AdminButton label={t("adminRetry")} onPress={retry} secondary />
      ) : null}
    </AdminNotice>
  );
}
export function AdminLoading() {
  const { t } = useI18n();
  return (
    <View style={tw`p-10 items-center gap-4`}>
      <ActivityIndicator color={colors.urmi} />
      <AppText>{t("adminLoading")}</AppText>
    </View>
  );
}
// The caller owns the pending action and whether the dialog is mounted.
// Cancel and platform Back both return to editing without executing that action.
export function AdminConfirm({
  title,
  detail,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  detail: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onCancel}>
      <View
        style={[
          tw`flex-1 items-center justify-center p-5`,
          { backgroundColor: "rgba(15,23,42,.4)" },
        ]}
      >
        <View
          accessibilityViewIsModal
          style={[tw`bg-white  p-6 gap-5`, { maxWidth: 480, width: "100%" }]}
        >
          <HeadingText accessibilityRole="header" style={tw`text-xl font-bold`}>
            {title}
          </HeadingText>
          <AppText style={tw`text-base leading-7 text-slate-600`}>
            {detail}
          </AppText>
          <View style={tw`flex-row flex-wrap gap-3 justify-end`}>
            <AdminButton
              label={t("adminKeepEditing")}
              secondary
              onPress={onCancel}
            />
            <AdminButton label={confirmLabel} danger onPress={onConfirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
export function AdminPage({
  children,
  scrollRef,
}: {
  children: ReactNode;
  scrollRef?: Ref<ElementRef<typeof ScrollView>>;
}) {
  return (
    <ScrollView
      ref={scrollRef}
      style={tw`flex-1`}
      contentContainerStyle={[
        tw`p-5 md:p-8 gap-6`,
        {
          width: "100%",
          maxWidth: 1280,
          alignSelf: "center",
          paddingBottom: 80,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}
