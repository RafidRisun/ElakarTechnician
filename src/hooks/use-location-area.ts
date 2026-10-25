import { useEffect, useMemo, useState } from "react";

import { Language } from "@/i18n/translations";
import { api, Point } from "@/lib/api";

export function useLocationArea(point: Point | null, language: Language) {
  const [attempt, setAttempt] = useState(0);
  const latitude = point?.latitude;
  const longitude = point?.longitude;
  const request = useMemo(
    () =>
      latitude === undefined || longitude === undefined
        ? null
        : { latitude, longitude, language, attempt },
    [latitude, longitude, language, attempt],
  );
  const [result, setResult] = useState<{
    request: typeof request;
    area: string;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    // Coalesce pin movement; place-search typing still never issues requests.
    const timer = setTimeout(() => {
      void api<{ name: string }[]>(
        `/geocode?latitude=${request.latitude}&longitude=${request.longitude}&language=${request.language}`,
        { signal: controller.signal },
      )
        .then((places) => {
          // Keep the actual pin: reverse results may describe a nearby OSM feature.
          const area = (places[0]?.name ?? "").trim().slice(0, 160).trimEnd();
          if (!controller.signal.aborted)
            setResult({ request, area, failed: area.length < 2 });
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setResult({ request, area: "", failed: true });
        });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request]);

  // Never enable Continue with an area belonging to a previous pin/language/retry.
  const current = request && result?.request === request ? result : null;
  return {
    area: current && !current.failed ? current.area : "",
    loading: !!request && !current,
    failed: current?.failed ?? false,
    retry: () => setAttempt((value) => value + 1),
  };
}
