import { useState } from "react";
import { AppText } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import type { LessonSource } from "@/domain/lesson-block";
import { AdminField } from "./ui";

export default function SourceReferences({
  sources,
  disabled,
  onChange,
}: {
  sources: LessonSource[];
  disabled: boolean;
  onChange: (sources: LessonSource[]) => void;
}) {
  const { t } = useI18n();
  const [input, setInput] = useState<string | null>(null);
  const formatted = sources
    .map((source) => `${source.documentId}:${source.page}`)
    .join("\n");
  return (
    <>
      <AdminField
        label={t("aiSourcesBlock")}
        value={input ?? formatted}
        multiline
        editable={!disabled}
        onChangeText={(value) => {
          setInput(value);
          onChange(
            value
              .split("\n")
              .filter((line) => line.trim())
              .map((line) => {
                const [documentId, page] = line.trim().split(":");
                return {
                  documentId,
                  page:
                    Number.parseInt(
                      (page ?? "").replace(/[০-৯]/g, (digit) =>
                        String("০১২৩৪৫৬৭৮৯".indexOf(digit)),
                      ),
                      10,
                    ) || 0,
                };
              }),
          );
        }}
      />
      <AppText>{t("aiSourcesFormat")}</AppText>
    </>
  );
}
