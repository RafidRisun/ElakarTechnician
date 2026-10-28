/**
 * Native date-of-birth input shared by signup and profile editing.
 * The form owns the saved draft string; this control keeps an unconfirmed picker selection local until the user confirms.
 */
import { useI18n } from "@/context/i18n-context";
import {
  isoBirthDate,
  pickerDateFromDraft,
  pickerDateToDraft,
  utcToday,
} from "@/lib/private-details";
import { useState } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import tw from "twrnc";
import { AppText, Button, colors, HeadingText } from "./app-ui";
import NativeDateTimePicker from "./birth-date-picker";

export type BirthDateFieldProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export default function BirthDateField(props: BirthDateFieldProps) {
  // Closing/disabling a form discards an unfinished picker selection.
  return <BirthDateControl key={String(!!props.disabled)} {...props} />;
}
function BirthDateControl({
  value,
  onChange,
  disabled = false,
}: BirthDateFieldProps) {
  const { language, t } = useI18n();
  const [open, setOpen] = useState(false);
  // iOS wheel movements update only this pending value; Cancel leaves the form's
  // draft untouched, while Confirm passes the selected calendar day to onChange.
  const [pending, setPending] = useState(new Date());
  const today = pickerDateFromDraft(utcToday().split("-").reverse().join("/"))!;
  const close = () => setOpen(false);
  const commit = (date: Date) => {
    // Revalidate the calendar day before giving it back to the owning form.
    const draft = pickerDateToDraft(date);
    if (!disabled && isoBirthDate(draft)) onChange(draft);
    close();
  };
  const picker = open && !disabled && (
    <NativeDateTimePicker
      value={pending}
      mode="date"
      display={Platform.OS === "ios" ? "spinner" : "default"}
      maximumDate={today}
      minimumDate={pickerDateFromDraft("01/01/0001")!}
      locale={language === "bn" ? "bn_BD" : "en_GB"}
      themeVariant="light"
      accentColor={colors.urmi}
      positiveButton={{ label: t("confirmDate") }}
      negativeButton={{ label: t("cancel") }}
      onDismiss={close}
      onValueChange={(_, date) =>
        Platform.OS === "ios" ? setPending(date) : commit(date)
      }
    />
  );
  return (
    <View style={tw`mb-4`}>
      <AppText style={tw`text-sm font-medium text-gray-700 mb-2`}>
        {t("dateOfBirth")}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("dateOfBirth")}
        accessibilityValue={{ text: value || t("chooseBirthDate") }}
        accessibilityState={{ disabled, expanded: open && !disabled }}
        disabled={disabled}
        onPress={() => {
          Keyboard.dismiss();
          setPending(pickerDateFromDraft(value) ?? today);
          setOpen(true);
        }}
        style={tw`h-14 border border-gray-200 px-4 bg-white flex-row items-center justify-between`}
      >
        <AppText
          style={
            value ? tw`text-base text-gray-950` : tw`text-base text-gray-400`
          }
        >
          {value || t("chooseBirthDate")}
        </AppText>
        <AppText accessibilityElementsHidden style={tw`text-gray-500`}>
          ▾
        </AppText>
      </Pressable>
      {Platform.OS === "ios" ? (
        <Modal
          visible={open && !disabled}
          transparent
          animationType="fade"
          onRequestClose={close}
        >
          <View style={tw`flex-1 bg-black/40`}>
            <ScrollView
              contentContainerStyle={tw`flex-grow justify-center px-5 py-8`}
            >
              <View
                accessibilityViewIsModal
                style={[tw`bg-white p-5 w-full self-center`, { maxWidth: 420 }]}
              >
                <HeadingText
                  accessibilityRole="header"
                  style={tw`text-xl mb-3`}
                >
                  {t("dateOfBirth")}
                </HeadingText>
                {picker}
                <Button
                  label={t("confirmDate")}
                  disabled={disabled}
                  onPress={() => commit(pending)}
                />
                <Button label={t("cancel")} variant="text" onPress={close} />
              </View>
            </ScrollView>
          </View>
        </Modal>
      ) : (
        picker
      )}
    </View>
  );
}
