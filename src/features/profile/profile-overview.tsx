/**
 * Presentational profile summary, read-only service card and badge cards. Parent
 * screens provide saved/preview data and navigation callbacks; this module sends no writes.
 */
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import tw from "twrnc";

import { AppText as Text, colors, HeadingText } from "@/components/app-ui";
import BadgeArtwork from "@/components/badge-artwork";
import Card from "@/components/ui/Card";
import { useI18n } from "@/context/i18n-context";
import { badgeDetails, categories, categoryLabel } from "@/data/app-data";
import type { BadgeType } from "@/domain/services";
import { photoUri } from "@/lib/api";
import { ProviderProfile } from "@/features/profile/profile-model";

const badgeOrder: BadgeType[] = ["safety", "fundamental"];
export function ProfileSummary({
  profile,
  photoPreview,
}: {
  profile: ProviderProfile;
  photoPreview?: string;
}) {
  const { t, formatNumber } = useI18n();

  return (
    <View testID="profile-summary" style={tw`flex-row items-start gap-4`}>
      {photoPreview || profile.photoUrl ? (
        <Image
          source={{ uri: photoPreview || photoUri(profile.photoUrl) }}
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
            {badgeOrder
              .filter((badge) => profile.badges.includes(badge))
              .map((badge) => (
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

// The selected service has no editing callback. Both locked and earned badge
// cards use the supplied module action, keeping completed learning available for review.
export function ProfileHighlights({
  profile,
  onUnlock,
  disabled = false,
}: {
  profile: ProviderProfile;
  onUnlock: (badge: BadgeType) => void;
  disabled?: boolean;
}) {
  const { language, t } = useI18n();
  const service = categories.find(
    (category) => category.name === profile.service,
  )!;

  return (
    <View>
      <View style={tw`border-t border-gray-200 pt-6 pb-7`}>
        <HeadingText
          accessibilityRole="header"
          style={tw`text-lg font-bold mb-3`}
        >
          {t("selectedService")}
        </HeadingText>
        <View testID="profile-selected-service">
          <Card
            option={{
              title: categoryLabel(profile.service, language),
              detail:
                language === "bn" ? service.descriptionBn : service.description,
              image: service.image,
            }}
          />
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
            disabled={disabled}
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
  disabled,
}: {
  badge: BadgeType;
  earned: boolean;
  onUnlock: () => void;
  disabled: boolean;
}) {
  const { language, t } = useI18n();
  const detail = badgeDetails[badge];

  return (
    <View
      testID={`profile-badge-${badge}`}
      style={tw`border border-gray-400 p-3 flex-row items-center gap-3`}
    >
      <BadgeArtwork badge={badge} earned={earned} size={44} />
      <View style={tw`flex-1 min-w-0 gap-2`}>
        <HeadingText style={tw`text-base font-semibold`}>
          {language === "bn" ? detail.titleBn : detail.title}
        </HeadingText>
        <View style={tw`flex-row items-start gap-2`}>
          <Text accessible={false} style={tw`text-gray-500 font-bold`}>
            ✓
          </Text>
          <Text style={tw`flex-1 text-xs text-gray-600 leading-5`}>
            {t(
              badge === "safety"
                ? "safetyBadgeBenefit"
                : "fundamentalBadgeBenefit",
            )}
          </Text>
        </View>
        <View style={tw`flex-row items-start gap-2`}>
          <Text accessible={false} style={tw`text-gray-500 font-bold`}>
            ✓
          </Text>
          <Text style={tw`flex-1 text-xs text-gray-600 leading-5`}>
            {t("badgeVisibilityBenefit")}
          </Text>
        </View>
        {earned ? (
          <View style={tw`flex-row items-center justify-end gap-2`}>
            <Text style={[tw`text-xs font-semibold`, { color: colors.urmi }]}>
              {t("earned")}
            </Text>
            <Text
              accessible={false}
              style={[tw`text-2xl`, { color: colors.urmi }]}
            >
              ✦
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("viewModule")}
              disabled={disabled}
              onPress={onUnlock}
              style={tw`px-3 py-2 border border-gray-400`}
            >
              <Text style={[tw`text-sm`, { color: colors.urmi }]}>
                {t("viewModule")}
              </Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onUnlock}
            style={({ pressed }) => [
              tw`self-end min-h-11 min-w-24 px-4 py-2 items-center justify-center`,
              { backgroundColor: colors.urmi },
              (pressed || disabled) && tw`opacity-50`,
            ]}
          >
            <Text style={tw`text-sm font-semibold text-white`}>
              {t("unlockBadge")}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
