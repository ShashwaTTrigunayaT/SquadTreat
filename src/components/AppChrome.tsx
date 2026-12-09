"use client";

import { usePathname } from "next/navigation";
import { DemoDirectorBand } from "@/components/DemoDirectorBand";
import { McpXRayDrawer } from "@/components/McpXRayDrawer";
import { ShellFooter } from "@/components/shell/ShellFooter";
import { ShellHeader } from "@/components/shell/ShellHeader";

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
    <>
      <ShellHeader />
      {children}
      <DemoDirectorBand />
      <ShellFooter />
      <McpXRayDrawer />
    </>
  );
}
