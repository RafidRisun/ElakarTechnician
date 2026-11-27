import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";
import { AppText, HeadingText } from "@/components/app-ui";
import { useI18n } from "@/context/i18n-context";
import { categoryLabel } from "@/data/app-data";
import type { BadgeInvoice } from "@/features/learning/learning-model";
import { queryKeys } from "@/lib/query/keys";
import { AdminApiError } from "./admin-api";
import { useAdmin } from "./admin-session";
import {
  updateReviewedBadge,
  useProviderReview,
  type ReviewBadge,
} from "./badge-review-api";
import {
  AdminButton,
  AdminError,
  AdminLoading,
  AdminNotice,
  AdminPage,
  AdminPanel,
} from "./components/ui";

function ReviewError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  if (!(error instanceof AdminApiError))
    return <AdminError error={error} retry={retry} />;
  const key =
    error.code === "badge_conflict"
      ? "reviewConflict"
      : error.code === "manual_review_disabled"
        ? "reviewDemo"
        : error.code === "quiz_not_passed"
          ? "reviewIneligible"
          : error.status === 404
            ? "reviewMissing"
            : null;
  if (!key) return <AdminError error={error} retry={retry} />;
  return (
    <AdminNotice tone="error">
      <AppText>{t(key)}</AppText>
      <AdminButton label={t("reviewRefresh")} secondary onPress={retry} />
    </AdminNotice>
  );
}

function BadgePanel({
  item,
  manual,
  busy,
  change,
}: {
  item: ReviewBadge;
  manual: boolean;
  busy: boolean;
  change: (invoice: BadgeInvoice) => void;
}) {
  const { t, language, formatNumber } = useI18n();
  const { current, invoice, earlierPass } = item;
  const date = (value: string) =>
    new Date(value).toLocaleString(language === "bn" ? "bn-BD" : "en-GB");
  return (
    <AdminPanel
      title={t(item.badge)}
      detail={t(invoice?.enabled ? "reviewEnabled" : "reviewDisabled")}
    >
      <View style={tw`gap-2`}>
        <HeadingText style={tw`text-base font-bold`}>
          {t("reviewCurrent")}
        </HeadingText>
        {current ? (
          <>
            <AppText>
              {language === "bn" ? current.titleBn : current.title} ·{" "}
              {t(current.completed ? "reviewCompleted" : "reviewIncomplete")}
            </AppText>
            <AppText>
              {t("reviewProgress", {
                lessons: formatNumber(current.lessonsReviewed),
                totalLessons: formatNumber(current.lessonCount),
                groups: formatNumber(current.groupsPassed),
                totalGroups: formatNumber(current.groupCount),
              })}
            </AppText>
            <AppText selectable style={tw`text-sm text-slate-500`}>
              {t("reviewRevision", { revision: current.revision })}
            </AppText>
          </>
        ) : (
          <AppText>{t("reviewUnavailable")}</AppText>
        )}
        <AppText>
          {earlierPass
            ? t("reviewEarlier", { date: date(earlierPass.passedAt) })
            : t("reviewNoPass")}
        </AppText>
        {earlierPass ? (
          <AppText selectable style={tw`text-sm text-slate-500`}>
            {t("reviewRevision", { revision: earlierPass.revision })}
          </AppText>
        ) : null}
      </View>
      <View style={tw`gap-2 border-t border-slate-200 pt-4`}>
        {invoice ? (
          <>
            <HeadingText selectable style={tw`text-base font-bold`}>
              {t("reviewInvoice", { reference: invoice.reference })}
            </HeadingText>
            <AppText>
              {t("reviewIssued", {
                date: date(invoice.createdAt),
                name: invoice.providerName,
              })}
            </AppText>
            <AppText>
              {t("reviewAmount", { amount: formatNumber(invoice.amountBdt) })}
            </AppText>
            <AppText selectable>
              {t("reviewRecipient", { phone: invoice.recipient })}
            </AppText>
            <AppText selectable style={tw`text-sm text-slate-500`}>
              {t("reviewRevision", { revision: invoice.courseRevision })}
            </AppText>
            {manual ? (
              <>
                {!invoice.enabled ? (
                  <AppText style={tw`text-sm leading-6 text-slate-600`}>
                    {t("reviewMatched")}
                  </AppText>
                ) : null}
                <View style={tw`items-start mt-1`}>
                  <AdminButton
                    label={t(
                      invoice.enabled ? "reviewDisable" : "reviewEnable",
                    )}
                    danger={invoice.enabled}
                    disabled={busy}
                    onPress={() => change(invoice)}
                    testID={`review-${item.badge}-change`}
                  />
                </View>
              </>
            ) : null}
          </>
        ) : (
          <AppText>{t("reviewNoInvoice")}</AppText>
        )}
      </View>
    </AdminPanel>
  );
}

export default function ProviderReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { generation } = useAdmin();
  return <ReviewScreen key={`${generation}/${id}`} id={id} />;
}

function ReviewScreen({ id }: { id: string }) {
  const { t, language } = useI18n();
  const { generation, user, isCurrentGeneration, reloadSession } = useAdmin();
  const router = useRouter();
  const client = useQueryClient();
  const review = useProviderReview(id);
  const provider = review.data;
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const refresh = async () => {
    const result = await review.refetch();
    if (isCurrentGeneration(generation) && !result.error) setError(null);
  };
  const change = async (invoice: BadgeInvoice) => {
    if (lock.current || !user || !isCurrentGeneration(generation)) return;
    lock.current = true;
    setSaving(true);
    try {
      await updateReviewedBadge(id, invoice);
      if (!isCurrentGeneration(generation)) return;
      await Promise.all([
        client.invalidateQueries({
          queryKey: [...queryKeys.admin(generation, user.id), "providers"],
        }),
        client.invalidateQueries({ queryKey: ["public", "providers"] }),
        client.invalidateQueries({
          predicate: (query) =>
            query.queryKey[0] === "provider" &&
            (query.queryKey[2] === id ||
              (query.queryKey[2] === "session" &&
                (query.state.data as { id?: string } | null)?.id === id)),
        }),
      ]);
    } catch (e) {
      if (!isCurrentGeneration(generation)) return;
      setError(e);
      if (e instanceof AdminApiError && e.status === 401) await reloadSession();
    } finally {
      lock.current = false;
      if (isCurrentGeneration(generation)) setSaving(false);
    }
  };
  return (
    <AdminPage>
      <View style={tw`items-start`}>
        <AdminButton
          label={t("reviewProviders")}
          secondary
          small
          onPress={() => router.navigate("/admin/providers")}
        />
      </View>
      {review.error ? (
        <ReviewError error={review.error} retry={() => void refresh()} />
      ) : !provider ? (
        <AdminLoading />
      ) : (
        <>
          <View style={tw`gap-2`}>
            <HeadingText
              accessibilityRole="header"
              style={tw`text-3xl font-bold`}
            >
              {provider.name}
            </HeadingText>
            <AppText selectable>
              {provider.phone} · {categoryLabel(provider.service, language)}
            </AppText>
          </View>
          {!provider.manualReview ? (
            <AdminNotice>
              <AppText>{t("reviewDemo")}</AppText>
            </AdminNotice>
          ) : null}
          {error ? (
            <ReviewError error={error} retry={() => void refresh()} />
          ) : null}
          {provider.badges.map((item) => (
            <BadgePanel
              key={item.badge}
              item={item}
              manual={provider.manualReview}
              busy={saving || !!error}
              change={(invoice) => void change(invoice)}
            />
          ))}
        </>
      )}
    </AdminPage>
  );
}
