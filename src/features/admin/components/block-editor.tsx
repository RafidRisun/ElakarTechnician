/**
 * Controlled bilingual editor for rich lesson blocks. Changes update the parent
 * working copy; image upload returns a new asset reference without saving the course draft.
 */
import { useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import tw from "twrnc";
import { AppText } from "@/components/app-ui";
import { LessonBlocks } from "@/components/lesson-blocks";
import { useI18n } from "@/context/i18n-context";
import type { LessonBlock } from "@/domain/lesson-block";

import { uploadAdminImage } from "@/features/admin/admin-api";
import { useAdmin } from "../admin-session";
import { chooseAdminImage } from "@/features/admin/admin-image";
import { AdminButton, AdminField, AdminNotice, AdminPair } from "./ui";
import AdminSelect from "./select-field";

export function AdminBlockEditor({
  block,
  onChange,
  disabled,
  onBusyChange,
  onError,
}: {
  block: LessonBlock;
  onChange: (block: LessonBlock) => void;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const { t, formatNumber } = useI18n();
  const { generation, isCurrentGeneration } = useAdmin();
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const uploadLock = useRef(false);
  // Use a ref lock before opening the picker and tell the parent the editor is
  // busy. Recheck generation after picker and upload awaits before changing private content.
  const upload = async () => {
    if (uploadLock.current || block.type !== "image") return;
    uploadLock.current = true;
    setUploading(true);
    setImageError(false);
    onBusyChange(true);
    try {
      const base64 = await chooseAdminImage();
      if (!base64 || !isCurrentGeneration(generation)) return;
      const result = await uploadAdminImage(base64);
      if (isCurrentGeneration(generation))
        onChange({ ...block, ...result, conceptReviewed: false });
    } catch (e) {
      if (isCurrentGeneration(generation)) {
        if (e instanceof Error && e.message === "invalid_image")
          setImageError(true);
        else onError(e);
      }
    } finally {
      uploadLock.current = false;
      setUploading(false);
      onBusyChange(false);
    }
  };
  switch (block.type) {
    case "heading":
    case "paragraph":
      return (
        <View style={tw`gap-4`}>
          {block.type === "heading" ? (
            <AdminSelect
              label={t("adminHeadingLevel")}
              value={String(block.level)}
              disabled={disabled}
              options={[
                { value: "2", label: t("adminHeadingLarge") },
                { value: "3", label: t("adminHeadingSmall") },
              ]}
              onChange={(value) =>
                onChange({ ...block, level: value === "3" ? 3 : 2 })
              }
            />
          ) : null}
          <AdminPair
            label={t("adminText")}
            value={block.text}
            valueBn={block.textBn}
            disabled={disabled}
            multiline
            onChange={(text, textBn) => onChange({ ...block, text, textBn })}
          />
        </View>
      );
    case "list":
      return (
        <View style={tw`gap-5`}>
          {Array.from(
            { length: Math.max(block.items.length, block.itemsBn.length) },
            (_, index) => (
              <View key={index} style={tw`gap-2`}>
                <AdminPair
                  label={`${t("adminListItem")} ${formatNumber(index + 1)}`}
                  value={block.items[index] ?? ""}
                  valueBn={block.itemsBn[index] ?? ""}
                  disabled={disabled}
                  multiline
                  onChange={(a, b) => {
                    const items = [...block.items];
                    const itemsBn = [...block.itemsBn];
                    items[index] = a;
                    itemsBn[index] = b;
                    onChange({ ...block, items, itemsBn });
                  }}
                />
                <View style={tw`self-end`}>
                  <AdminButton
                    label={`${t("adminDelete")} ${t("adminListItem")} ${formatNumber(index + 1)}`}
                    secondary
                    danger
                    small
                    disabled={disabled}
                    onPress={() =>
                      onChange({
                        ...block,
                        items: block.items.filter((_, i) => i !== index),
                        itemsBn: block.itemsBn.filter((_, i) => i !== index),
                      })
                    }
                  />
                </View>
              </View>
            ),
          )}
          <AdminButton
            label={t("adminAddItem")}
            secondary
            disabled={disabled || block.items.length >= 100}
            onPress={() =>
              onChange({
                ...block,
                items: [...block.items, ""],
                itemsBn: [...block.itemsBn, ""],
              })
            }
          />
        </View>
      );
    case "table": {
      const columns = Math.max(block.headers.length, block.headersBn.length, 1);
      // Clone both language matrices before editing a cell. Missing cells are
      // filled locally while the parent keeps ownership of the complete block/draft.
      const setCell = (row: number, column: number, a: string, b: string) => {
        if (row < 0) {
          const headers = [...block.headers];
          const headersBn = [...block.headersBn];
          headers[column] = a;
          headersBn[column] = b;
          onChange({ ...block, headers, headersBn });
        } else {
          const rows = block.rows.map((x) => [...x]);
          const rowsBn = block.rowsBn.map((x) => [...x]);
          rows[row] ??= Array(columns).fill("");
          rowsBn[row] ??= Array(columns).fill("");
          rows[row][column] = a;
          rowsBn[row][column] = b;
          onChange({ ...block, rows, rowsBn });
        }
      };
      // A column is structural: remove its header and every row cell in both
      // languages together so paired table coordinates do not drift apart.
      const removeColumn = (column: number) =>
        onChange({
          ...block,
          headers: block.headers.filter((_, i) => i !== column),
          headersBn: block.headersBn.filter((_, i) => i !== column),
          rows: block.rows.map((row) => row.filter((_, i) => i !== column)),
          rowsBn: block.rowsBn.map((row) => row.filter((_, i) => i !== column)),
        });
      return (
        <View style={tw`gap-4`}>
          <ScrollView horizontal contentContainerStyle={tw`gap-4`}>
            <View style={tw`gap-5`}>
              <View style={tw`flex-row gap-4`}>
                {Array.from({ length: columns }, (_, c) => (
                  <View
                    key={c}
                    style={[tw`gap-3 bg-slate-50 p-3 `, { width: 300 }]}
                  >
                    <AdminPair
                      label={`${t("adminColumn")} ${formatNumber(c + 1)}`}
                      value={block.headers[c] ?? ""}
                      valueBn={block.headersBn[c] ?? ""}
                      disabled={disabled}
                      onChange={(a, b) => setCell(-1, c, a, b)}
                    />
                    <AdminButton
                      label={`${t("adminRemoveColumn")} ${formatNumber(c + 1)}`}
                      small
                      secondary
                      danger
                      disabled={disabled || columns <= 1}
                      onPress={() => removeColumn(c)}
                    />
                  </View>
                ))}
              </View>
              {Array.from(
                { length: Math.max(block.rows.length, block.rowsBn.length) },
                (_, r) => (
                  <View key={r} style={tw`gap-3`}>
                    <View style={tw`flex-row gap-4`}>
                      {Array.from({ length: columns }, (_, c) => (
                        <View key={c} style={{ width: 300 }}>
                          <AdminPair
                            label={`${t("adminRow")} ${formatNumber(r + 1)} · ${t("adminColumn")} ${formatNumber(c + 1)}`}
                            value={block.rows[r]?.[c] ?? ""}
                            valueBn={block.rowsBn[r]?.[c] ?? ""}
                            disabled={disabled}
                            onChange={(a, b) => setCell(r, c, a, b)}
                          />
                        </View>
                      ))}
                    </View>
                    <View style={tw`self-start`}>
                      <AdminButton
                        label={`${t("adminRemoveRow")} ${formatNumber(r + 1)}`}
                        small
                        secondary
                        danger
                        disabled={disabled}
                        onPress={() =>
                          onChange({
                            ...block,
                            rows: block.rows.filter((_, i) => i !== r),
                            rowsBn: block.rowsBn.filter((_, i) => i !== r),
                          })
                        }
                      />
                    </View>
                  </View>
                ),
              )}
            </View>
          </ScrollView>
          <View style={tw`flex-row flex-wrap gap-3`}>
            <AdminButton
              label={t("adminAddRow")}
              secondary
              disabled={disabled || block.rows.length >= 100}
              onPress={() =>
                onChange({
                  ...block,
                  rows: [...block.rows, Array(columns).fill("")],
                  rowsBn: [...block.rowsBn, Array(columns).fill("")],
                })
              }
            />
            <AdminButton
              label={t("adminAddColumn")}
              secondary
              disabled={disabled || columns >= 10}
              onPress={() =>
                onChange({
                  ...block,
                  headers: [...block.headers, ""],
                  headersBn: [...block.headersBn, ""],
                  rows: block.rows.map((row) => [...row, ""]),
                  rowsBn: block.rowsBn.map((row) => [...row, ""]),
                })
              }
            />
          </View>
        </View>
      );
    }
    case "image":
      return (
        <View style={tw`gap-4`}>
          {block.src ? <LessonBlocks blocks={[block]} studio /> : null}
          {block.src && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: !!block.conceptReviewed,
                disabled,
              }}
              disabled={disabled}
              style={tw`flex-row items-start gap-2`}
              onPress={() =>
                onChange({ ...block, conceptReviewed: !block.conceptReviewed })
              }
            >
              <AppText accessible={false}>
                {block.conceptReviewed ? "☑" : "☐"}
              </AppText>
              <AppText style={tw`flex-1`}>{t("aiMediaReview")}</AppText>
            </Pressable>
          )}

          <AdminButton
            label={uploading ? t("adminUploading") : t("adminUpload")}
            secondary
            disabled={disabled || uploading}
            onPress={() => void upload()}
          />
          <AppText style={tw`text-sm leading-6 text-slate-500`}>
            {t("adminUploadHelp")}
          </AppText>
          {imageError ? (
            <AdminNotice tone="error">
              <AppText style={tw`text-sm leading-6 text-red-900`}>
                {t("adminImageError")}
              </AppText>
            </AdminNotice>
          ) : null}
          <AdminPair
            label={t("adminAlt")}
            value={block.alt}
            valueBn={block.altBn}
            disabled={disabled}
            onChange={(alt, altBn) => onChange({ ...block, alt, altBn })}
          />
          <View style={tw`flex-row flex-wrap gap-4`}>
            <AdminField
              label={t("adminWidth")}
              value={block.width ? String(block.width) : ""}
              keyboardType="number-pad"
              editable={!disabled}
              onChangeText={(value) =>
                onChange({
                  ...block,
                  width: Math.max(
                    0,
                    parseInt(value.replace(/[^0-9]/g, ""), 10) || 0,
                  ),
                })
              }
            />
            <AdminField
              label={t("adminHeight")}
              value={block.height ? String(block.height) : ""}
              keyboardType="number-pad"
              editable={!disabled}
              onChangeText={(value) =>
                onChange({
                  ...block,
                  height: Math.max(
                    0,
                    parseInt(value.replace(/[^0-9]/g, ""), 10) || 0,
                  ),
                })
              }
            />
          </View>
        </View>
      );
  }
}
