/**
 * Render the supplied colour or locked badge artwork with a translated accessibility label.
 * The earned flag comes from server-backed profile data; this component does not decide badge eligibility.
 */
import { Image } from "expo-image";

import { useI18n } from "@/context/i18n-context";
import { badgeDetails } from "@/data/app-data";
import type { BadgeType } from "@/domain/services";

const artwork = {
  safety: require("@/assets/images/badges/safety.png"),
  fundamental: require("@/assets/images/badges/fundamentals.png"),
};
// Colour-only variants of the supplied SVGs keep the interior details visible.
const lockedArtwork = {
  safety: require("@/assets/images/badges/safety-locked.svg"),
  fundamental: require("@/assets/images/badges/fundamentals-locked.svg"),
};

export default function BadgeArtwork({
  badge,
  earned,
  size = 48,
}: {
  badge: BadgeType;
  earned: boolean;
  size?: number;
}) {
  const { language, t } = useI18n();
  const detail = badgeDetails[badge];
  const title = language === "bn" ? detail.titleBn : detail.title;

  return (
    <Image
      source={earned ? artwork[badge] : lockedArtwork[badge]}
      style={{ width: size, height: size }}
      contentFit="contain"
      accessibilityLabel={`${title} · ${t(earned ? "earned" : "locked")}`}
    />
  );
}
