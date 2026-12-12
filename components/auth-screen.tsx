"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  Check,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordStrength } from "@/components/password-strength";
import { authClient } from "@/lib/auth-client";
import { useUsernameAvailability } from "@/hooks/use-username-availability";
import {
  normalizeUsername,
  safeReturnPath,
  validateCredentials,
} from "@/lib/account-policy";

type Mode = "login" | "register" | "forgot" | "reset" | "verify";
type Config = { google: boolean; email: boolean; configured: boolean };
const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Incorrect username, email or password.",
  INVALID_USERNAME_OR_PASSWORD: "Incorrect username, email or password.",
  EMAIL_NOT_VERIFIED:
    "Verify your email to sign in. You can resend the link below.",
  USER_ALREADY_EXISTS:
    "This email is registered. Sign in or reset your password.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "This email is registered. Sign in or reset your password.",
  USERNAME_IS_ALREADY_TAKEN: "This username is taken.",
  USERNAME_IS_INVALID: "Please check your username.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters.",
  INVALID_TOKEN: "This link has expired. Request a new one.",
  TOO_MANY_REQUESTS: "Too many attempts. Please wait a minute.",
  AUTH_UNAVAILABLE: "Sign-in is unavailable. Please try again later.",
};
function errorText(
  error: { code?: string; status?: number } | null | undefined,
) {
  return error?.status === 429
    ? messages.TOO_MANY_REQUESTS
    : messages[error?.code || ""] || "Something went wrong. Please try again.";
}
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19">
      <path
        fill="#4285F4"
        d="M21.8 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.5a4.8 4.8 0 0 1-2 3.1v2.6h3.4c2-1.8 2.9-4.5 2.9-7.7Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.3-2.6c-.9.6-2.1 1-3.5 1a6 6 0 0 1-5.7-4.2H2.8v2.7A10.3 10.3 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.3 13.7a6.2 6.2 0 0 1 0-3.4V7.6H2.8a10 10 0 0 0 0 8.8l3.5-2.7Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.1c1.5 0 2.8.5 3.8 1.5L18.7 4A9.7 9.7 0 0 0 12 2a10.3 10.3 0 0 0-9.2 5.6l3.5 2.7A6 6 0 0 1 12 6.1Z"
      />
    </svg>
  );
}
export function AuthScreen({ initialMode = "login" }: { initialMode?: Mode }) {
  const router = useRouter(),
    params = useSearchParams();
  const [mode, setMode] = useState<Mode>(initialMode),
    [email, setEmail] = useState(""),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [config, setConfig] = useState<Config | null>(null),
    [configError, setConfigError] = useState(false),
    [cooldown, setCooldown] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const { data: session } = authClient.useSession();
  const next = safeReturnPath(params.get("next"));
  const register = mode === "register",
    login = mode === "login",
    token = params.get("token");
  const usernameCheck = useUsernameAvailability(
    name,
    register && !!config?.configured && config.email,
  );
  async function loadConfig() {
    try {
      setConfigError(false);
      const r = await fetch("/api/account/config", { cache: "no-store" });
      if (!r.ok) throw new Error();
      setConfig(await r.json());
    } catch {
      setConfigError(true);
    }
  }
  useEffect(() => {
    void loadConfig();
  }, []);
  useEffect(() => {
    if (session && ["login", "register"].includes(mode)) router.replace(next);
  }, [session, mode, router, next]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setInterval(
      () => setCooldown((n) => Math.max(0, n - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [cooldown]);
  const changeMode = (value: Mode) => {
    setMode(value);
    setError("");
    setNotice("");
    setPassword("");
    setConfirmation("");
    setVisible(false);
    requestAnimationFrame(() => heading.current?.focus());
  };
  const title = register
    ? "Create account"
    : mode === "forgot"
      ? "Forgot password?"
      : mode === "reset"
        ? "New password"
        : mode === "verify"
          ? "Check your email"
          : "Sign in";
  const description =
    mode === "forgot"
      ? "We’ll send you a reset link."
      : mode === "reset"
        ? "Choose a new password for your account."
        : "";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!config?.configured || !config.email) {
      setError("Email sign-in is unavailable. Try Google.");
      return;
    }
    if (register) {
      if (usernameCheck.blocked) return;
      const problem = validateCredentials(name, password, confirmation, "en");
      if (problem) {
        setError(problem);
        return;
      }
    }
    if (
      mode === "reset" &&
      (password.length < 10 || password !== confirmation)
    ) {
      setError(
        "Use at least 10 characters and make sure both passwords match.",
      );
      return;
    }
    if (mode === "reset" && !token) {
      setError("Request a new password reset link.");
      return;
    }
    setBusy(true);
    try {
      if (register) {
        const r = await authClient.signUp.email({
          name: name.trim(),
          username: normalizeUsername(name),
          email: email.trim(),
          password,
          callbackURL: `${window.location.origin}/verify-email`,
        });
        if (r.error?.code === "USERNAME_IS_ALREADY_TAKEN")
          usernameCheck.markTaken();
        else if (r.error) setError(errorText(r.error));
        else {
          setPassword("");
          setConfirmation("");
          setNotice("Check your inbox to verify your email, then sign in.");
          setCooldown(60);
        }
      } else if (login) {
        const credentials = {
          username: normalizeUsername(name),
          email: email.trim(),
          password,
          rememberMe: true,
        };
        const r = await authClient.signIn.email(credentials);
        if (r.error) setError(errorText(r.error));
        else {
          setPassword("");
          router.replace(next);
          router.refresh();
        }
      } else if (mode === "forgot") {
        const r = await authClient.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (r.error) setError(errorText(r.error));
        else {
          setNotice(
            "If an account exists, a reset link is on its way. Check your spam folder too.",
          );
          setCooldown(60);
        }
      } else if (mode === "reset") {
        const r = await authClient.resetPassword({
          token: token!,
          newPassword: password,
        });
        if (r.error) setError(errorText(r.error));
        else {
          changeMode("login");
          setNotice("Password updated. Sign in with your new password.");
        }
      }
    } catch {
      setError("Connection lost. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setBusy(true);
    setError("");
    try {
      const r = await authClient.signIn.social({
        provider: "google",
        callbackURL: next,
        errorCallbackURL: "/login?error=google",
      });
      if (r.error) {
        setError(errorText(r.error));
        setBusy(false);
      }
    } catch {
      setError("Could not connect to Google. Please try again.");
      setBusy(false);
    }
  }
  async function resend() {
    if (!email.trim()) {
      setError("Enter your email first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: `${window.location.origin}/verify-email`,
      });
      if (r.error) setError(errorText(r.error));
      else {
        setNotice("Verification requested. Check your inbox and spam folder.");
        setCooldown(60);
      }
    } catch {
      setError("Could not send the email. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main-content" className="auth-page" lang="en">
      <div className="auth-frame" data-mode={register ? "register" : "login"}>
        <section className="auth-form-side" aria-labelledby="auth-title">
          <div className="auth-mobile-brand">
            <BookOpen aria-hidden="true" />
            <span>HSK Study</span>
          </div>
          {(login || register) && (
            <div
              className="auth-mobile-tabs"
              role="group"
              aria-label="Sign in or create an account"
            >
              <button
                disabled={busy}
                aria-pressed={login}
                onClick={() => changeMode("login")}
              >
                Sign in
              </button>
              <button
                disabled={busy}
                aria-pressed={register}
                onClick={() => changeMode("register")}
              >
                Sign up
              </button>
            </div>
          )}
          <div className="auth-form-content">
            <h1 id="auth-title" ref={heading} tabIndex={-1}>
              {title}
            </h1>
            {description && <p className="auth-description">{description}</p>}
            {params.get("error") && !error && (
              <p className="auth-feedback error" role="alert">
                {mode === "reset" || mode === "verify"
                  ? "This link has expired. Request a new one."
                  : params.get("error") === "account_not_linked"
                    ? "Sign in with your email first, then link Google in Settings."
                    : "Google sign-in was not completed. Please try again."}
              </p>
            )}
            {!config && !configError && (
              <p className="auth-service-hint" role="status">
                Connecting…
              </p>
            )}
            {configError && (
              <div className="auth-feedback error" role="alert">
                Unable to connect.
                <button type="button" onClick={() => void loadConfig()}>
                  Retry
                </button>
              </div>
            )}
            {config && !config.configured && (
              <p className="auth-feedback error" role="alert">
                Sign-in is not available yet.
              </p>
            )}
            {error && (
              <p className="auth-feedback error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="auth-feedback success" role="status">
                <Check size={16} />
                {notice}
              </p>
            )}
            {mode === "verify" ? (
              <div className="auth-verification">
                <Mail size={36} />
                <p>
                  {params.has("error")
                    ? "This link has expired. Sign in to request another."
                    : "Follow the link in your verification email, then return to sign in."}
                </p>
                <Button onClick={() => changeMode("login")}>
                  Back to sign in
                  <ArrowRight size={16} />
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="auth-form" aria-busy={busy}>
                <fieldset disabled={busy}>
                  {(login || register) && (
                    <label htmlFor="auth-username">
                      Username
                      <span className="auth-input-wrap">
                        <UserRound />
                        <Input
                          id="auth-username"
                          aria-label="Username"
                          name="username"
                          autoComplete="username"
                          autoCapitalize="none"
                          spellCheck={false}
                          minLength={3}
                          maxLength={24}
                          required
                          value={name}
                          aria-invalid={
                            register &&
                            ["taken", "invalid"].includes(usernameCheck.status)
                              ? true
                              : undefined
                          }
                          onChange={(e) => setName(e.target.value)}
                          placeholder={
                            login ? "Enter your username" : "Choose a username"
                          }
                          aria-describedby={
                            register ? "username-help" : undefined
                          }
                        />
                      </span>
                      {register && (
                        <small
                          id="username-help"
                          role="status"
                          aria-live="polite"
                          data-status={usernameCheck.status}
                        >
                          {usernameCheck.message}
                        </small>
                      )}
                    </label>
                  )}
                  {mode !== "reset" && (
                    <label htmlFor="auth-email">
                      Email
                      <span className="auth-input-wrap">
                        <Mail />
                        <Input
                          id="auth-email"
                          aria-label="Email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          maxLength={254}
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                        />
                      </span>
                    </label>
                  )}
                  {mode !== "forgot" && (
                    <label htmlFor="auth-password">
                      {mode === "reset" ? "New password" : "Password"}
                      <span className="auth-input-wrap">
                        <LockKeyhole />
                        <Input
                          id="auth-password"
                          aria-label="Password"
                          name="password"
                          type={visible ? "text" : "password"}
                          autoComplete={
                            login ? "current-password" : "new-password"
                          }
                          minLength={login ? undefined : 10}
                          maxLength={128}
                          aria-describedby={
                            register || mode === "reset"
                              ? "auth-password-strength"
                              : undefined
                          }
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            login
                              ? "Enter your password"
                              : "At least 10 characters"
                          }
                        />
                        <button
                          type="button"
                          aria-label={
                            visible ? "Hide password" : "Show password"
                          }
                          aria-pressed={visible}
                          onClick={() => setVisible(!visible)}
                        >
                          {visible ? <EyeOff /> : <Eye />}
                        </button>
                      </span>
                    </label>
                  )}
                  {(register || mode === "reset") && (
                    <PasswordStrength
                      password={password}
                      username={name}
                      email={email}
                    />
                  )}
                  {(register || mode === "reset") && (
                    <label htmlFor="auth-confirm">
                      Confirm password
                      <span className="auth-input-wrap">
                        <LockKeyhole />
                        <Input
                          id="auth-confirm"
                          aria-label="Confirm password"
                          name="confirm-password"
                          type={visible ? "text" : "password"}
                          autoComplete="new-password"
                          maxLength={128}
                          required
                          value={confirmation}
                          onChange={(e) => setConfirmation(e.target.value)}
                          placeholder="Re-enter your password"
                        />
                      </span>
                    </label>
                  )}
                  {login && (
                    <div className="auth-form-options">
                      <button
                        type="button"
                        onClick={() => changeMode("forgot")}
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}
                  <Button
                    className="auth-submit"
                    type="submit"
                    disabled={
                      busy ||
                      !config?.configured ||
                      !config.email ||
                      (!login && cooldown > 0) ||
                      (register && usernameCheck.blocked) ||
                      (mode === "reset" && !token)
                    }
                  >
                    {busy ? <LoaderCircle className="auth-spinner" /> : null}
                    {register
                      ? "Create account"
                      : mode === "forgot"
                        ? "Send reset link"
                        : mode === "reset"
                          ? "Update password"
                          : "Sign in"}
                    {!busy && <ArrowRight size={17} />}
                  </Button>
                </fieldset>
              </form>
            )}
            {config && !config.email && mode !== "verify" && (
              <p className="auth-service-hint">
                Email sign-in is unavailable. Try Google.
              </p>
            )}
            {["login", "register"].includes(mode) && (
              <>
                <div className="auth-divider">
                  <span>or</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="auth-google"
                  onClick={() => void google()}
                  disabled={busy || !config?.google || !config.configured}
                >
                  <GoogleMark />
                  Continue with Google
                </Button>
                {config && !config.google && (
                  <p className="auth-service-hint">
                    Google sign-in is unavailable.
                  </p>
                )}
              </>
            )}
            {login &&
              config?.email &&
              error === messages.EMAIL_NOT_VERIFIED && (
                <button
                  className="auth-resend"
                  type="button"
                  disabled={busy || cooldown > 0}
                  onClick={() => void resend()}
                >
                  {cooldown
                    ? `Resend in ${cooldown}s`
                    : "Resend verification email"}
                </button>
              )}
            {!login && !register && (
              <p className="auth-bottom-link">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => changeMode("login")}
                >
                  Back to sign in
                </button>
              </p>
            )}
          </div>
        </section>
        <aside className="auth-story" aria-label="HSK Study">
          <div className="auth-story-inner">
            <div className="auth-emblem" aria-label="HSK Study logo" role="img">
              <svg
                className="auth-emblem-book"
                viewBox="0 0 120 100"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M60 23C46 12 27 11 10 17V78C28 72 46 74 60 84C74 74 92 72 110 78V17C93 11 74 12 60 23Z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M60 23V84" stroke="currentColor" strokeWidth="2.2" />
                <path
                  className="auth-emblem-sheet"
                  d="M60 23C74 12 93 11 110 17V78C92 72 74 74 60 84Z"
                  fill="var(--auth-green)"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="auth-emblem-wordmark">
                HSK<span>STUDY</span>
              </span>
            </div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => changeMode(register ? "login" : "register")}
              className="auth-switch-button"
            >
              {register ? "Sign in" : "Create account"}
              <ArrowRight size={16} />
            </Button>
          </div>
        </aside>
      </div>
    </main>
  );
}
