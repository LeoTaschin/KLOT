import type { Session } from '@supabase/supabase-js'

import { useAuthStore } from '../store/useAuthStore'
import { useRegisterStore } from '../store/useRegisterStore'
import { showAlert } from './alert'
import { supabase } from './supabase'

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
  // O username é gravado só na última etapa, mesmo que a linha já exista
  if (profile?.username) {
    register.reset()
    return false
  }

  const { logout, completeWelcome } = useAuthStore.getState()
  logout()

  const canResume =
    register.name !== '' && register.birthdate !== '' && register.email === session.user.email

  if (!canResume) {
    register.reset()
    await supabase.auth.signOut()
    completeWelcome('Login')
    showAlert('Cadastro incompleto', 'Não encontramos os dados do seu cadastro neste aparelho.')
    return true
  }

  register.setInRegistrationFlow(true)
  register.setSession(session.access_token, session.user.id)
  completeWelcome('RegisterPassword')
  return true
}

/** Desiste do cadastro em andamento e volta para o login. */
export async function abandonRegistration(): Promise<void> {
  await supabase.auth.signOut()
  useRegisterStore.getState().reset()
  useAuthStore.getState().resetWelcome()
}
