/**
 * Shared visual primitives used by all features: typography, safe-area containers, navigation, buttons and fields.
 * These components render props and language preferences; feature screens/workflows own data fetching and business decisions.
 */
import { useRouter } from "expo-router";
import { ComponentProps, PropsWithChildren, ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  TextInputProps,
  TextProps,
  View,
  ViewProps,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import tw from "twrnc";

import { useI18n } from "@/context/i18n-context";
import { fontFamilies } from "@/constants/fonts";
import InfoIcon from "@/components/info-icon";
import type { InfoIconName } from "@/components/info-icon.types";
import { Language } from "@/i18n/translations";

export const colors = {
  ink: "#18181B",
  muted: "#71717A",
  line: "#E4E4E7",
  accent: "#0F766E",
  accentSoft: "#F0FDFA",
  urmi: "#265F8A",
};

// Router 58 leaves web insets to CSS; native containers still use the library.
// These containers keep their ordinary spacing on their children.
function ScreenSafeArea({
  edges,
  style,
  ...props
}: ViewProps & { edges: ("top" | "right" | "bottom" | "left")[] }) {
  if (Platform.OS !== "web") {
    return <SafeAreaView {...props} style={style} edges={edges} />;
  }
  const padding = Object.fromEntries(
    edges.map((edge) => [
      `padding${edge[0].toUpperCase()}${edge.slice(1)}`,
      `env(safe-area-inset-${edge}, 0px)`,
    ]),
  ) as unknown as ViewStyle;
  return <View {...props} style={[style, padding]} />;
}

// Arial is a system font on iOS/Windows, but is not bundled with Android.
const englishBodyFont = {
  fontFamily: Platform.select({
    android: "sans-serif",
    web: "Arial, Helvetica, sans-serif",
    default: "Arial",
  }),
};

export function AppText({
  style,
  language: textLanguage,
  ...props
}: ComponentProps<typeof NativeText> & { language?: Language }) {
  const { language } = useI18n();
  const english = (textLanguage ?? language) === "en";
  const flattened = StyleSheet.flatten(style);
  // Existing typography rules use Urmi blue to select the English heading face;
  // other English text keeps the body-font fallback. Text does not inherit font
  // styles from a parent View in React Native, so this shared wrapper applies them.
  const blue = flattened?.color === colors.urmi;
  const weight = flattened?.fontWeight;
  const bold = weight === "bold" || Number(weight) >= 600;

  return (
    <NativeText
      {...props}
      style={[
        english && englishBodyFont,
        style,
        english &&
          blue && {
            fontFamily: bold
              ? fontFamilies.englishHeadingBold
              : fontFamilies.englishHeading,
            // The bundled face carries its weight; avoid native font substitution.
            fontWeight: "normal",
          },
      ]}
    />
  );
}

export function AppTextInput({
  style,
  ...props
}: ComponentProps<typeof NativeTextInput>) {
  const { language } = useI18n();
  const inputStyle = [
    Platform.OS !== "web" && {
      paddingVertical: 0,
      includeFontPadding: false,
      textAlignVertical: props.multiline
        ? ("top" as const)
        : ("center" as const),
    },
    language === "en" && englishBodyFont,
    style,
    // Native placeholders and entered text position extra line leading differently.
    // Keep natural font metrics; field height/padding supply the spacing.
    Platform.OS !== "web" && { lineHeight: undefined },
  ];
  return <NativeTextInput {...props} style={inputStyle} />;
}

export function HeadingText({ style, ...props }: TextProps) {
  // Heading colour/font is shared across features; Bengali has its own local face.
  const { language } = useI18n();

  return (
    <AppText
      {...props}
      style={[
        style,
        { color: colors.urmi },
        language === "bn" && { fontFamily: fontFamilies.bengaliHeading },
      ]}
    />
  );
}

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  keyboard?: boolean;
  keyboardVerticalOffset?: number;
  contentStyle?: ViewProps["style"];
  footer?: ReactNode;
}>;

