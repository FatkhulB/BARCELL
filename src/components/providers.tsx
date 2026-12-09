"use client";

import React, { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider, useTheme } from "next-themes";
import { BarcellStoreProvider, useBarcellStore } from "@/lib/storage/store";

function PreferenceRuntimeSync({ children }: { children: React.ReactNode }) {
  const { hydrated, preferences } = useBarcellStore();
  const { setTheme } = useTheme();

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-reduced-motion",
      preferences.reducedMotion ? "true" : "false"
    );
  }, [preferences.reducedMotion]);

  useEffect(() => {
    if (!hydrated) return;
    setTheme(preferences.theme);
  }, [hydrated, preferences.theme, setTheme]);

  return (
    <MotionConfig reducedMotion={preferences.reducedMotion ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <BarcellStoreProvider>
        <PreferenceRuntimeSync>{children}</PreferenceRuntimeSync>
      </BarcellStoreProvider>
    </ThemeProvider>
  );
}
