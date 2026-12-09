---
name: barcell-architecture
description: >-
  Use when scaffolding Next.js App Router routes, editing personal Supabase/Drizzle schemas or
  RLS policies, wiring IndexedDB local-first persistence, implementing idempotent Guest-to-Cloud
  sync, or enforcing sandbox/xlsx execution bounds in Barcell.
---

# Barcell Personal Platform Architecture

Authoritative spec: [`PRD.md §10`–`§12`](../../../PRD.md). Full Drizzle table definitions, `IndexedDB` stores, idempotent merge contract, and RLS SQL live in [`references/schema-and-sync.md`](./references/schema-and-sync.md).

## Core Principle

**Barcell is a personal, non-commercial Excel bootcamp (Opsi B).** Every curriculum tier and simulator is 100% unlocked from day one. Local-first `IndexedDB` guarantees zero-friction offline practice even before Supabase env vars are configured; personal Supabase sync merges progress idempotently across laptop and mobile.

## Quick Reference

| Concern | Rule | Reference |
|---|---|---|
| Commercial / B2B code | **Zero** — no paywalls, billing adapters, pricing routes, orgs, or public leaderboards | `PRD.md §0` |
| Local-first store | Dexie `barcell_sandbox_v1` with safe SSR guard | `references/schema-and-sync.md §2` |
| Cloud sync | `POST /api/sync/merge` keyed by `client_sync_id` UUID | `PRD.md §10.2` |
| Supabase RLS | `auth.uid() = user_id` on every personal table | `references/schema-and-sync.md §4` |
| Graceful offline fallback | `isSupabaseConfigured()` gates cloud auth UI without crashing local studio | `PRD.md §13` |
| Script & `.xlsx` bounds | Office Scripts `50k` ops/`3s`, VBA `100k` iters/`2s`, `.xlsx` `<=10MB` / `<=50k` cells | `PRD.md §12` |

## Invariants

1. **Idempotent Merge:** Duplicate `POST /api/sync/merge` with the same `client_sync_id` returns the identical summary without duplicating attempts or XP.
2. **Never Lose Cloud Drafts:** When `local.updated_at > cloud.updated_at` and `snapshot_hash` differs, archive the previous cloud workbook with `is_conflict_archive = true` before promoting the local version.
3. **Deterministic XP & Streak Recomputation:** Recompute cloud `xp_total` from max stars per mission (`10 * best_stars`, `2×` Boss) + deduplicated drills/dojo/clinic logs rather than trusting a raw client XP counter.

## Common Mistakes

- **Crashing when Supabase env vars are absent:** Always branch cleanly on `isSupabaseConfigured()` so local practice works immediately with `npm run dev`.
- **Re-introducing commercial gates:** Never add `isFree`, `tier_required` paywall checks, or billing tables to Barcell.
