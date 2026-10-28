/**
 * Android-specific date dialog adapter selected automatically by the .android.tsx filename.
 * It converts between the shared picker contract and Compose while preserving early calendar years.
 */
import {
  pickerDateFromDraft,
  pickerDateToIso,
  privateDetailsDraft,
} from "@/lib/private-details";
import type { DateTimePickerProps } from "@expo/ui/community/datetime-picker";
import { DatePickerDialog, Host } from "@expo/ui/jetpack-compose";

export default function BirthDatePicker({
  value,
  minimumDate,
  maximumDate,
  accentColor,
  positiveButton,
  negativeButton,
  onValueChange,
  onDismiss,
}: DateTimePickerProps) {
  return (
    <Host>
      <DatePickerDialog
        // The community adapter uses Date.UTC(year, ...), which shifts years 0001–0099 to 1901–1999.
        initialDate={pickerDateToIso(value) + "T00:00:00.000Z"}
        selectableDates={{ start: minimumDate, end: maximumDate }}
        color={accentColor}
        confirmButtonLabel={positiveButton?.label}
        dismissButtonLabel={negativeButton?.label}
        onDismissRequest={() => onDismiss?.()}
        onDateSelected={(day) => {
          // The Compose result names the selected UTC calendar day. Convert it
          // through the shared helpers before emitting the local picker contract.
          const selected = pickerDateFromDraft(
            privateDetailsDraft({ dateOfBirth: day.toISOString().slice(0, 10) })
              .dateOfBirth,
          );
          if (selected)
            onValueChange?.(
              {
                nativeEvent: {
                  timestamp: selected.getTime(),
                  utcOffset: -selected.getTimezoneOffset(),
                },
              },
              selected,
            );
        }}
      />
    </Host>
  );
}
