import React from "react";
import { notFound } from "next/navigation";
import { getMissionBySlug, getMissionsByMode } from "@/data/curriculum";
import { SpreadsheetStudio } from "@/components/studio/SpreadsheetStudio";

export function generateStaticParams() {
  return getMissionsByMode("clinic").map((m) => ({ missionSlug: m.slug }));
}

export default async function ClinicMissionPage({
  params,
}: {
  params: Promise<{ missionSlug: string }>;
}) {
  const { missionSlug } = await params;
  const mission = getMissionBySlug(missionSlug);
  if (!mission) notFound();

  const cases = getMissionsByMode("clinic");
  const idx = cases.findIndex((c) => c.slug === mission.slug);
  const next = idx >= 0 && idx + 1 < cases.length ? cases[idx + 1] : null;

  return (
    <SpreadsheetStudio
      mission={mission}
      nextMissionHref={next ? `/clinic/${next.slug}` : "/clinic"}
      nextMissionTitle={next ? `${next.moduleCode} · ${next.titleId}` : "Daftar Kasus Clinic"}
    />
  );
}
