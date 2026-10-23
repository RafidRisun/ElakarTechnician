import {
  Button,
  Header,
  HeadingText,
  Screen,
  AppText as Text,
} from "@/components/app-ui";
import { errorCode, ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { badgeDetails, categories } from "@/data/app-data";
import { useClientReady } from "@/hooks/use-client-ready";
import { api, photoUri, Point, PublicProvider } from "@/lib/api";
import { pointFromParams } from "@/lib/location";
import { Image } from "expo-image";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Linking, View } from "react-native";
import tw from "twrnc";

type Results = { items: PublicProvider[]; hasMore: boolean; page: number };
export default function MechanicsScreen() {
  const { category, latitude, longitude } = useLocalSearchParams<{
    category?: string;
    latitude?: string;
    longitude?: string;
  }>();
  const service = categories.find((c) => c.name === category);
  const searchAt = useMemo(
    () => pointFromParams(latitude, longitude),
    [latitude, longitude],
  );
  const ready = useClientReady();
  if (!ready)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!service) return <Redirect href="/hire" />;
  if (!searchAt)
    return (
      <Redirect
        href={{ pathname: "/location", params: { category: service.name } }}
      />
    );
  return (
    <MechanicsResults
      key={`${service.name}:${latitude}:${longitude}`}
      service={service}
      searchAt={searchAt}
    />
  );
}

function MechanicsResults({
  service,
  searchAt,
}: {
  service: (typeof categories)[number];
  searchAt: Point;
}) {
  const { t, language } = useI18n();
  const router = useRouter();
  const [results, setResults] = useState<Results | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();

    api<Results>(
      "/providers?service=" +
        encodeURIComponent(service.name) +
        "&latitude=" +
        searchAt.latitude +
        "&longitude=" +
        searchAt.longitude,
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) setResults(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorCode(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [searchAt, service, retry]);
  const more = async () => {
    if (!results) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api<Results>(
        "/providers?service=" +
          encodeURIComponent(service.name) +
          "&latitude=" +
          searchAt.latitude +
          "&longitude=" +
          searchAt.longitude +
          "&page=" +
          (results.page + 1),
      );
      setResults({
        ...data,
        items: [
          ...results.items,
          ...data.items.filter(
            (item) =>
              !results.items.some((previous) => previous.id === item.id),
          ),
        ],
      });
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen scroll>
      <Header
        title={language === "bn" ? service.labelBn : service.name}
        subtitle={t("nearbyTitle")}
      />
      <Button
        label={t("changeLocation")}
        variant="secondary"
        disabled={busy}
        onPress={() => {
          router.dismissTo({
            pathname: "/location",
            params: {
              category: service.name,
              latitude: searchAt.latitude,
              longitude: searchAt.longitude,
            },
          });
        }}
      />
      <ErrorNotice code={error} />
      {error && (
        <Button
          label={t("retry")}
          onPress={() =>
            results
              ? void more()
              : (setBusy(true),
                setError(null),
                setResults(null),
                setRetry((value) => value + 1))
          }
          disabled={busy}
        />
      )}
      {results?.items.length === 0 && (
        <View style={tw`mt-5 bg-gray-50 p-6 gap-3`}>
          <HeadingText style={tw`text-xl font-bold`}>
            {t("noProviders")}
          </HeadingText>
          <Text style={tw`text-gray-500 leading-6`}>
            {t("noProvidersDetail")}
          </Text>
          <Button
            label={t("yourService")}
            variant="secondary"
            onPress={() => router.replace("/hire")}
          />
        </View>
      )}
      <View style={tw`gap-4 mt-5`}>
        {results?.items.map((provider) => (
          <View key={provider.id} style={tw`border border-gray-200 p-5`}>
            <View style={tw`flex-row gap-4`}>
              {provider.photoUrl ? (
                <Image
                  source={{ uri: photoUri(provider.photoUrl) }}
                  style={tw`w-20 h-20`}
                  contentFit="cover"
                  accessibilityLabel={provider.name}
                />
              ) : (
                <View
                  style={tw`w-20 h-20 bg-gray-100 items-center justify-center`}
                >
                  <Text style={tw`text-2xl text-gray-600`}>
                    {provider.name.slice(0, 1)}
                  </Text>
                </View>
              )}
              <View style={tw`flex-1 gap-2`}>
                <HeadingText style={tw`text-xl font-bold`}>
                  {provider.name}
                </HeadingText>
                <Text style={tw`text-gray-600`}>{provider.area}</Text>
                <Text style={tw`text-xs text-gray-500`}>
                  {language === "bn" ? service.labelBn : service.name}
                </Text>
              </View>
            </View>
            <View style={tw`flex-row flex-wrap gap-2 my-4`}>
              {provider.badges.length ? (
                provider.badges.map((badge) => (
                  <Text
                    key={badge}
                    style={tw`text-xs bg-teal-50 text-teal-800 px-3 py-2`}
                  >
                    ✓{" "}
                    {language === "bn"
                      ? badgeDetails[badge].labelBn
                      : badgeDetails[badge].label}
                  </Text>
                ))
              ) : (
                <Text style={tw`text-xs text-gray-400`}>{t("noBadges")}</Text>
              )}
            </View>
            <Text selectable style={tw`text-gray-700 mb-3`}>
              {provider.phone}
            </Text>
            <Button
              label={t("callPerson", { name: provider.name })}
              onPress={() => {
                void Linking.openURL("tel:" + provider.phone).catch(() =>
                  setError("call_unavailable"),
                );
              }}
            />
          </View>
        ))}
      </View>
      {(busy || (!results && !error)) && <Loading />}
      {results?.hasMore && !error && (
        <View style={tw`mt-4`}>
          <Button
            label={t("loadMore")}
            disabled={busy}
            variant="secondary"
            onPress={() => void more()}
          />
        </View>
      )}
    </Screen>
  );
}
