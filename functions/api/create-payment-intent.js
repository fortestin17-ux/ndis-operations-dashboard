const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});

export const onRequestPost = async ({ request, env }) => {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Payment processing is not configured.' }, 503);
  let input;
  try { input = await request.json(); } catch (_) { return json({ error: 'Invalid request.' }, 400); }
  const amount = Math.round(Number(input.amount) * 100);
  if (!Number.isInteger(amount) || amount < 100 || amount > 100000000) return json({ error: 'Invalid amount.' }, 400);
  const form = new URLSearchParams({
    amount: String(amount), currency: 'aud', 'automatic_payment_methods[enabled]': 'true',
    description: String(input.service || 'NDIS support service').slice(0, 200),
    'metadata[customer_id]': String(input.customerId || '').slice(0, 100),
    'metadata[booking_time]': String(input.bookingTime || '').slice(0, 100)
  });
  const response = await fetch('https://api.stripe.com/v1/payment_intents', {
    method: 'POST', headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'content-type': 'application/x-www-form-urlencoded' }, body: form
  });
  const result = await response.json();
  if (!response.ok) return json({ error: result.error?.message || 'Payment could not be started.' }, response.status);
  return json({ id: result.id, clientSecret: result.client_secret });
};
