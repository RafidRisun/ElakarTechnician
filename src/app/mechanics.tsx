import {
  Button,
  Header,
  HeadingText,
  Screen,
  AppText as Text,
} from "@/components/app-ui";
import { errorCode, ErrorNotice, Loading } from "@/components/feedback";
import { ProviderCard } from "@/components/provider-card";
import { useI18n } from "@/context/i18n-context";
import { categories, categoryLabel } from "@/data/app-data";
import { useClientReady } from "@/hooks/use-client-ready";
import { api, Point, PublicProvider } from "@/lib/api";
import { pointFromParams } from "@/lib/location";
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
        title={categoryLabel(service.name, language)}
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
          <ProviderCard key={provider.id} provider={provider} onCall={() => {
            void Linking.openURL("tel:" + provider.phone).catch(() => setError("call_unavailable"));
          }} />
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
