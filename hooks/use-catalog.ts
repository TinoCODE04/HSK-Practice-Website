"use client";
import { useCallback, useEffect, useState } from "react";
export function useCatalog<T>(
  params: Record<string, string | number | undefined>,
  enabled = true,
) {
  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  const [result, setResult] = useState<{
      key: string;
      data: T | null;
      error: string;
      normalizedQuery?: string;
    }>({ key: "", data: null, error: "" }),
    [loading, setLoading] = useState(enabled),
    [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const abort = new AbortController();
    setLoading(true);
    fetch(`/api/catalog?${query}`, { signal: abort.signal })
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "读取失败");
        return {
          data: body.data as T,
          normalizedQuery:
            typeof body.normalizedQuery === "string"
              ? body.normalizedQuery
              : undefined,
        };
      })
      .then((d) => {
        if (!abort.signal.aborted) setResult({ key: query, ...d, error: "" });
      })
      .catch((e) => {
        if (!abort.signal.aborted)
          setResult({
            key: query,
            data: null,
            error: e instanceof Error ? e.message : "读取失败。",
          });
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [query, enabled, nonce]);
  return {
    data: enabled && result.key === query ? result.data : null,
    normalizedQuery:
      enabled && result.key === query ? result.normalizedQuery : undefined,
    loading: enabled && (loading || result.key !== query),
    error: result.key === query ? result.error : "",
    retry: useCallback(() => setNonce((n) => n + 1), []),
  };
}
