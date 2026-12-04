"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LoadingBlock } from "./study-parts";
function MountedPage({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? children : <LoadingBlock />;
}
// Personal browser settings may already exist in the persistent provider when a
// new route arrives. Its first frame must still match the anonymous server frame.
export function StudyPageBoundary({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return <MountedPage key={path}>{children}</MountedPage>;
}
