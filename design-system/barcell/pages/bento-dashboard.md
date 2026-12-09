# Bento Bootcamp Hub & Roadmap Page Overrides

> **PROJECT:** Barcell  
> **Routes:** `/dashboard`, `/tracks`, `/labs`, `/playbook`, `/settings`  
> **Page Type:** Dynamic Personal Bootcamp Analytics & Navigation Hub

> **RULE:** Overrides [`../MASTER.md`](../MASTER.md) for Bento card rhythm, data-visualization accessibility, and personal mastery motivation.

---

## Page-Specific Overrides

### 1. Layout & Responsive Grid
- **Max Container Width:** `max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8`
- **12-Column Asymmetric Bento Grid (`gap-4 lg:gap-6`):**
  - Top KPI Strip: Daily Streak + Longest Streak, Total Mastery Stars (`★`), Current Bootcamp Level/XP progress bar, and `Local Sandbox` / `Cloud Synced` personal Supabase status pill.
  - Primary Row (`lg:col-span-7` + `lg:col-span-5`): **Continue Active Bootcamp Lab Card** + **12-Week Practice Activity Heatmap** alongside the **6-Axis Skill Radar** (`Formulas`, `Data Cleaning`, `Pivot & Analytics`, `Visualization`, `Speed & Shortcuts`, `Automation`).
  - Secondary Row: **2-Minute Daily Drill (FSRS-lite)** quick-launch card, **PowerTools Labs** quick launcher (Pivot, Power Query, Automation/What-If), and **Personal Best Speedrun Records** (Shortcut Dojo & Mock Exam Readiness).

### 2. Typography & Chart Accessibility Overrides
- **6-Axis Skill Radar:** Render via crisp Custom SVG with axis labels, exact numeric score pills (`0–100`), distinct point marker shapes per series (Current Mastery vs Bootcamp Target), and an accessible **"Lihat sebagai tabel" toggle** (WCAG 2.2 AA tabular fallback).
- **Card Elevation:** Crisp borders (`1px solid var(--color-border)`) with subtle elevation lift (`150ms ease`) and `12px` radius (`--radius-lg`). Avoid `hover:scale` transforms that shift adjacent Bento cards.
- **Explicit Mastery Metrics:** Every Tier, Track, and Lab card pairs visual progress bars with exact numeric mastery counts (`12/18 Misi • 34/54 ★`).
