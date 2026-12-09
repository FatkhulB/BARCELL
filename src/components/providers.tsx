"use client";

import React, { useEffect } from "react";
import { ThemeProvider } from "next-themes";
import { BarcellStoreProvider, useBarcellStore } from "@/lib/storage/store";

function ReducedMotionSync({ children }: { children: React.ReactNode }) {
  const { preferences } = useBarcellStore();
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-reduced-motion",
      preferences.reducedMotion ? "true" : "false"
    );
  }, [preferences.reducedMotion]);
  return <>{children}</>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <BarcellStoreProvider>
        <ReducedMotionSync>{children}</ReducedMotionSync>
      </BarcellStoreProvider>
    </ThemeProvider>
  );
}
