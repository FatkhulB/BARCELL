import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/settings";
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  if (code) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        const dest = new URL(nextPath, origin);
        dest.searchParams.set("auth", "connected");
        return NextResponse.redirect(dest);
      }
    }
  }

  const fallback = new URL("/settings", origin);
  fallback.searchParams.set("auth_error", "link_expired");
  return NextResponse.redirect(fallback);
}
