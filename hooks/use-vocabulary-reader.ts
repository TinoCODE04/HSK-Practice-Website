"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createVocabularyCache } from "@/lib/vocabulary-cache";
import type { Vocabulary } from "@/lib/types";

const words = createVocabularyCache(async (id) => {
  const response = await fetch(
    `/api/catalog?${new URLSearchParams({ type: "vocabulary", id })}`,
  );
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "暂时无法读取词汇，请重试。");
  return body.data as Vocabulary;
});

export function preloadVocabulary(ids: (string | undefined)[]) {
  for (const id of ids)
    if (id)
      void words.load(id).catch(() => {
        // Speculative failures are retried by the actual navigation request.
      });
}

export function useVocabularyReader(id: string) {
  const [result, setResult] = useState<{
    id: string;
    data: Vocabulary | null;
    error: string;
  }>({ id: "", data: null, error: "" });
  const [nonce, setNonce] = useState(0);
  const previous = useRef<Vocabulary | null>(null);
  const exact = words.peek(id) ?? (result.id === id ? result.data : null);
  const error = result.id === id ? result.error : "";
  useLayoutEffect(() => {
    if (!id) previous.current = null;
    else if (exact) previous.current = exact;
  }, [id, exact]);
  useEffect(() => {
    if (!id) return;
    const cached = words.peek(id);
    if (cached) {
      // A preload can finish between render and this effect. Publish that hit
      // too, otherwise the just-rendered loading state would never be notified.
      setResult((previous) =>
        previous.id === id && previous.data === cached && !previous.error
          ? previous
          : { id, data: cached, error: "" },
      );
      return;
    }
    let active = true;
    void words.load(id).then(
      (data) => {
        if (active) setResult({ id, data, error: "" });
      },
      (reason) => {
        if (active)
          setResult({
            id,
            data: null,
            error:
              reason instanceof Error
                ? reason.message
                : "暂时无法读取词汇，请重试。",
          });
      },
    );
    return () => {
      active = false;
    };
  }, [id, nonce]);
  const retry = useCallback(() => {
    setResult({ id: "", data: null, error: "" });
    setNonce((value) => value + 1);
  }, []);
  return {
    data: id ? (exact ?? previous.current) : null,
    loading: !!id && !exact && !error,
    error,
    retry,
  };
}
