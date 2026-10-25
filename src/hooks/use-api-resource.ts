import { errorCode } from "@/components/feedback";
import { api } from "@/lib/api";
import { useCallback, useEffect, useState } from "react";

export function useApiResource<T>(path: string | null, scope = "") {
  const [revision, setRevision] = useState(0);
  const key = String(path) + ":" + scope + ":" + revision;
  const [result, setResult] = useState<{
    key: string;
    data: T | null;
    error: string | null;
  } | null>(null);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ key, data: null, error: errorCode(error) });
      });
    return () => controller.abort();
  }, [path, key]);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const setData = useCallback(
    (data: T) => setResult({ key, data, error: null }),
    [key],
  );
  return {
    data: result?.key === key ? result.data : null,
    error: result?.key === key ? result.error : null,
    loading: !!path && result?.key !== key,
    reload,
    setData,
  };
}
