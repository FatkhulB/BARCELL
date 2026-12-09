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

  return (
    <SpreadsheetStudio
      mission={mission}
      nextMissionHref="/capstone"
      nextMissionTitle="Kembali ke Daftar Capstone"
    />
  );
}
