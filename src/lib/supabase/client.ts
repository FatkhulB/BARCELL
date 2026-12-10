import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicKey, getSupabaseUrl, isSupabaseEnvConfigured } from "./env";

export { getSupabasePublicKey, getSupabaseUrl };

export function isSupabaseConfigured(): boolean {
  return isSupabaseEnvConfigured();
}

let cachedClient: SupabaseClient | null = null;

export function getBrowserSupabaseClient(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const key = getSupabasePublicKey();
  if (!url || !key) return null;
  if (!cachedClient) {
    cachedClient = createBrowserClient(url, key);
  }
  return cachedClient;
}
