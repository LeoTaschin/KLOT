import { supabase } from './supabase'

export async function notifyUser(
  recipientId: string,
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<void> {
  try {
    await supabase.functions.invoke('send-notification', {
      body: { recipientId, title, body, data: data ?? {} },
    })
  } catch {
    // notifications are best-effort, never block the main action
  }
}
