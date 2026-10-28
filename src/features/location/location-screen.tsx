/**
 * Guest location route validates the service and restores an optional URL pin.
 * The bottom action passes the selected coordinates to the existing /mechanics results route.
 */
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";

import { Screen } from "@/components/app-ui";
import { Loading } from "@/components/feedback";
import LocationPicker from "@/features/location/location-picker";
import { useI18n } from "@/context/i18n-context";
import { categories, categoryLabel } from "@/data/app-data";
import { useClientReady } from "@/hooks/use-client-ready";
import { Point } from "@/domain/location";
import { pointFromParams } from "@/lib/location";

export default function LocationScreen() {
  const params = useLocalSearchParams<{
    category?: string;
    latitude?: string;
    longitude?: string;
  }>();
  const router = useRouter();
  const { language, t } = useI18n();
  const service = categories.find((item) => item.name === params.category);
  const [point, setPoint] = useState<Point | null>(() =>
    pointFromParams(params.latitude, params.longitude),
  );

  const ready = useClientReady();
  if (!ready)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!service) return <Redirect href="/hire" />;

  return (
    <LocationPicker
      fullScreen
      continueLabel={t("findCategory", {
        category: categoryLabel(service.name, language),
      })}
      value={point}
      onChange={setPoint}
      onContinue={(selected) =>
        router.push({
          pathname: "/mechanics",
          params: {
            category: service.name,
            latitude: selected.latitude,
            longitude: selected.longitude,
          },
        })
      }
    />
  );
}
