import type { Session } from '@supabase/supabase-js'

import { useAuthStore } from '../store/useAuthStore'
import { useRegisterStore } from '../store/useRegisterStore'
import { showAlert } from './alert'
import { supabase } from './supabase'

/**
 * O banco cria o perfil ao validar o código, com este username provisório
 * (função handle_new_user). Ele só é trocado na última etapa do cadastro.
 */
function isProvisionalUsername(username: string, userId: string): boolean {
  return username === `user_${userId.slice(0, 8)}`
}

/**
 * A sessão do Supabase é criada ao validar o código, antes de o cadastro terminar.
 * Se o app foi recarregado ou fechado nesse meio-tempo, retoma na etapa da senha.
 *
 * Devolve true quando a sessão ainda não pode entrar no app.
 */
export async function resumeRegistration(session: Session): Promise<boolean> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', session.user.id)
    .maybeSingle()

  // Sem resposta do servidor (ex.: offline), segue como sessão normal
  if (error) return false

  const register = useRegisterStore.getState()
  if (profile?.username && !isProvisionalUsername(profile.username, session.user.id)) {
    register.reset()
    return false
  }

  // Sem os dados para retomar, entra assim mesmo: o e-mail já está confirmado, então
  // encerrar a sessão impediria tanto o login (sem senha) quanto um novo cadastro
  const canResume =
    register.name !== '' && register.birthdate !== '' && register.email === session.user.email
  if (!canResume) return false

  const { logout, completeWelcome } = useAuthStore.getState()
  logout()
  register.setInRegistrationFlow(true)
  register.setSession(session.access_token, session.user.id)
  completeWelcome('RegisterPassword')
  return true
}

/**
 * Sai de um cadastro retomado. Mantém a sessão e os dados para continuar ao reabrir
 * o app; sem eles, a pessoa não conseguiria mais entrar nem se cadastrar com o e-mail.
 */
export function leaveRegistration(): void {
  showAlert(
    'Sair do cadastro?',
    'Seu e-mail já foi confirmado e falta pouco. Se sair, reabra o KLOT neste aparelho para continuar.',
    [
      { text: 'Continuar cadastro', style: 'cancel' },
      { text: 'Sair', onPress: () => useAuthStore.getState().resetWelcome() },
    ]
  )
}
