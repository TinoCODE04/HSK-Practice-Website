"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookOpen,
  BookText,
  House,
  Languages,
  LetterText,
  ClipboardList,
  NotebookPen,
  Bookmark,
  ChartNoAxesCombined,
  Settings,
  Search,
  Menu,
  HardDrive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useStudy } from "./study-provider";
import type { Level } from "@/lib/types";
const navigation = [
  { href: "/", label: "学习概览", icon: House },
  { href: "/vocabulary", label: "词汇学习", icon: BookOpen },
  { href: "/grammar", label: "语法", icon: Languages },
  { href: "/idioms", label: "成语", icon: BookText },
  { href: "/characters", label: "汉字", icon: LetterText },
  { href: "/exams", label: "考试指南", icon: ClipboardList },
  { href: "/practice", label: "分项练习", icon: ClipboardList },
  { href: "/writing", label: "写作", icon: NotebookPen },
  { href: "/collections", label: "笔记与收藏", icon: Bookmark },
  { href: "/stats", label: "学习统计", icon: ChartNoAxesCombined },
  { href: "/settings", label: "设置与备份", icon: Settings },
];
function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <>
      <Link href="/" className="brand" onClick={onNavigate}>
        <BookOpen />
        <span>HSK 学习室</span>
      </Link>
      <nav className="navigation" aria-label="学习导航">
        {navigation.map((n) => (
          <div key={n.href}>
            {["/", "/practice", "/collections"].includes(n.href) && (
              <div className="nav-group">
                {n.href === "/"
                  ? "学习"
                  : n.href === "/practice"
                    ? "练习"
                    : "我的记录"}
              </div>
            )}
            <Link
              href={n.href}
              onClick={onNavigate}
              className={`nav-item ${path === n.href ? "active" : ""}`}
              aria-current={path === n.href ? "page" : undefined}
            >
              <n.icon />
              <span>{n.label}</span>
            </Link>
          </div>
        ))}
      </nav>
    </>
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  const { document, ready, saving, error, clearError, retry, updateSettings } =
    useStudy();
  const router = useRouter(),
    path = usePathname(),
    [search, setSearch] = useState(""),
    [menu, setMenu] = useState(false);
  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Navigation />
        <div className="sidebar-bottom">
          <HardDrive className="size-4 mb-2" />
          学习记录保存在此浏览器
          <br />
          <Link href="/settings">随时导出，安心备份</Link>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="mobile-menu"
                aria-label="打开学习导航"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="mobile-nav-content w-72 px-4">
              <SheetTitle className="sr-only">学习导航</SheetTitle>
              <SheetDescription className="sr-only">
                选择词汇、语法、练习或个人学习记录。
              </SheetDescription>
              <Navigation onNavigate={() => setMenu(false)} />
            </SheetContent>
          </Sheet>
          <form
            className="global-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (search.trim())
                router.push(`/search?q=${encodeURIComponent(search.trim())}`);
            }}
          >
            <Search />
            <input
              aria-label="全站搜索"
              placeholder="搜索中文、拼音、English、ไทย"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
          <div className="top-spacer" />
          <span className="save-indicator" aria-live="polite">
            {saving ? "保存中…" : ready ? "本机已保存" : "恢复中…"}
          </span>
          {path === "/idioms" ? (
            <span className="source-label">通用成语</span>
          ) : (
            <div className="level-switch" role="group" aria-label="学习等级">
              {([4, 5, 6] as Level[]).map((level) => (
                <Button
                  key={level}
                  size="sm"
                  variant={
                    document.settings.level === level ? "default" : "outline"
                  }
                  disabled={!ready}
                  aria-pressed={document.settings.level === level}
                  onClick={() => void updateSettings({ level })}
                >
                  HSK{level}
                </Button>
              ))}
            </div>
          )}
        </header>
        <main id="main-content" className="main-content">
          {error && (
            <Alert variant="destructive" className="saving-banner">
              <AlertTitle>本地学习记录暂时不可用</AlertTitle>
              <AlertDescription>
                <p>{error}</p>
                <div className="row">
                  <Button size="sm" variant="outline" onClick={retry}>
                    重试恢复
                  </Button>
                  {ready && (
                    <Button size="sm" variant="ghost" onClick={clearError}>
                      关闭提示
                    </Button>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
