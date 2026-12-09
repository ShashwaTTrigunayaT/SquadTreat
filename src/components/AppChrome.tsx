"use client";

import { usePathname } from "next/navigation";
import { DemoDirectorBand } from "@/components/DemoDirectorBand";
import { McpXRayDrawer } from "@/components/McpXRayDrawer";
import { ShellFooter } from "@/components/shell/ShellFooter";
import { ShellHeader } from "@/components/shell/ShellHeader";
import { MobileBottomNav } from "@/components/shell/MobileBottomNav";

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const solo = /\/treat\/[^/]+\/race$/.test(pathname) || pathname === "/simulator";
  if (solo) {
    return (
      <>
        {children}
        <McpXRayDrawer />
      </>
    );
  }
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden pb-16 md:pb-0">
      <ShellHeader />
      <main className="flex-1 min-w-0 min-h-[60vh] flex flex-col">{children}</main>
      <DemoDirectorBand />
      <ShellFooter />
      <MobileBottomNav />
      <McpXRayDrawer />
    </div>
  );
}
