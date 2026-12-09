import { describe, expect, it } from "vitest";
import { POST as postCoachHint } from "../coach/hint/route";
import { POST as postSyncMerge } from "../sync/merge/route";

describe("Barcell API Route Handlers", () => {
  it("POST /api/coach/hint enforces 403 lockout during Mock Exam and returns localized Socratic hints", async () => {
    const examBlocked = await postCoachHint(
      new Request("http://localhost/api/coach/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionSlug: "t1-subtotal-ppn",
          stage: 1,
          isMockExam: true,
        }),
      })
    );
    expect(examBlocked.status).toBe(403);

    const stage1 = await postCoachHint(
      new Request("http://localhost/api/coach/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionSlug: "t2-xlookup-master-produk",
          stage: 3,
          argSeparator: ";",
          diagnosticCodes: [],
          isMockExam: false,
        }),
      })
    );
    expect(stage1.status).toBe(200);
    const data = await stage1.json();
    expect(data.hint).toContain(";");
    expect(data.hint).toContain("❬");
    expect(data.antiSpoilerTriggered).toBe(false);

    // Prose hint containing embedded function syntax must also localize ',' -> ';'
    const letProseHint = await postCoachHint(
      new Request("http://localhost/api/coach/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionSlug: "t4-let-pph-diskon",
          stage: 1,
          argSeparator: ";",
          diagnosticCodes: [],
          isMockExam: false,
        }),
      })
    );
    expect(letProseHint.status).toBe(200);
    const letData = await letProseHint.json();
    expect(letData.hint).toContain("LET(nama1; nilai1;");

    const missing = await postCoachHint(
      new Request("http://localhost/api/coach/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionSlug: "non-existent-slug",
          stage: 1,
          isMockExam: false,
        }),
      })
    );
    expect(missing.status).toBe(404);
  });

  it("POST /api/sync/merge validates payload and falls back cleanly when Supabase env is unset", async () => {
    const bad = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bad: true }),
      })
    );
    expect(bad.status).toBe(400);

    const valid = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-test-1234",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
            },
          },
        }),
      })
    );
    expect(valid.status).toBe(200);
    const payload = await valid.json();
    expect(payload.mode).toBe("local_only");
  });
});
