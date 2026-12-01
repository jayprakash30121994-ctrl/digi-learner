/* =========================================================
   Digi Learners - Supabase Client Configuration
   =========================================================
   IMPORTANT SECURITY RULES:
   1. Paste ONLY your Project URL and Publishable (anon) Key below.
   2. NEVER place your Supabase service_role key or admin password here.
   ========================================================= */

window.DIGI_SUPABASE_CONFIG = {
  url: "https://rakpgextgjzwqzgoomex.supabase.co",
  publishableKey: "sb_publishable_KFJmj8N3cOqQD1JjNbDYuQ_lGMr-XEP",
};

window.isDigiSupabaseConfigured = function isDigiSupabaseConfigured() {
  const cfg = window.DIGI_SUPABASE_CONFIG || {};
  const url = (cfg.url || "").trim();
  const key = (cfg.publishableKey || "").trim();

  if (!url || !key) return false;
  if (url.includes("YOUR_SUPABASE_PROJECT_URL")) return false;
  if (key.includes("YOUR_SUPABASE_PUBLISHABLE_KEY")) return false;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url.replace(/\/+$/, ""))) {
    return /^https:\/\/.+/i.test(url);
  }
  return true;
};

window._digiSupabaseClient = null;

window.getDigiSupabaseClient = function getDigiSupabaseClient() {
  if (window._digiSupabaseClient) return window._digiSupabaseClient;

  if (!window.isDigiSupabaseConfigured()) {
    return null;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase JS SDK is not loaded.");
    return null;
  }

  const { url, publishableKey } = window.DIGI_SUPABASE_CONFIG;
  window._digiSupabaseClient = window.supabase.createClient(
    url.trim().replace(/\/+$/, ""),
    publishableKey.trim()
  );
  return window._digiSupabaseClient;
};
