"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PlatformSidebar } from "./PlatformSidebar";
import { Topbar } from "./Topbar";
import { RightSidebar } from "./RightSidebar";
import { PlatformFooter } from "./PlatformFooter";
import { Navbar } from "@/components/Navbar";

export function PlatformShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const legacyLayout = [
    "/business/community",
    "/dashboard",
    "/marketing",
  ].some(
    (route) =>
      pathname === route ||
      pathname.startsWith(`${route}/`)
  );

  const authLayout = [
    "/login",
    "/register",
  ].some((route) => pathname === route || pathname.startsWith(`${route}/`));

  if (authLayout) {
    return (
      <div className="min-h-screen">
        {children}
      </div>
    );
  }

  if (legacyLayout) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col px-3 pb-44 sm:px-6 lg:pb-28">
        <Navbar />
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#09090b] text-zinc-100">

      {/* PUBLIC PLATFORM CONTENT */}

      <div className="flex min-h-screen w-full items-start">

        {/* DESKTOP SIDEBAR */}

        <div className="sticky top-0 z-40 hidden h-[calc(100dvh-96px)] w-[245px] shrink-0 lg:block">
          <PlatformSidebar />
        </div>

        {/* MOBILE NAVIGATION */}

        {menuOpen && (
          <div
            className="fixed inset-0 z-[60] lg:hidden"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setMenuOpen(false);
              }
            }}
          >
            <button
              type="button"
              aria-label="Fermer la navigation"
              className="absolute inset-0 bg-black/70"
              onClick={() => setMenuOpen(false)}
            />

            <div className="relative h-full w-[280px] max-w-[85vw]">
              <PlatformSidebar
                onNavigate={() => setMenuOpen(false)}
                onClose={() => setMenuOpen(false)}
              />
            </div>
          </div>
        )}

        {/* MAIN PLATFORM AREA */}

        <div className="min-w-0 flex-1">

          <Topbar
            onMenu={() => setMenuOpen(true)}
          />

          <div className="mx-auto flex min-w-0 max-w-[1800px] items-start">

            {/* PAGE CONTENT */}

            <div className="min-w-0 flex-1 pb-10">
              {children}
            </div>

            {/* RIGHT DISCOVERY SIDEBAR */}

            {pathname === "/" && (
              <div className="hidden w-[260px] shrink-0 self-stretch border-l border-white/5 bg-[#121214] xl:block">
                <RightSidebar />
              </div>
            )}

          </div>

        </div>

      </div>

      {/* FULL WIDTH GLOBAL FOOTER */}

      <div
        id="platform-footer"
        className="relative w-full pb-40 lg:pb-28"
      >
        <PlatformFooter />
      </div>

    </div>
  );
}
