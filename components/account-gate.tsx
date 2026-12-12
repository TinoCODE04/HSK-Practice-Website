"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { StudyProvider } from "./study-provider";
import { Shell } from "./shell";
import { Button } from "./ui/button";
export function AccountGate({ children }: { children: React.ReactNode }) {
  const path = usePathname(),
    router = useRouter();
  const { data, isPending, error, refetch } = authClient.useSession();
  const publicPage = [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ].includes(path);
  useEffect(() => {
    if (!publicPage && !isPending && !data && !error)
      router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [data, isPending, error, path, publicPage, router]);
  if (publicPage) return children;
  if (isPending || (!data && !error))
    return (
      <div className="account-loading" role="status">
        正在确认登录状态…
      </div>
    );
  if (!data)
    return (
      <div className="account-loading">
        <h1>暂时无法确认登录</h1>
        <p>请检查网络后重试，你的账号记录仍保存在云端。</p>
        <Button onClick={() => void refetch()}>重新连接</Button>
        <Button variant="outline" onClick={() => router.push("/login")}>
          前往登录
        </Button>
      </div>
    );
  return (
    <StudyProvider key={data.user.id} userId={data.user.id}>
      <Shell>{children}</Shell>
    </StudyProvider>
  );
}
