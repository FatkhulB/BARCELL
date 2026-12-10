import React from "react";
import { notFound } from "next/navigation";
import { MISSIONS, getMissionBySlug } from "@/data/curriculum";
import { SpreadsheetStudio } from "@/components/studio/SpreadsheetStudio";

export function generateStaticParams() {
  return MISSIONS.filter((m) => m.mode === "guided").map((m) => ({
    tier: String(m.tier),
    missionSlug: m.slug,
  }));
}

export default async function LearnMissionPage({
  params,
}: {
  params: Promise<{ tier: string; missionSlug: string }>;
}) {
  const { missionSlug } = await params;
  const mission = getMissionBySlug(missionSlug);
  if (!mission) notFound();

  const guidedList = MISSIONS.filter((m) => m.mode === "guided");
  const curIdx = guidedList.findIndex((m) => m.slug === mission.slug);
  const nextGuided = curIdx >= 0 && curIdx + 1 < guidedList.length ? guidedList[curIdx + 1] : null;
  const firstCapstone = MISSIONS.find((m) => m.mode === "capstone") ?? null;

  const nextHref = nextGuided
    ? `/learn/${nextGuided.tier}/${nextGuided.slug}`
    : firstCapstone
      ? `/capstone/${firstCapstone.slug}`
      : "/tracks";
  const nextTitle = nextGuided
    ? `${nextGuided.moduleCode} · ${nextGuided.titleId}`
    : firstCapstone
      ? `${firstCapstone.moduleCode} · ${firstCapstone.titleId}`
      : "Kembali ke Roadmap";

  return (
    <SpreadsheetStudio
      mission={mission}
      nextMissionHref={nextHref}
      nextMissionTitle={nextTitle}
    />
  );
}
