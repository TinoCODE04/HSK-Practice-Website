import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import "./mobile.css";
import { AccountGate } from "@/components/account-gate";
import { StudyPageBoundary } from "@/components/study-page-boundary";
export const metadata: Metadata = {
  title: { default: "HSK 学习室", template: "%s · HSK 学习室" },
  description:
    "新版 HSK4、HSK5、HSK6 中英泰词汇、语法和考试练习，登录账号同步个人学习记录。",
};
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#176344",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>
        <a href="#main-content" className="sr-only focus:not-sr-only">
          跳转到学习内容
        </a>
        <AccountGate>
          <Suspense fallback={<p className="muted">正在打开学习内容…</p>}>
            <StudyPageBoundary>{children}</StudyPageBoundary>
          </Suspense>
        </AccountGate>
        <Analytics />
      </body>
    </html>
  );
}
