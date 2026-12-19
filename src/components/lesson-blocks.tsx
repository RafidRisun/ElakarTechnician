/**
 * Shared bilingual rich-content renderer for learner lessons and the admin preview.
 * Each block type maps to known React Native elements, so authoring does not need arbitrary HTML or a second preview renderer.
 */
import { AppText, HeadingText } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import { API_URL } from "@/lib/api";
import type { LessonBlock } from "@/domain/lesson-block";

import { Image, ScrollView, View } from "react-native";
import tw from "twrnc";

export function LessonBlocks({
  blocks,
  studio = false,
}: {
  blocks: LessonBlock[];
  studio?: boolean;
}) {
  const { language } = useI18n();
  const bn = language === "bn";
  return (
    <View style={tw`gap-5`}>
      {blocks.map((block, index) => {
        // Content carries both languages; switching language selects the paired
        // text here and does not require another course request.
        switch (block.type) {
          case "heading":
            return (
              <HeadingText
                key={index}
                accessibilityRole="header"
                aria-level={block.level}
                style={[
                  tw`font-bold`,
                  block.level === 2
                    ? tw`text-2xl leading-9`
                    : tw`text-xl leading-8`,
                ]}
              >
                {bn ? block.textBn : block.text}
              </HeadingText>
            );
          case "paragraph":
            return (
              <AppText key={index} style={tw`text-lg leading-8 text-gray-700`}>
                {bn ? block.textBn : block.text}
              </AppText>
            );
          case "list":
            return (
              <View key={index} style={tw`gap-2`}>
                {(bn ? block.itemsBn : block.items).map((item, n) => (
                  <View key={n} style={tw`flex-row gap-3`}>
                    <AppText style={tw`text-lg leading-8`}>•</AppText>
                    <AppText style={tw`text-lg leading-8 flex-1 text-gray-700`}>
                      {item}
                    </AppText>
                  </View>
                ))}
              </View>
            );
          case "table": {
            // Wide source tables scroll horizontally instead of squeezing columns
            // or causing the whole phone screen to overflow.
            const headers = bn ? block.headersBn : block.headers;
            const rows = bn ? block.rowsBn : block.rows;
            return (
              <ScrollView
                key={index}
                horizontal
                showsHorizontalScrollIndicator
                testID="lesson-table"
                style={tw`border border-gray-200`}
              >
                <View>
                  {[headers, ...rows].map((row, r) => (
                    <View
                      key={r}
                      style={[
                        tw`flex-row`,
                        r === 0 ? tw`bg-teal-50` : tw`border-t border-gray-200`,
                      ]}
                    >
                      {row.map((cell, c) => (
                        <AppText
                          key={c}
                          style={[
                            tw`p-3 text-base leading-7 text-gray-700`,
                            { width: 180 },
                            r === 0 && tw`font-bold`,
                          ]}
                        >
                          {cell}
                        </AppText>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            );
          }
          case "image": {
            // Keep content on the API's validated static-asset namespace.
            if (
              !/^\/course-assets\/[a-zA-Z0-9][a-zA-Z0-9_-]*\.png$/.test(
                block.src,
              ) ||
              !(block.width > 0 && block.height > 0)
            )
              return null;
            const alt = bn ? block.altBn : block.alt;
            return (
              <View key={index} style={tw`gap-2`}>
                <Image
                  accessible
                  accessibilityLabel={alt}
                  source={{
                    uri:
                      API_URL +
                      (studio && block.src.startsWith("/course-assets/admin-")
                        ? "/api/admin/images/" +
                          block.src.slice("/course-assets/".length)
                        : block.src),
                  }}
                  resizeMode="contain"
                  style={{
                    width: "100%",
                    aspectRatio: block.width / block.height,
                  }}
                />
                <AppText style={tw`text-sm leading-6 text-gray-500`}>
                  {alt}
                </AppText>
              </View>
            );
          }
        }
      })}
    </View>
  );
}
