"use client";

import { useEffect, useState } from "react";
import {
  assessPasswordStrength,
  type PasswordStrength as Strength,
} from "@/lib/password-strength";

export function PasswordStrength({
  password,
  username,
  email,
}: {
  password: string;
  username: string;
  email: string;
}) {
  const [strength, setStrength] = useState<Strength | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setStrength(null);
    setFailed(false);
    if (!password) return;
    // Wait for a pause in typing; discard results for superseded inputs.
    const timer = setTimeout(() => {
      void assessPasswordStrength(password, username, email)
        .then((result) => {
          if (active) setStrength(result);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [password, username, email]);

  const label = !password
    ? "Not entered"
    : failed
      ? "Unavailable"
      : strength?.label || "Checking…";
  const hint = !password
    ? "Use 10+ characters. A longer phrase is even better."
    : failed
      ? "Strength check unavailable. Use a long, unique password."
      : strength?.hint || "Checking password strength on this device…";

  return (
    <div
      id="auth-password-strength"
      className="auth-password-strength"
      data-level={password ? strength?.level || 0 : 0}
    >
      <div className="auth-strength-heading">
        <span>Password strength</span>
        <span
          className="auth-strength-label"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {label}
        </span>
      </div>
      <div className="auth-strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            data-filled={Boolean(
              password && strength && segment <= strength.level,
            )}
          />
        ))}
      </div>
      <p className="auth-strength-hint">{hint}</p>
    </div>
  );
}
