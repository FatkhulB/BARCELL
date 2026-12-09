export type DrillQuality = "fast_correct" | "slow_correct" | "incorrect";

export interface FsrsItem {
  conceptKey: string;
  stability: number;
  intervalDays: number;
  nextReviewAt: string; // ISO timestamp
  lastQuality: DrillQuality;
  reviewCount: number;
}

/**
 * FSRS-Lite Spaced Repetition Scheduler (PRD.md §7).
 * - Fast correct (< 20s, no hint): interval = round(interval * 2.5), S *= 1.3
 * - Slow correct (>= 20s): interval = round(interval * 1.5), S *= 1.1
 * - Incorrect: interval = 1, S = max(1, S * 0.5)
 */
export function scheduleFsrsReview(
  existing: FsrsItem | undefined,
  conceptKey: string,
  quality: DrillQuality,
  now: Date = new Date()
): FsrsItem {
  const prevStability = existing?.stability ?? 1;
  const prevInterval = existing?.intervalDays ?? 1;
  const prevCount = existing?.reviewCount ?? 0;

  let nextStability = prevStability;
  let nextInterval = prevInterval;

  if (quality === "fast_correct") {
    nextInterval = Math.max(2, Math.round(prevInterval * 2.5));
    nextStability = Math.round(prevStability * 1.3 * 100) / 100;
  } else if (quality === "slow_correct") {
    nextInterval = Math.max(1, Math.round(prevInterval * 1.5));
    nextStability = Math.round(prevStability * 1.1 * 100) / 100;
  } else {
    nextInterval = 1;
    nextStability = Math.max(1, Math.round(prevStability * 0.5 * 100) / 100);
  }

  const nextDate = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);

  return {
    conceptKey,
    stability: nextStability,
    intervalDays: nextInterval,
    nextReviewAt: nextDate.toISOString(),
    lastQuality: quality,
    reviewCount: prevCount + 1,
  };
}

export function isItemDue(item: FsrsItem, now: Date = new Date()): boolean {
  return new Date(item.nextReviewAt).getTime() <= now.getTime();
}
