"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CircleAlert,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  Mail,
  Upload,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { normalizeUsername, validUsername } from "@/lib/account-policy";
import {
  AvatarPreparationError,
  MAX_AVATAR_SOURCE_BYTES,
  prepareAvatarUpload,
} from "@/lib/avatar-client";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { UserAvatar } from "./user-avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "./ui/dialog";

type Feedback = { kind: "error" | "success" | "info"; text: string };
type Capabilities = {
  credential: boolean;
  googleLinked: boolean;
  googleAccountId?: string;
  googleEnabled: boolean;
  emailEnabled: boolean;
};
type Action =
  | "avatar"
  | "remove-avatar"
  | "avatar-cleanup"
  | "username"
  | "email"
  | "password"
  | "setup-password"
  | "google"
  | "unlink-google";

function ProfileFeedback({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  const Icon =
    feedback.kind === "error"
      ? CircleAlert
      : feedback.kind === "success"
        ? Check
        : Info;
  return (
    <Alert
      variant={feedback.kind === "error" ? "destructive" : "default"}
      className="profile-feedback"
      data-kind={feedback.kind}
      role={feedback.kind === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" />
      <AlertDescription>{feedback.text}</AlertDescription>
    </Alert>
  );
}

function accountError(
  error: { code?: string; message?: string },
  fallback: string,
) {
  switch (error.code) {
    case "USERNAME_IS_ALREADY_TAKEN":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS":
      return "用户名或邮箱已被使用，请换一个再试。";
    case "USERNAME_IS_INVALID":
    case "USERNAME_TOO_SHORT":
    case "USERNAME_TOO_LONG":
    case "INVALID_USERNAME":
      return "用户名需为 3–24 个汉字、字母、数字、下划线或短横线。";
    case "INVALID_PASSWORD":
    case "INVALID_CURRENT_PASSWORD":
      return "当前密码不正确，请检查后重试。";
    case "PASSWORD_TOO_SHORT":
    case "PASSWORD_TOO_LONG":
      return "新密码需为 10–128 个字符。";
    case "EMAIL_IS_THE_SAME":
      return "请填写与当前邮箱不同的新邮箱。";
    case "INVALID_EMAIL":
      return "请填写有效的邮箱地址。";
    case "TOO_MANY_REQUESTS":
      return "操作过于频繁，请稍后再试。";
    case "UNAUTHORIZED":
    case "SESSION_EXPIRED":
      return "登录已过期，请重新登录后再试。";
    case "SESSION_NOT_FRESH":
      return "请先重新登录，再修改邮箱或密码。";
    case "SET_PASSWORD_FIRST":
    case "FAILED_TO_UNLINK_LAST_ACCOUNT":
      return "请先设置账号密码并验证邮箱，再解除 Google 绑定。";
    case "EMAIL_SIGN_IN_UNAVAILABLE":
      return "邮箱密码登录暂不可用，请恢复后再解除绑定。";
    case "ACCOUNT_NOT_FOUND":
      return "绑定状态已改变，请刷新账号信息后重试。";
    default:
      return fallback;
  }
}

export function AccountProfile() {
  const {
    data: session,
    refetch,
    error: sessionError,
  } = authClient.useSession();
  const user = session?.user;
  const currentUsername =
    user?.displayUsername || user?.username || user?.name || "";
  const [username, setUsername] = useState(currentUsername);
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [capabilityLoading, setCapabilityLoading] = useState(true);
  const [capabilityError, setCapabilityError] = useState("");
  const [busy, setBusy] = useState<Action | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [savedAvatar, setSavedAvatar] = useState<string | null | undefined>(
    undefined,
  );
  const [avatarFeedback, setAvatarFeedback] = useState<Feedback | null>(null);
  const [avatarCleanupPending, setAvatarCleanupPending] = useState(false);
  const [usernameFeedback, setUsernameFeedback] = useState<Feedback | null>(
    null,
  );
  const [emailFeedback, setEmailFeedback] = useState<Feedback | null>(null);
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(
    null,
  );
  const [googleFeedback, setGoogleFeedback] = useState<Feedback | null>(null);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [unlinkPassword, setUnlinkPassword] = useState("");
  const [unlinkFeedback, setUnlinkFeedback] = useState<Feedback | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const requestVersion = useRef(0);
  const handledEmailCallback = useRef(false);
  const disabled = capabilityLoading || !capabilities || busy !== null || !user;
  const currentAvatar = savedAvatar === undefined ? user?.image : savedAvatar;

  const loadCapabilities = useCallback(async () => {
    const version = ++requestVersion.current;
    setCapabilityLoading(true);
    setCapabilityError("");
    try {
      const [accounts, configResponse] = await Promise.all([
        authClient.listAccounts(),
        fetch("/api/account/config", { cache: "no-store" }),
      ]);
      if (accounts.error || !accounts.data || !configResponse.ok)
        throw new Error("capabilities");
      const config: { google?: boolean; email?: boolean } =
        await configResponse.json();
      if (version !== requestVersion.current) return;
      setCapabilities({
        credential: accounts.data.some(
          (account) => account.providerId === "credential",
        ),
        googleLinked: accounts.data.some(
          (account) => account.providerId === "google",
        ),
        googleAccountId: accounts.data.find(
          (account) => account.providerId === "google",
        )?.id,
        googleEnabled: config.google === true,
        emailEnabled: config.email === true,
      });
    } catch {
      if (version !== requestVersion.current) return;
      setCapabilities(null);
      setCapabilityError("暂时无法读取账号信息，请检查网络后重试。");
    } finally {
      if (version === requestVersion.current) setCapabilityLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCapabilities();
    return () => {
      requestVersion.current += 1;
    };
  }, [loadCapabilities]);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [avatarFile]);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (
      handledEmailCallback.current ||
      (query.get("email") !== "updated" && query.get("error") !== "google")
    )
      return;
    handledEmailCallback.current = true;
    if (query.get("error") === "google") {
      setGoogleFeedback({
        kind: "error",
        text: "Google 绑定未完成，请重新登录后再试。",
      });
      return;
    }
    setEmailFeedback(
      query.has("error")
        ? {
            kind: "error",
            text: "邮箱验证链接已失效或无法使用。当前邮箱以页面显示为准，请重新提交更换邮箱申请。",
          }
        : {
            kind: "info",
            text: "验证链接已处理，请核对当前邮箱；如未更新，请继续到新邮箱完成验证。",
          },
    );
    void refetch({ query: { disableCookieCache: true } });
  }, [refetch]);

  async function refreshSession() {
    try {
      await refetch({ query: { disableCookieCache: true } });
      return "";
    } catch {
      return " 页面信息暂未刷新，请刷新页面查看最新资料。";
    }
  }

  function chooseAvatar(file?: File) {
    if (!file || disabled) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setAvatarFeedback({
        kind: "error",
        text: "请选择 JPG、PNG 或 WebP 图片。",
      });
      return;
    }
    if (file.size > MAX_AVATAR_SOURCE_BYTES) {
      setAvatarFeedback({
        kind: "error",
        text: "图片不能超过 10 MB，请压缩后重试。",
      });
      return;
    }
    setAvatarFile(file);
    setAvatarFeedback(null);
  }

  async function saveAvatar(remove = false) {
    if (disabled || (!remove && !avatarFile)) return;
    setBusy(remove ? "remove-avatar" : "avatar");
    setAvatarFeedback(null);
    try {
      const form = new FormData();
      if (avatarFile && !remove)
        form.set("avatar", await prepareAvatarUpload(avatarFile));
      const response = await fetch("/api/account/avatar", {
        method: remove ? "DELETE" : "POST",
        ...(remove ? {} : { body: form }),
      });
      const result: {
        image?: string | null;
        error?: string;
        warning?: string;
      } = await response.json();
      if (!response.ok) {
        setAvatarFeedback({
          kind: "error",
          text: result.error || "头像未能保存，请重试。",
        });
        return;
      }
      if (remove ? result.image !== null : typeof result.image !== "string")
        throw new Error("avatar response");
      setSavedAvatar(result.image);
      setAvatarCleanupPending(Boolean(result.warning));
      setAvatarFile(null);
      setAvatarFeedback({
        kind: "success",
        text:
          (remove ? "头像已移除。" : "头像已更新。") +
          (result.warning || "") +
          (await refreshSession()),
      });
    } catch (error) {
      setAvatarFeedback({
        kind: "error",
        text:
          error instanceof AvatarPreparationError
            ? error.message
            : "连接失败，头像未能确认保存，请重试。",
      });
    } finally {
      setBusy(null);
    }
  }

  async function retryAvatarCleanup() {
    if (disabled) return;
    setBusy("avatar-cleanup");
    try {
      const response = await fetch("/api/account/avatar", { method: "PATCH" });
      const result = await response.json();
      if (!response.ok) throw new Error("cleanup failed");
      setAvatarCleanupPending(!result.cleaned);
      setAvatarFeedback({
        kind: result.cleaned ? "success" : "error",
        text: result.cleaned
          ? "未完成的上传文件已清理。"
          : "暂时无法清理未完成的上传文件，请稍后重试。",
      });
    } catch {
      setAvatarFeedback({ kind: "error", text: "清理未完成，请稍后重试。" });
    } finally {
      setBusy(null);
    }
  }

  async function saveUsername(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setUsernameFeedback(null);
    if (!validUsername(username)) {
      setUsernameFeedback({
        kind: "error",
        text: "用户名需为 3–24 个汉字、字母、数字、下划线或短横线。",
      });
      return;
    }
    setBusy("username");
    try {
      const result = await authClient.updateUser({
        username: normalizeUsername(username),
        name: username.trim(),
        displayUsername: username.trim(),
      });
      if (result.error) {
        setUsernameFeedback({
          kind: "error",
          text: accountError(result.error, "用户名未能保存，请稍后重试。"),
        });
        return;
      }
      setUsername(username.trim());
      setUsernameFeedback({
        kind: "success",
        text:
          "用户名已更新，下次登录可使用新用户名。" + (await refreshSession()),
      });
    } catch {
      setUsernameFeedback({
        kind: "error",
        text: "连接失败，请重试。已填写的内容仍保留在这里。",
      });
    } finally {
      setBusy(null);
    }
  }

  async function changeEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !capabilities?.emailEnabled) return;
    setEmailFeedback(null);
    if (newEmail.trim().toLowerCase() === user?.email.toLowerCase()) {
      setEmailFeedback({
        kind: "error",
        text: "请填写与当前邮箱不同的新邮箱。",
      });
      return;
    }
    setBusy("email");
    try {
      const result = await authClient.changeEmail({
        newEmail: newEmail.trim(),
        callbackURL: `${window.location.origin}/account?email=updated`,
      });
      if (result.error) {
        setEmailFeedback({
          kind: "error",
          text: accountError(result.error, "更换邮箱请求未完成，请稍后重试。"),
        });
        return;
      }
      setEmailFeedback({
        kind: "info",
        text:
          "更换邮箱申请已提交。请查看当前邮箱确认此次更换，再到新邮箱完成验证；两步完成后邮箱才会更新。若未收到邮件，可稍后再次申请。" +
          (await refreshSession()),
      });
    } catch {
      setEmailFeedback({
        kind: "error",
        text: "连接失败，邮件发送状态无法确认，请稍后重试。",
      });
    } finally {
      setBusy(null);
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !capabilities?.credential) return;
    setPasswordFeedback(null);
    if (newPassword.length < 10 || newPassword.length > 128) {
      setPasswordFeedback({
        kind: "error",
        text: "新密码需为 10–128 个字符。",
      });
      return;
    }
    if (newPassword !== confirmation) {
      setPasswordFeedback({ kind: "error", text: "两次输入的新密码不一致。" });
      return;
    }
    setBusy("password");
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (result.error) {
        setPasswordFeedback({
          kind: "error",
          text: accountError(
            result.error,
            "密码未能更新，请检查当前密码后重试。",
          ),
        });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmation("");
      setShowPasswords(false);
      setPasswordFeedback({
        kind: "success",
        text: "密码已更新，其他设备上的登录已退出。" + (await refreshSession()),
      });
    } catch {
      setPasswordFeedback({
        kind: "error",
        text: "连接失败，密码更新状态无法确认，请稍后重试。",
      });
    } finally {
      setBusy(null);
    }
  }

  async function setupPassword() {
    if (
      disabled ||
      !user ||
      capabilities?.credential ||
      !capabilities?.emailEnabled
    )
      return;
    setBusy("setup-password");
    setPasswordFeedback(null);
    try {
      const result = await authClient.requestPasswordReset({
        email: user.email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setPasswordFeedback(
        result.error
          ? {
              kind: "error",
              text: accountError(
                result.error,
                "设置密码邮件未能发送，请稍后重试。",
              ),
            }
          : {
              kind: "info",
              text: "设置密码申请已提交，请检查当前邮箱，通过邮件中的链接为账号设置密码。",
            },
      );
    } catch {
      setPasswordFeedback({
        kind: "error",
        text: "连接失败，邮件发送状态无法确认，请稍后重试。",
      });
    } finally {
      setBusy(null);
    }
  }

  async function unlinkGoogle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      disabled ||
      !capabilities?.googleAccountId ||
      !capabilities.credential ||
      !capabilities.emailEnabled ||
      !user?.emailVerified
    )
      return;
    setBusy("unlink-google");
    setUnlinkFeedback(null);
    try {
      const response = await fetch("/api/auth/unlink-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: capabilities.googleAccountId,
          password: unlinkPassword,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setUnlinkFeedback({
          kind: "error",
          text:
            data.code === "SESSION_NOT_FRESH"
              ? "请重新登录后再解除绑定。"
              : accountError(data, "解除绑定失败，请重试。"),
        });
        return;
      }
      setUnlinkOpen(false);
      setUnlinkPassword("");
      setCapabilities((old) =>
        old ? { ...old, googleLinked: false, googleAccountId: undefined } : old,
      );
      setGoogleFeedback({
        kind: "success",
        text: "已解除 Google 绑定。请使用用户名、邮箱和 HSK 账号密码登录，学习记录继续保留。",
      });
      await loadCapabilities();
    } catch {
      setUnlinkFeedback({
        kind: "error",
        text: "连接失败，无法确认解除结果，请重试或刷新账号信息。",
      });
    } finally {
      setUnlinkPassword("");
      setBusy(null);
    }
  }

  async function linkGoogle() {
    if (disabled || capabilities?.googleLinked || !capabilities?.googleEnabled)
      return;
    setBusy("google");
    setGoogleFeedback(null);
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/account",
        errorCallbackURL: "/account?error=google",
      });
      if (result.error) {
        setGoogleFeedback({
          kind: "error",
          text: accountError(result.error, "绑定未完成，请重新登录后再试。"),
        });
        setBusy(null);
      }
    } catch {
      setGoogleFeedback({ kind: "error", text: "连接失败，请重试。" });
      setBusy(null);
    }
  }

  return (
    <div className="profile-page">
      <header className="profile-heading">
        <h1>个人资料</h1>
        <p>管理你的头像、登录信息和账号安全。</p>
      </header>

      <section className="profile-summary" aria-label="当前账号">
        <UserAvatar image={currentAvatar} className="profile-summary-avatar" />
        <div>
          <p className="profile-summary-name">
            {currentUsername || "我的账号"}
          </p>
          <p className="profile-summary-email">{user?.email}</p>
        </div>
      </section>

      {capabilityLoading ? (
        <p className="profile-loading" role="status">
          <LoaderCircle className="auth-spinner" aria-hidden="true" />
          正在读取账号信息…
        </p>
      ) : null}
      {capabilityError ? (
        <div className="profile-capability-error">
          <ProfileFeedback
            feedback={{ kind: "error", text: capabilityError }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadCapabilities()}
          >
            重新读取
          </Button>
        </div>
      ) : null}
      {sessionError ? (
        <div className="profile-capability-error">
          <ProfileFeedback
            feedback={{
              kind: "error",
              text: "当前资料暂未刷新，请检查网络后重新读取。",
            }}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() =>
              void refetch({ query: { disableCookieCache: true } })
            }
          >
            刷新资料
          </Button>
        </div>
      ) : null}

      <section
        className="profile-section"
        aria-labelledby="profile-avatar-title"
      >
        <div className="profile-section-heading">
          <h2 id="profile-avatar-title">头像</h2>
          <p>选择一张图片，让账号更容易辨认。</p>
        </div>
        <div className="profile-section-body">
          <div className="profile-avatar-editor">
            <UserAvatar
              image={avatarPreview || currentAvatar}
              className="profile-edit-avatar"
            />
            <div className="profile-avatar-controls">
              <div className="profile-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload data-icon="inline-start" />
                  {avatarFile ? "重新选择" : "选择图片"}
                </Button>
                {avatarFile ? (
                  <Button
                    type="button"
                    disabled={disabled}
                    onClick={() => void saveAvatar()}
                  >
                    {busy === "avatar" ? "正在上传…" : "保存头像"}
                  </Button>
                ) : null}
                {avatarFile ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => {
                      setAvatarFile(null);
                      setAvatarFeedback(null);
                    }}
                  >
                    取消选择
                  </Button>
                ) : currentAvatar ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => void saveAvatar(true)}
                  >
                    {busy === "remove-avatar" ? "正在移除…" : "移除头像"}
                  </Button>
                ) : null}
              </div>
              <p className="profile-hint" id="profile-avatar-hint">
                支持 JPG、PNG、WebP，原图最大 10
                MB。自动裁剪压缩，仅保存小头像。
              </p>
              {avatarFile ? (
                <p className="profile-file-name">待保存：{avatarFile.name}</p>
              ) : null}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              disabled={disabled}
              aria-label="选择头像图片"
              aria-describedby="profile-avatar-hint"
              onChange={(event) => {
                chooseAvatar(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
          <ProfileFeedback feedback={avatarFeedback} />
          {avatarCleanupPending && (
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={() => void retryAvatarCleanup()}
            >
              {busy === "avatar-cleanup" ? "正在清理…" : "重试清理失败上传"}
            </Button>
          )}
        </div>
      </section>

      <section
        className="profile-section"
        aria-labelledby="profile-username-title"
      >
        <div className="profile-section-heading">
          <h2 id="profile-username-title">用户名</h2>
          <p>用于登录和账号展示。修改后，学习记录仍保留在当前账号。</p>
        </div>
        <form
          className="profile-form profile-section-body"
          onSubmit={saveUsername}
        >
          <fieldset disabled={disabled}>
            <label htmlFor="profile-username">用户名</label>
            <Input
              id="profile-username"
              name="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
              aria-describedby="profile-username-hint"
            />
            <p className="profile-hint" id="profile-username-hint">
              3–24 个汉字、字母、数字、下划线或短横线。
            </p>
            <div className="profile-actions">
              <Button
                type="submit"
                disabled={disabled || username.trim() === currentUsername}
              >
                {busy === "username" ? "正在保存…" : "保存用户名"}
              </Button>
            </div>
          </fieldset>
          <ProfileFeedback feedback={usernameFeedback} />
        </form>
      </section>

      <section
        className="profile-section"
        aria-labelledby="profile-email-title"
      >
        <div className="profile-section-heading">
          <h2 id="profile-email-title">邮箱</h2>
          <p>接收账号验证和密码重置邮件。</p>
        </div>
        <form
          className="profile-form profile-section-body"
          onSubmit={changeEmail}
        >
          <p className="profile-current-email">
            <Mail aria-hidden="true" />
            <span>
              当前邮箱<strong>{user?.email}</strong>
            </span>
          </p>
          <fieldset disabled={disabled || !capabilities?.emailEnabled}>
            <label htmlFor="profile-email">新邮箱</label>
            <Input
              id="profile-email"
              name="email"
              type="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              autoComplete="email"
              placeholder="请输入新邮箱"
              maxLength={254}
              required
              aria-describedby="profile-email-hint"
            />
            <p className="profile-hint" id="profile-email-hint">
              先在当前邮箱确认更换，再到新邮箱完成验证。在此之前，登录邮箱保持不变。
            </p>
            <div className="profile-actions">
              <Button type="submit" disabled={disabled || !newEmail.trim()}>
                {busy === "email" ? "正在发送…" : "发送更换确认邮件"}
              </Button>
            </div>
          </fieldset>
          {capabilities && !capabilities.emailEnabled && (
            <p className="profile-hint">
              邮件服务暂未启用，配置后即可更换邮箱。
            </p>
          )}
          <ProfileFeedback feedback={emailFeedback} />
        </form>
      </section>

      <section
        className="profile-section"
        aria-labelledby="profile-password-title"
      >
        <div className="profile-section-heading">
          <h2 id="profile-password-title">密码</h2>
          <p>设置 HSK 账号密码，保护你的学习记录。</p>
        </div>
        {capabilities?.credential ? (
          <form
            className="profile-form profile-section-body"
            onSubmit={changePassword}
          >
            <fieldset disabled={disabled}>
              <div className="profile-password-label">
                <label htmlFor="profile-current-password">当前密码</label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={showPasswords}
                  onClick={() => setShowPasswords(!showPasswords)}
                >
                  {showPasswords ? (
                    <EyeOff data-icon="inline-start" />
                  ) : (
                    <Eye data-icon="inline-start" />
                  )}
                  {showPasswords ? "隐藏密码" : "显示密码"}
                </Button>
              </div>
              <Input
                id="profile-current-password"
                name="currentPassword"
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <label htmlFor="profile-new-password">新密码</label>
              <Input
                id="profile-new-password"
                name="newPassword"
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
                aria-describedby="profile-password-hint"
              />
              <label htmlFor="profile-confirm-password">确认新密码</label>
              <Input
                id="profile-confirm-password"
                name="confirmPassword"
                type={showPasswords ? "text" : "password"}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
              />
              <p className="profile-hint" id="profile-password-hint">
                10–128 个字符。更新后，其他设备需要重新登录。
              </p>
              <div className="profile-actions">
                <Button type="submit" disabled={disabled}>
                  {busy === "password" ? "正在更新…" : "更新密码"}
                </Button>
              </div>
            </fieldset>
            <ProfileFeedback feedback={passwordFeedback} />
          </form>
        ) : capabilities ? (
          <div className="profile-section-body profile-password-setup">
            <p>
              你尚未设置账号密码。可通过当前邮箱中的验证链接设置，之后也能使用邮箱和密码登录。
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !capabilities.emailEnabled}
              onClick={() => void setupPassword()}
            >
              {busy === "setup-password" ? "正在发送…" : "发送设置密码邮件"}
            </Button>
            {!capabilities.emailEnabled && (
              <p className="profile-hint">
                邮件服务暂未启用，配置后可发送设置密码邮件。
              </p>
            )}
            <ProfileFeedback feedback={passwordFeedback} />
          </div>
        ) : (
          <p className="profile-section-body profile-hint">
            读取账号信息后，可管理登录密码。
          </p>
        )}
      </section>

      {capabilities &&
      (capabilities.googleEnabled ||
        capabilities.googleLinked ||
        googleFeedback) ? (
        <section
          className="profile-section"
          aria-labelledby="profile-google-title"
        >
          <div className="profile-section-heading">
            <h2 id="profile-google-title">关联账号</h2>
            <p>关联后可使用 Google 登录同一账号。</p>
          </div>
          <div className="profile-section-body profile-google">
            <div className="profile-google-row">
              <span className="profile-google-name">Google</span>
              <Button
                type="button"
                variant="outline"
                disabled={
                  disabled ||
                  capabilities.googleLinked ||
                  !capabilities.googleEnabled
                }
                onClick={() => void linkGoogle()}
              >
                {capabilities.googleLinked ? (
                  <>
                    <Check data-icon="inline-start" />
                    已绑定 Google
                  </>
                ) : busy === "google" ? (
                  "正在连接…"
                ) : (
                  "绑定 Google 账号"
                )}
              </Button>
              {capabilities.googleLinked && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    disabled ||
                    !capabilities.credential ||
                    !capabilities.emailEnabled ||
                    !user?.emailVerified
                  }
                  onClick={() => {
                    setUnlinkPassword("");
                    setUnlinkFeedback(null);
                    setUnlinkOpen(true);
                  }}
                >
                  解除绑定
                </Button>
              )}
            </div>
            {capabilities.googleLinked &&
              (!capabilities.credential ? (
                <p className="profile-unlink-hint">
                  当前尚未设置 HSK 账号密码。
                  <a href="#profile-password-title">先设置密码</a>
                  ，完成后刷新账号信息即可解除绑定。
                </p>
              ) : !capabilities.emailEnabled ? (
                <p className="profile-unlink-hint">
                  邮箱密码登录暂不可用，恢复后才能解除绑定。
                </p>
              ) : !user?.emailVerified ? (
                <p className="profile-unlink-hint">
                  请先完成当前邮箱验证，再解除绑定。
                </p>
              ) : null)}
            <Dialog
              open={unlinkOpen}
              onOpenChange={(open) => {
                if (busy === "unlink-google") return;
                setUnlinkOpen(open);
                if (!open) {
                  setUnlinkPassword("");
                  setUnlinkFeedback(null);
                }
              }}
            >
              <DialogContent className="profile-unlink-dialog">
                <DialogHeader>
                  <DialogTitle>解除 Google 绑定？</DialogTitle>
                  <DialogDescription>
                    解除后，Google 将不能登录当前 HSK
                    账号。收藏、笔记和学习记录会保留，请使用用户名、邮箱和 HSK
                    账号密码登录。
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={unlinkGoogle}>
                  <label htmlFor="unlink-google-password">
                    当前 HSK 账号密码
                  </label>
                  <Input
                    id="unlink-google-password"
                    type="password"
                    autoComplete="current-password"
                    value={unlinkPassword}
                    maxLength={128}
                    disabled={busy === "unlink-google"}
                    required
                    onChange={(event) => setUnlinkPassword(event.target.value)}
                  />
                  <ProfileFeedback feedback={unlinkFeedback} />
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy === "unlink-google"}
                      onClick={() => {
                        setUnlinkOpen(false);
                        setUnlinkPassword("");
                        setUnlinkFeedback(null);
                      }}
                    >
                      取消
                    </Button>
                    <Button
                      type="submit"
                      variant="destructive"
                      disabled={busy === "unlink-google" || !unlinkPassword}
                    >
                      {busy === "unlink-google" ? "正在解除…" : "确认解除绑定"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
            <ProfileFeedback feedback={googleFeedback} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
