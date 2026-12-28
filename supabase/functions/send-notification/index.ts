import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'

// O navegador exige CORS em todas as respostas, não só no OPTIONS
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

/** Só quem é amigo, tem um pedido de amizade ou divide um grupo pode notificar. */
async function areConnected(
  supabase: SupabaseClient,
  senderId: string,
  recipientId: string,
): Promise<boolean> {
  const [sent, received, senderGroups] = await Promise.all([
    supabase.from('friendships').select('id').limit(1)
      .eq('requester_id', senderId).eq('addressee_id', recipientId),
    supabase.from('friendships').select('id').limit(1)
      .eq('requester_id', recipientId).eq('addressee_id', senderId),
    supabase.from('group_members').select('group_id').eq('user_id', senderId),
  ])
  if (sent.data?.length || received.data?.length) return true

  const groupIds = (senderGroups.data ?? []).map((g) => g.group_id)
  if (groupIds.length === 0) return false

  const { data: shared } = await supabase.from('group_members').select('group_id').limit(1)
    .eq('user_id', recipientId).in('group_id', groupIds)
  return Boolean(shared?.length)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })

  try {
    const { recipientId, title, body, data } = await req.json()
    if (!recipientId || !title || !body) return json({ error: 'Missing fields' }, 400)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: { user: sender } } = await supabase.auth.getUser(token)
    if (!sender) return json({ error: 'Unauthorized' }, 401)
    if (!(await areConnected(supabase, sender.id, recipientId))) {
      return json({ error: 'Forbidden' }, 403)
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', recipientId)
      .single()

    if (!profile?.push_token) return json({ ok: true, skipped: 'no_token' })

    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        to: profile.push_token,
        sound: 'default',
        title,
        body,
        data: data ?? {},
      }),
    })

    return json(await res.json())
  } catch (e) {
    console.error('[send-notification]', e)
    return json({ error: 'Internal error' }, 500)
  }
})
