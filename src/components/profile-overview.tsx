import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import tw from "twrnc";

import { AppText as Text, colors, HeadingText } from "@/components/app-ui";
import BadgeArtwork from "@/components/badge-artwork";
import { useI18n } from "@/context/i18n-context";
import { badgeDetails, BadgeType, categories, ServiceCategory } from "@/data/app-data";
import { photoUri, ProviderProfile } from "@/lib/api";

const badgeOrder: BadgeType[] = ["safety", "fundamental"];
const serviceSymbols: Record<ServiceCategory, string> = {
  Electrician: "ϟ",
  "Fridge Mechanic": "❄",
  "TV Mechanic": "▣",
  "AC Mechanic": "≋",
};

export function ProfileSummary({ profile }: { profile: ProviderProfile }) {
  const { t, formatNumber } = useI18n();

  return (
    <View testID="profile-summary" style={tw`flex-row items-start gap-4`}>
      {profile.photoUrl ? (
        <Image
          source={{ uri: photoUri(profile.photoUrl) }}
          style={tw`w-24 h-24`}
          contentFit="cover"
          accessibilityLabel={profile.name}
        />
      ) : (
        <View style={tw`w-24 h-24 bg-gray-100 items-center justify-center`}>
          <Text style={[tw`text-3xl font-semibold`, { color: colors.urmi }]}>
            {profile.name.slice(0, 1)}
          </Text>
        </View>
      )}
      <View style={tw`flex-1 min-w-0 gap-2`}>
        <HeadingText accessibilityRole="header" style={tw`text-xl font-bold`}>
          {profile.name}
        </HeadingText>
        {profile.badges.length > 0 && (
          <View testID="profile-earned-badges" style={tw`flex-row gap-2`}>
            {badgeOrder.filter((badge) => profile.badges.includes(badge)).map((badge) => (
              <BadgeArtwork key={badge} badge={badge} earned size={26} />
            ))}
          </View>
        )}
        <Text style={tw`text-sm text-gray-600 leading-5`}>{profile.area}</Text>
        <Text style={tw`text-xs text-gray-600 leading-5`}>
          {profile.badges.length
            ? t("badgeCount", { count: formatNumber(profile.badges.length) })
            : t("noBadges")}
        </Text>
      </View>
    </View>
  );
}

export function ProfileHighlights({
  profile,
  onUnlock,
}: {
  profile: ProviderProfile;
  onUnlock: (badge: BadgeType) => void;
}) {
  const { language, t } = useI18n();
  const service = categories.find((category) => category.name === profile.service)!;

  return (
    <View>
      <View style={tw`border-t border-gray-200 pt-6 pb-7`}>
        <HeadingText accessibilityRole="header" style={tw`text-lg font-bold mb-3`}>
          {t("selectedService")}
        </HeadingText>
        <View testID="profile-selected-service" style={tw`border border-gray-400 p-3 flex-row items-center gap-3`}>
          <View style={tw`w-10 h-10 bg-gray-100 items-center justify-center`}>
            <Text accessible={false} style={[tw`text-3xl`, { color: colors.urmi }]}>
              {serviceSymbols[profile.service]}
            </Text>
          </View>
          <View style={tw`flex-1 min-w-0 gap-1`}>
            <HeadingText style={tw`text-base font-semibold`}>
              {language === "bn" ? service.labelBn : service.name}
            </HeadingText>
            <Text style={tw`text-sm text-gray-500 leading-5`}>
              {language === "bn" ? service.descriptionBn : service.description}
            </Text>
          </View>
          {profile.badges.includes("fundamental") && (
            <Text accessibilityLabel={t("badgeAwarded")} style={[tw`text-2xl`, { color: colors.urmi }]}>✦</Text>
          )}
        </View>
      </View>
      <View style={tw`border-t border-gray-200 pt-6 gap-3`}>
        <HeadingText accessibilityRole="header" style={tw`text-lg font-bold`}>
          {t("badges")}
        </HeadingText>
        {badgeOrder.map((badge) => (
          <ProfileBadgeCard
            key={badge}
            badge={badge}
            earned={profile.badges.includes(badge)}
            onUnlock={() => onUnlock(badge)}
          />
        ))}
      </View>
    </View>
  );
}

function ProfileBadgeCard({
  badge,
  earned,
  onUnlock,
}: {
  badge: BadgeType;
  earned: boolean;
  onUnlock: () => void;
}) {
  const { language, t } = useI18n();
  const detail = badgeDetails[badge];

  return (
    <View testID={`profile-badge-${badge}`} style={tw`border border-gray-400 p-3 flex-row items-center gap-3`}>
      <BadgeArtwork badge={badge} earned={earned} size={44} />
      <View style={tw`flex-1 min-w-0 gap-2`}>
        <HeadingText style={tw`text-base font-semibold`}>
          {language === "bn" ? detail.titleBn : detail.title}
        </HeadingText>
        <View style={tw`flex-row items-start gap-2`}>
          <Text accessible={false} style={tw`text-gray-500 font-bold`}>✓</Text>
          <Text style={tw`flex-1 text-xs text-gray-600 leading-5`}>
            {t(badge === "safety" ? "safetyBadgeBenefit" : "fundamentalBadgeBenefit")}
          </Text>
        </View>
        <View style={tw`flex-row items-start gap-2`}>
          <Text accessible={false} style={tw`text-gray-500 font-bold`}>✓</Text>
          <Text style={tw`flex-1 text-xs text-gray-600 leading-5`}>{t("badgeVisibilityBenefit")}</Text>
        </View>
        {earned ? (
          <View style={tw`flex-row items-center justify-end gap-2`}>
            <Text style={[tw`text-xs font-semibold`, { color: colors.urmi }]}>{t("earned")}</Text>
            <Text accessible={false} style={[tw`text-2xl`, { color: colors.urmi }]}>✦</Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={onUnlock}
            style={({ pressed }) => [
              tw`self-end min-h-11 min-w-24 px-4 py-2 items-center justify-center`,
              { backgroundColor: colors.urmi },
              pressed && tw`opacity-75`,
            ]}
          >
            <Text style={tw`text-sm font-semibold text-white`}>{t("unlockBadge")}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
