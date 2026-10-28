/**
 * Renders the public provider projection as a responsive contact card with badge
 * art and a photo fallback. Calling remains a parent callback so failures reach the screen.
 */
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import tw from "twrnc";

import { colors, AppText as Text } from "@/components/app-ui";
import BadgeArtwork from "@/components/badge-artwork";
import { fontFamilies } from "@/constants/fonts";
import { useI18n } from "@/context/i18n-context";
import { PublicProvider } from "@/features/discovery/provider-model";
import { photoUri } from "@/lib/api";

const ink = "#192F3D";
const icons = {
  area: '<path d="M5 21V3h14l-5 5 5 5H5"/>',
  phone:
    '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2.1Z"/>',
};

function DetailIcon({
  kind,
  size,
}: {
  kind: keyof typeof icons;
  size: number;
}) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[kind]}</svg>`;
  return (
    <Image
      source={{ uri: "data:image/svg+xml;utf8," + encodeURIComponent(svg) }}
      style={{ width: size, height: size }}
      accessible={false}
    />
  );
}

export function ProviderCard({
  provider,
  onCall,
}: {
  provider: PublicProvider;
  onCall: () => void;
}) {
  const { t, language } = useI18n();
  const { width } = useWindowDimensions();
  const wide = width >= 600;
  const narrow = width < 360;
  const photoWidth = wide ? 136 : narrow ? 74 : 110;
  // Remember the failed URL, not just a boolean: a newer photo URL may load
  // again, while the same broken resource falls back to the provider's initial.
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const detailStyle = {
    color: ink,
    fontSize: wide ? 24 : narrow ? 12 : 14,
    lineHeight: wide ? 28 : 22,
  };

  return (
    <View
      testID={`provider-card-${provider.id}`}
      style={[
        tw`flex-row bg-white overflow-hidden`,
        {
          height: wide ? 192 : 160,
          borderBottomWidth: 4,
          borderBottomColor: colors.urmi,
        },
      ]}
    >
      {provider.photoUrl && failedPhoto !== provider.photoUrl ? (
        <Image
          source={{ uri: photoUri(provider.photoUrl) }}
          contentFit="cover"
          accessibilityLabel={provider.name}
          onError={() => setFailedPhoto(provider.photoUrl)}
          style={{
            width: photoWidth,
            height: "100%",
            flexShrink: 0,
          }}
        />
      ) : (
        <View
          testID="provider-photo-placeholder"
          style={[
            tw`bg-gray-100 items-center justify-center`,
            { width: photoWidth, height: "100%", flexShrink: 0 },
          ]}
        >
          <Text style={{ color: ink, fontSize: wide ? 40 : 28 }}>
            {provider.name.slice(0, 1)}
          </Text>
        </View>
      )}
      <View
        style={[tw`flex-1 min-w-0 gap-1 px-3 py-2.5`, wide && tw`px-4 py-3`]}
      >
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{
            color: ink,
            fontSize: wide ? 26 : 20,
            lineHeight: wide ? 32 : 27,
            fontFamily:
              language === "bn"
                ? fontFamilies.bengaliHeading
                : fontFamilies.englishHeadingBold,
          }}
        >
          {provider.name}
        </Text>
        <View
          style={[
            tw`flex-row items-start gap-2`,
            { height: detailStyle.lineHeight },
          ]}
        >
          <View style={tw`pt-1`}>
            <DetailIcon kind="area" size={wide ? 20 : 16} />
          </View>
          <Text
            testID="provider-area"
            numberOfLines={1}
            ellipsizeMode="tail"
            accessibilityLabel={provider.area}
            style={[detailStyle, tw`flex-1 min-w-0`]}
          >
            {provider.area}
          </Text>
        </View>
        <View style={tw`flex-row items-start gap-2`}>
          <View style={tw`pt-1`}>
            <DetailIcon kind="phone" size={wide ? 20 : 16} />
          </View>
          <Text
            selectable
            numberOfLines={1}
            style={[detailStyle, tw`flex-1 min-w-0`]}
          >
            {provider.phone}
          </Text>
        </View>
        <View style={tw`flex-row items-end justify-between gap-2 mt-auto pt-1`}>
          <View
            style={[
              tw`flex-row items-center gap-2`,
              { paddingLeft: wide ? 28 : 0 },
            ]}
          >
            {(["fundamental", "safety"] as const).map((badge) => (
              <BadgeArtwork
                key={badge}
                badge={badge}
                earned={provider.badges.includes(badge)}
                size={wide ? 48 : 36}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("callPerson", { name: provider.name })}
            onPress={onCall}
            style={({ pressed }) => [
              tw`items-center justify-center px-3 py-2`,
              {
                backgroundColor: colors.urmi,
                minHeight: wide ? 60 : 48,
                minWidth: wide ? 130 : 72,
              },
              pressed && tw`opacity-75`,
            ]}
          >
            <Text
              style={[
                tw`text-white font-semibold`,
                { fontSize: wide ? 22 : 16 },
              ]}
            >
              {t("call")}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
