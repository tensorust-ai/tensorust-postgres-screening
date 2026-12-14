// Supabase Edge Function: screen each new vendor as it is inserted.
// 1. supabase functions deploy screen-vendor
// 2. supabase secrets set TENSORUST_FEED_API_KEY=urp_...
// 3. Database > Webhooks: on INSERT into public.vendors, POST to this function.
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const payload = await req.json();
  const row = payload?.record;
  if (payload?.type !== 'INSERT' || !row?.name) return new Response('ignored', { status: 200 });

  const r = await fetch('https://feed.tensorust.com/v1/screen', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': Deno.env.get('TENSORUST_FEED_API_KEY') ?? '' },
    body: JSON.stringify({ name: row.name, ...(row.country ? { country: row.country } : {}) }),
  });
  const data = await r.json();
  if (!r.ok) return new Response(JSON.stringify(data), { status: 502 });
  const result = data.results?.[0];

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await supabase
    .from('vendors')
    .update({ screen_decision: result.decision, screen_reasons: result.reasons, screened_at: new Date().toISOString() })
    .eq('id', row.id);
  if (error) return new Response(error.message, { status: 500 });
  return new Response(JSON.stringify({ id: row.id, decision: result.decision }), { headers: { 'content-type': 'application/json' } });
});
