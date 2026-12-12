"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "./ui/button";
import Link from "next/link";
export function AccountSettings() {
  const { data } = authClient.useSession();
  const [google, setGoogle] = useState(false),
    [linked, setLinked] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/account/config")
      .then((r) => r.json())
      .then((c) => setGoogle(c.google))
      .catch(() => {});
    authClient.listAccounts().then((r) => {
      if (r.error) setError("暂时无法读取账号绑定信息，请刷新后重试。");
      else setLinked(r.data?.some((a) => a.providerId === "google") ?? false);
    });
  }, []);
  return (
    <section id="account" className="settings-section account-settings-section">
      <h2>我的账号</h2>
      <p>
        {data?.user.name} · {data?.user.email}
      </p>
      <p>收藏、笔记和学习进度属于这个账号；退出登录不会删除记录。</p>
      <Button asChild variant="outline">
        <Link href="/account">管理个人资料</Link>
      </Button>
      {google && (
        <Button
          variant="outline"
          disabled={busy || linked}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const r = await authClient.linkSocial({
                provider: "google",
                callbackURL: "/settings",
              });
              if (r.error) {
                setError("绑定未完成，请重新登录后再试。");
                setBusy(false);
              }
            } catch {
              setError("网络连接失败，请重试。");
              setBusy(false);
            }
          }}
        >
          {linked ? "已绑定 Google" : busy ? "正在连接…" : "绑定 Google 账号"}
        </Button>
      )}
      {error && (
        <p className="danger-text" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
