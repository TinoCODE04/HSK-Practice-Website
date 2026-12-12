"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
  Cloud,
  LogOut,
  UserRound,
  LoaderCircle,
  ChevronDown,
  X,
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useStudy } from "./study-provider";
import type { Level } from "@/lib/types";
import { authClient } from "@/lib/auth-client";
import { UserAvatar } from "./user-avatar";
import { StudyTimeTracker } from "./study-time-tracker";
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
  const { data: session } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [mobileLevel, setMobileLevel] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const {
    document,
    ready,
    error,
    clearError,
    retry,
    updateSettings,
    flushEditors,
  } = useStudy();
  const router = useRouter(),
    path = usePathname(),
    [search, setSearch] = useState(""),
    [menu, setMenu] = useState(false);
  useEffect(() => {
    if (mobileSearch) searchInput.current?.focus();
  }, [mobileSearch]);
  useEffect(() => {
    setMobileSearch(false);
    setMobileLevel(false);
    setMenu(false);
  }, [path]);
  return (
    <Sheet open={menu} onOpenChange={setMenu}>
      <div className="app-shell">
        <aside className="app-sidebar">
          <Navigation />
          <div className="sidebar-bottom">
            <Cloud className="size-4 mb-2" />
            学习记录随账号保存
            <br />
            <Link href="/settings">随时导出，安心备份</Link>
          </div>
        </aside>
        <div className="app-main">
          <header className="topbar" data-search-open={mobileSearch}>
            <Link href="/" className="mobile-brand" aria-label="HSK 学习室首页">
              <BookOpen aria-hidden="true" />
              <span>HSK</span>
            </Link>
            <SheetContent side="left" className="mobile-nav-content w-72 px-4">
              <SheetTitle className="sr-only">学习导航</SheetTitle>
              <SheetDescription className="sr-only">
                选择词汇、语法、练习或个人学习记录。
              </SheetDescription>
              <Navigation onNavigate={() => setMenu(false)} />
            </SheetContent>
            <Button
              ref={searchTrigger}
              variant="ghost"
              size="icon"
              className="mobile-search-trigger"
              aria-label="打开全站搜索"
              aria-expanded={mobileSearch}
              aria-controls="global-search"
              onClick={() => setMobileSearch(!mobileSearch)}
            >
              <Search aria-hidden="true" />
            </Button>
            <form
              id="global-search"
              className="global-search"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                if (search.trim()) {
                  searchInput.current?.blur();
                  router.push(`/search?q=${encodeURIComponent(search.trim())}`);
                  setMobileSearch(false);
                }
              }}
            >
              <Search />
              <input
                ref={searchInput}
                type="search"
                enterKeyHint="search"
                aria-label="全站搜索"
                placeholder="搜索中文、拼音、English、ไทย"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button
                type="button"
                className="mobile-search-close"
                variant="ghost"
                size="icon"
                aria-label="关闭全站搜索"
                onClick={() => {
                  setMobileSearch(false);
                  searchTrigger.current?.focus();
                }}
              >
                <X aria-hidden="true" />
              </Button>
            </form>
            <div className="top-spacer" />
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
            {path !== "/idioms" && (
              <div className="mobile-level-switch">
                <Popover open={mobileLevel} onOpenChange={setMobileLevel}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      disabled={!ready}
                      aria-label={`选择学习等级，当前 HSK${document.settings.level}`}
                    >
                      HSK{document.settings.level}
                      <ChevronDown aria-hidden="true" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    collisionPadding={12}
                    className="mobile-level-options"
                  >
                    <p>学习等级</p>
                    <div role="group" aria-label="手机学习等级">
                      {([4, 5, 6] as Level[]).map((level) => (
                        <Button
                          key={level}
                          variant={
                            document.settings.level === level
                              ? "default"
                              : "ghost"
                          }
                          aria-pressed={document.settings.level === level}
                          onClick={() => {
                            void updateSettings({ level });
                            setMobileLevel(false);
                          }}
                        >
                          HSK{level}
                        </Button>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            )}
            <div className="account-menu">
              <Popover open={accountOpen} onOpenChange={setAccountOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="account-trigger"
                    aria-label="打开账号菜单"
                    title="我的账号"
                    disabled={signingOut}
                  >
                    <UserAvatar image={session?.user.image} />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  sideOffset={10}
                  collisionPadding={12}
                  className="account-popover"
                  aria-label="账号菜单"
                >
                  <div className="account-popover-profile">
                    <UserAvatar
                      image={session?.user.image}
                      className="account-popover-avatar"
                    />
                    <div className="account-popover-identity">
                      <p className="account-popover-name">
                        {session?.user.name || "学习者"}
                      </p>
                      <p className="account-popover-email">
                        {session?.user.email}
                      </p>
                    </div>
                  </div>
                  <div className="account-popover-actions">
                    <Link href="/account" onClick={() => setAccountOpen(false)}>
                      <UserRound aria-hidden="true" />
                      个人资料
                    </Link>
                    <Link
                      href="/settings#account"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Settings aria-hidden="true" />
                      账号设置
                    </Link>
                    <Link
                      href="/collections"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Bookmark aria-hidden="true" />
                      笔记与收藏
                    </Link>
                  </div>
                  <Button
                    variant="ghost"
                    className="account-exit"
                    disabled={signingOut}
                    aria-label="退出登录"
                    onClick={async () => {
                      setSigningOut(true);
                      setLogoutError("");
                      try {
                        if (!(await flushEditors())) {
                          setLogoutError(
                            "还有内容未保存，已取消退出。请保存成功后再试。",
                          );
                          setSigningOut(false);
                          setAccountOpen(false);
                          return;
                        }
                        const r = await authClient.signOut();
                        if (r.error) {
                          setLogoutError("退出失败，请重试。");
                          setSigningOut(false);
                          setAccountOpen(false);
                        } else window.location.replace("/login");
                      } catch {
                        setLogoutError("网络连接失败，尚未退出。");
                        setSigningOut(false);
                        setAccountOpen(false);
                      }
                    }}
                  >
                    {signingOut ? (
                      <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
                    ) : (
                      <LogOut className="size-4" />
                    )}
                    <span>{signingOut ? "正在保存并退出…" : "退出登录"}</span>
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          </header>
          <main id="main-content" className="main-content">
            <StudyTimeTracker />
            {logoutError && (
              <p className="danger-text" role="alert">
                {logoutError}
              </p>
            )}
            {error && (
              <Alert variant="destructive" className="saving-banner">
                <AlertTitle>账号记录暂未同步</AlertTitle>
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
        <nav className="mobile-bottom-nav" aria-label="手机常用导航">
          {[
            { href: "/", label: "概览", icon: House },
            { href: "/vocabulary", label: "词汇", icon: BookOpen },
            { href: "/grammar", label: "语法", icon: Languages },
            { href: "/idioms", label: "成语", icon: BookText },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={path === item.href ? "page" : undefined}
            >
              <item.icon aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          ))}
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="打开学习导航"
              className={
                !["/", "/vocabulary", "/grammar", "/idioms"].includes(
                  path,
                )
                  ? "is-current"
                  : undefined
              }
            >
              <Menu aria-hidden="true" />
              <span>更多</span>
            </button>
          </SheetTrigger>
        </nav>
      </div>
    </Sheet>
  );
}
