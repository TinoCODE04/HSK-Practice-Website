"use client";
import { useEffect, useState } from "react";
import { normalizeUsername, validUsername } from "@/lib/account-policy";

type Status = "idle" | "invalid" | "checking" | "available" | "taken" | "error";
export function useUsernameAvailability(value: string, enabled: boolean) {
  const key = normalizeUsername(value);
  const [result, setResult] = useState<{ key: string; status: Status }>({
    key: "",
    status: "idle",
  });
  const status: Status =
    !enabled || !key
      ? "idle"
      : !validUsername(key)
        ? "invalid"
        : result.key === key
          ? result.status
          : "checking";
  useEffect(() => {
    if (!enabled || !key || !validUsername(key)) return;
    const controller = new AbortController();
    let cancelled = false;
    const timer = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch("/api/auth/is-username-available", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: key }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Availability unavailable");
        const data = await response.json();
        if (typeof data.available !== "boolean")
          throw new Error("Invalid response");
        if (!cancelled)
          setResult({ key, status: data.available ? "available" : "taken" });
      } catch {
        if (!cancelled) setResult({ key, status: "error" });
      } finally {
        clearTimeout(timeout);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, key]);
  const messages: Record<Status, string> = {
    idle: "3–24 characters: letters, numbers, _ or -.",
    invalid: "Use 3–24 letters, numbers, _ or -.",
    checking: "Checking username…",
    available: "Username available.",
    taken: "This username is taken.",
    error: "Can’t check right now. You can still try creating your account.",
  };
  return {
    status,
    message: messages[status],
    blocked: ["invalid", "checking", "taken"].includes(status),
    markTaken: () => setResult({ key, status: "taken" }),
  };
}
