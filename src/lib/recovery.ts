import AsyncStorage from '@react-native-async-storage/async-storage'

import { useAuthStore } from '../store/useAuthStore'
import { useRecoveryStore } from '../store/useRecoveryStore'
import { useRegisterStore } from '../store/useRegisterStore'
import { recoveryStepToResume, secondsUntilResend } from '../utils/recovery'
import { resumeRegistration, type RegistrationRoute } from './registration'
import { RECOVERY_STORAGE_KEY, recoveryClient, supabase } from './supabase'

/** Envia o código de recuperação. Só funciona para contas que já existem. */
export async function sendRecoveryCode(email: string): Promise<void> {
  const { error } = await recoveryClient.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  })
  if (error) throw error
  useRecoveryStore.setState({ email, step: 'code', requestedAt: Date.now() })
}

/** Começa a recuperação, aproveitando um código enviado há pouco para o mesmo e-mail. */
export async function startRecovery(email: string): Promise<void> {
  const current = useRecoveryStore.getState()
  if (current.email === email && secondsUntilResend(current.requestedAt, Date.now()) > 0) {
    useRecoveryStore.setState({ step: 'code' })
    return
  }
  await sendRecoveryCode(email)
}

/** Devolve false se a pessoa saiu da tela enquanto o código era validado. */
export async function verifyRecoveryCode(code: string): Promise<boolean> {
  const { email } = useRecoveryStore.getState()
  // 'email' vale tanto para contas confirmadas quanto para as que nunca validaram o cadastro
  const { error } = await recoveryClient.auth.verifyOtp({ email, token: code, type: 'email' })
  if (error) throw error

  if (useRecoveryStore.getState().step !== 'code') {
    await discardRecovery()
    return false
  }
  useRecoveryStore.setState({ step: 'password' })
  return true
}

/**
 * Salva a nova senha e só então cria a sessão do app. Devolve a tela em que o cadastro
 * continua, se ele não tinha terminado, ou null se a pessoa já entrou.
 */
export async function saveRecoveredPassword(password: string): Promise<RegistrationRoute | null> {
  const { error: updateError } = await recoveryClient.auth.updateUser({ password })
  // Repetir a senha atual também resolve: a pessoa mostrou que sabe qual é
  if (updateError && updateError.code !== 'same_password') throw updateError

  const { data, error: sessionError } = await recoveryClient.auth.getSession()
  if (sessionError) throw sessionError
  const { session } = data
  if (!session) throw Object.assign(new Error('Sessão ausente'), { code: 'session_not_found' })

  // Segura o login do onAuthStateChange até saber se o cadastro estava completo
  const register = useRegisterStore.getState()
  register.setInRegistrationFlow(true)
  register.setRecoveredEmail(session.user.email ?? '')
  const { error } = await supabase.auth.setSession(session)
  if (error) {
    register.setInRegistrationFlow(false)
    throw error
  }

  // A sessão agora é do app: apaga só a cópia local, sem encerrá-la no servidor
  await AsyncStorage.removeItem(RECOVERY_STORAGE_KEY)
  useRecoveryStore.getState().reset()

  const route = await resumeRegistration(session)
  if (!route) {
    register.setInRegistrationFlow(false)
    useAuthStore.getState().login(session.access_token)
  }
  return route
}

/** Abandona a recuperação e encerra a sessão criada pelo código, se houver. */
export async function discardRecovery(): Promise<void> {
  useRecoveryStore.getState().reset()
  await recoveryClient.auth.signOut({ scope: 'local' }).catch(() => {})
  // Sem conexão o signOut mantém a sessão salva
  await AsyncStorage.removeItem(RECOVERY_STORAGE_KEY)
}

/** Retoma na etapa em que a pessoa estava quando o app foi recarregado ou fechado. */
export async function resumeRecovery(): Promise<void> {
  await useRecoveryStore.persist.rehydrate()
  const recovery = useRecoveryStore.getState()
  if (!recovery.step) return

  const { data } = await recoveryClient.auth.getSession()
  const step = recoveryStepToResume(
    recovery,
    data.session?.user.email ?? null,
    recovery.email,
    Date.now(),
  )
  if (!step) {
    void discardRecovery()
    return
  }
  useRecoveryStore.setState({ step })
  useAuthStore.getState().completeWelcome(step === 'code' ? 'RecoverVerify' : 'RecoverPassword')
}
