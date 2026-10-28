/**
 * Adapts the service/pin URL into guest search results, pagination and direct
 * phone contact. Invalid route input returns to service or map selection before loading.
 */
import {
  AppText,
  Button,
  Header,
  HeadingText,
  Screen,
  AppText as Text,
} from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { categories, categoryLabel } from "@/data/app-data";
import { Point } from "@/domain/location";
import { ProviderCard } from "@/features/discovery/provider-card";
import { useClientReady } from "@/hooks/use-client-ready";
import { pointFromParams } from "@/lib/location";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import tw from "twrnc";
import { useNearbyProviders } from "./use-nearby-providers";

export default function MechanicsScreen() {
  const { category, latitude, longitude } = useLocalSearchParams<{
    category?: string;
    latitude?: string;
    longitude?: string;
  }>();
  const service = categories.find((c) => c.name === category);
  // Treat URL coordinates as untrusted text. Validation rejects missing,
  // non-finite or out-of-range pins before enabling the public provider query.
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
  const {
    results,
    loading: busy,
    error: requestError,
    retry,
    loadMore: more,
  } = useNearbyProviders(service.name, searchAt);
  const [callError, setError] = useState<string | null>(null);
  const error = requestError ?? callError;
  return (
    <Screen scroll>
      <Header
        title={categoryLabel(service.name, language)}
        subtitle={t("nearbyTitle")}
      />
      <AppText style={tw`text-xs text-gray-500 mb-4`}>
        {t("mechanicsAvailable", { count: results?.items.length ?? 0 })}
      </AppText>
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
          onPress={() => {
            setError(null);
            retry();
          }}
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
          <ProviderCard
            key={provider.id}
            provider={provider}
            onCall={() => {
              void Linking.openURL("tel:" + provider.phone).catch(() =>
                setError("call_unavailable"),
              );
            }}
          />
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
