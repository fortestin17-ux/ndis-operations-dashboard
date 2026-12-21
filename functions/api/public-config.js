// GET /api/public-config -> {supabaseUrl, supabaseAnonKey, brand}
// Returns an empty object (except brand) if either Pages secret is missing,
// so the client falls back to local-only mode instead of crashing.
export const onRequestGet = async ({ env }) => {
  const url = env.SUPABASE_URL || '';
  const key = env.SUPABASE_ANON_KEY || '';
  const body = { brand: {} };
  if (url) body.supabaseUrl = url;
  if (key) body.supabaseAnonKey = key;
  if (env.STRIPE_PUBLISHABLE_KEY) body.stripePublishableKey = env.STRIPE_PUBLISHABLE_KEY;
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
};
