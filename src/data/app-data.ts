/**
 * Presentation metadata for service cards and badge descriptions.
 * Category names remain stable API keys; labelEn/labelBn, descriptions and images are display choices, not provider listings or course progress.
 */
import type { BadgeType, ServiceCategory } from "@/domain/services";
export const categories = [
  {
    name: "Electrician",
    labelEn: "Electrician",
    labelBn: "ইলেকট্রিশিয়ান",
    image: require("@/assets/generated/technicians/electrical-technician-white.png"),
    description: "Wiring, switches and electrical repairs",
    descriptionBn: "ওয়্যারিং, সুইচ ও বৈদ্যুতিক মেরামত",
  },
  {
    name: "Fridge Mechanic",
    labelEn: "Fridge Technician",
    labelBn: "ফ্রিজ টেকনিশিয়ান",
    image: require("@/assets/generated/technicians/fridge-technician-rear-service-white.png"),
    description: "Cooling and refrigerator repair",
    descriptionBn: "কুলিং ও ফ্রিজ মেরামত",
  },
  {
    name: "TV Mechanic",
    labelEn: "TV Technician",
    labelBn: "টিভি টেকনিশিয়ান",
    image: require("@/assets/generated/technicians/tv-technician-white.png"),
    description: "TV diagnosis and display repair",
    descriptionBn: "টিভির সমস্যা নির্ণয় ও ডিসপ্লে মেরামত",
  },
  {
    name: "AC Mechanic",
    labelEn: "AC Technician",
    labelBn: "এসি টেকনিশিয়ান",
    image: require("@/assets/generated/technicians/ac-technician-white.png"),
    description: "AC service, cleaning and repair",
    descriptionBn: "এসি সার্ভিস, পরিষ্কার ও মেরামত",
  },
] as const;

export function categoryLabel(
  service: ServiceCategory,
  language: "bn" | "en",
): string {
  // Display copy can say Technician while saved/database keys still say Mechanic.
  const category = categories.find((item) => item.name === service)!;
  return language === "bn" ? category.labelBn : category.labelEn;
}

export const badgeDetails: Record<
  BadgeType,
  {
    title: string;
    titleBn: string;
    label: string;
    labelBn: string;
    skills: string[];
    skillsBn: string[];
    description: string;
    descriptionBn: string;
  }
> = {
  fundamental: {
    title: "Service Fundamental Badge",
    titleBn: "সার্ভিসের মৌলিক দক্ষতা ব্যাজ",
    label: "Fundamental",
    labelBn: "মৌলিক দক্ষতা",
    description:
      "Show clients that you understand the core skills of your selected service.",
    descriptionBn:
      "গ্রাহকদের দেখান যে আপনার নির্বাচিত সার্ভিসের মৌলিক দক্ষতা আপনার আছে।",
    skills: ["Basic wiring", "Circuit understanding", "Tool handling"],
    skillsBn: ["মৌলিক ওয়্যারিং", "সার্কিট বোঝা", "যন্ত্রপাতি ব্যবহার"],
  },
  safety: {
    title: "Common Safety Badge",
    titleBn: "সাধারণ নিরাপত্তা ব্যাজ",
    label: "Safety",
    labelBn: "নিরাপত্তা",
    description:
      "Show clients that you follow safe practices in homes and workshops.",
    descriptionBn:
      "গ্রাহকদের দেখান যে বাসা ও ওয়ার্কশপে আপনি নিরাপদ পদ্ধতি অনুসরণ করেন।",
    skills: ["Safe handling", "Protective equipment", "Emergency response"],
    skillsBn: ["নিরাপদ ব্যবহার", "সুরক্ষা সরঞ্জাম", "জরুরি পরিস্থিতিতে করণীয়"],
  },
};