export function Screen({
  children,
  scroll = false,
  keyboard = false,
  keyboardVerticalOffset,
  contentStyle,
  footer,
}: ScreenProps) {
  // Keep responsive width/padding on the content itself. The outer safe-area
  // container protects the device edges without changing a feature's inner layout.
  const content = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        tw`flex-grow px-5 pb-10`,
        { width: "100%", maxWidth: 760, alignSelf: "center" },
        contentStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        tw`flex-1 px-5`,
        { width: "100%", maxWidth: 760, alignSelf: "center" },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  const body = (
    <>
      {content}
      {footer && (
        <View style={[tw`w-full self-center px-5`, { maxWidth: 760 }]}>
          {footer}
        </View>
      )}
    </>
  );
  return (
    <ScreenSafeArea
      style={tw`flex-1 bg-white`}
      edges={["right", "bottom", "left"]}
    >
      {keyboard ? (
        <KeyboardAvoidingView
          style={tw`flex-1`}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={keyboardVerticalOffset}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </ScreenSafeArea>
  );
}

export function Header({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={tw`pt-5 pb-6`}>
      <HeadingText style={tw`text-3xl font-bold tracking-tight text-gray-950`}>
        {title}
      </HeadingText>
      {subtitle ? (
        <AppText style={tw`text-base leading-6 text-gray-500 mt-2`}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

export function TopNavigation({
  showBack = true,
  onBack,
}: {
  showBack?: boolean;
  onBack?: () => void;
}) {
  const router = useRouter();
  const { t } = useI18n();

  // Features such as learning can supply their own Back action. Otherwise use
  // history when it exists, with /choose as the fallback for a fresh deep link.

  return (
    <ScreenSafeArea style={tw`bg-white`} edges={["top", "right", "left"]}>
      <View style={tw`h-14 px-5 flex-row items-center justify-between`}>
        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("back")}
            onPress={
              onBack ??
              (() =>
                router.canGoBack() ? router.back() : router.replace("/choose"))
            }
            hitSlop={12}
            style={({ pressed }) => [
              tw`w-10 h-10 items-center justify-center -ml-2 `,
              pressed && tw`bg-gray-100`,
            ]}
          >
            <AppText style={[tw`text-2xl`, { color: colors.urmi }]}>‹</AppText>
          </Pressable>
        ) : (
          <View style={tw`w-10`} />
        )}
        <LanguageToggle />
      </View>
    </ScreenSafeArea>
  );
}

export function LanguageToggle() {
  // The button label names the destination language, so its text wrapper uses
  // that language's typography rather than the current screen's language.
  const { language, t, toggleLanguage } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        language === "bn" ? t("switchEnglish") : t("switchBangla")
      }
      onPress={toggleLanguage}
      style={({ pressed }) => [
        tw`h-10 min-w-14 rounded-3xl border border-gray-200 px-3 items-center justify-center bg-white`,
        pressed && tw`bg-gray-50`,
      ]}
    >
      <AppText
        language={language === "bn" ? "en" : "bn"}
        style={[tw`text-sm font-bold`, { color: colors.urmi }]}
      >
        {language === "bn" ? "EN" : "বাংলা"}
      </AppText>
    </Pressable>
  );
}

export function Button({
  label,
  icon,
  onPress,
  variant = "primary",
  disabled = false,
}: {
  label: string;
  icon?: InfoIconName;
  onPress: () => void;
  variant?: "primary" | "secondary" | "text" | "danger";
  disabled?: boolean;
}) {
  const base = tw`min-h-14 items-center justify-center px-5`;
  // Disabled appearance/accessibility belongs here; synchronous duplicate-write
  // locks belong to the feature workflow that starts the request.
  const background =
    variant === "primary" || variant === "danger"
      ? { backgroundColor: variant === "danger" ? "#B91C1C" : colors.urmi }
      : variant === "secondary"
        ? tw`bg-white border border-gray-300`
        : tw`bg-transparent`;
  const labelStyle =
    variant === "primary" || variant === "danger"
      ? tw`text-white`
      : tw`text-gray-900`;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => [
        base,
        icon && tw`flex-row gap-2`,
        background,
        pressed && tw`opacity-75`,
        disabled && tw`opacity-40`,
      ]}
    >
      {icon && (
        <InfoIcon
          name={icon}
          size={18}
          color={
            variant === "primary" || variant === "danger"
              ? "#ffffff"
              : "#111827"
          }
        />
      )}
      <AppText style={[tw`text-base font-semibold`, labelStyle]}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function FieldLabel({
  label,
  icon,
}: {
  label: string;
  icon?: InfoIconName;
}) {
  return (
    <View testID="field-label" style={tw`flex-row items-center gap-2 mb-2`}>
      {icon && <InfoIcon name={icon} size={16} color="#374151" />}
      <AppText style={tw`flex-1 text-sm font-medium text-gray-700`}>
        {label}
      </AppText>
    </View>
  );
}

export function Field({
  label,
  icon,
  ...props
}: TextInputProps & { label: string; icon?: InfoIconName }) {
  // Forward native input props so forms control values, editability and limits;
  // this wrapper supplies a consistent visible/accessibility label and spacing.
  return (
    <View style={tw`mb-4`}>
      <FieldLabel label={label} icon={icon} />
      <AppTextInput
        accessibilityLabel={label}
        placeholderTextColor="#A1A1AA"
        style={[
          tw`h-14 border border-gray-200 px-4 text-base text-gray-950 bg-white`,
          props.multiline && tw`h-24 py-4`,
        ]}
        {...props}
      />
    </View>
  );
}

export function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        tw`border px-4 py-3 mr-2 mb-2`,
        selected
          ? { borderColor: colors.accent, backgroundColor: colors.accentSoft }
          : tw`border-gray-200 bg-white`,
      ]}
    >
      <AppText
        style={[
          tw`text-sm font-medium`,
          selected ? { color: colors.accent } : tw`text-gray-700`,
        ]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function ProgressBar({ progress }: { progress: number }) {
  // Callers pass a fraction (for example 0.5), not an already multiplied percent.
  return (
    <View style={tw`h-2 bg-gray-100 overflow-hidden`}>
      <View
        style={[
          tw`h-full `,
          {
            width: `${Math.min(100, Math.max(0, progress * 100))}%`,
            backgroundColor: colors.accent,
          },
        ]}
      />
    </View>
  );
}

export function InfoRow({
  icon,
  title,
  detail,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <View style={tw`flex-row items-start py-4 border-b border-gray-100`}>
      <View
        style={[
          tw`w-10 h-10 items-center justify-center mr-3`,
          { backgroundColor: colors.accentSoft },
        ]}
      >
        {typeof icon === "string" ? (
          <AppText style={tw`text-lg`}>{icon}</AppText>
        ) : (
          icon
        )}
      </View>
      <View style={tw`flex-1`}>
        <HeadingText style={tw`text-base font-semibold text-gray-900`}>
          {title}
        </HeadingText>
        <AppText style={tw`text-sm leading-5 text-gray-500 mt-1`}>
          {detail}
        </AppText>
      </View>
    </View>
  );
}
