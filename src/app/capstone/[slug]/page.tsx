import React from "react";
import { notFound } from "next/navigation";
import { getMissionBySlug, getMissionsByMode } from "@/data/curriculum";
import { SpreadsheetStudio } from "@/components/studio/SpreadsheetStudio";

export function generateStaticParams() {
  return getMissionsByMode("capstone").map((m) => ({ slug: m.slug }));
}

export default async function CapstoneStudioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mission = getMissionBySlug(slug);
  if (!mission) notFound();

  const capstones = getMissionsByMode("capstone");
  const curIdx = capstones.findIndex((c) => c.slug === mission.slug);
  const next = curIdx >= 0 && curIdx + 1 < capstones.length ? capstones[curIdx + 1] : null;

  return (
    <SpreadsheetStudio
      mission={mission}
      nextMissionHref={next ? `/capstone/${next.slug}` : "/capstone"}
      nextMissionTitle={next ? `${next.moduleCode} · ${next.titleId}` : "Kembali ke Daftar Capstone"}
    />
  );
}
