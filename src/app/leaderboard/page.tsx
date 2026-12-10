import type { Metadata } from "next";
import { LeaderboardExperience } from "@/components/leaderboard/LeaderboardExperience";

export const metadata: Metadata = {
  title: "Top Leaderboard Level | Barcell Interactive Excel Bootcamp",
  description:
    "Lihat peringkat Level, EXP, Tier Excel, bintang misi, dan daily streak antar pengguna Barcell dari Supabase.",
};

export default function LeaderboardPage() {
  return <LeaderboardExperience />;
}
