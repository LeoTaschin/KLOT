// Regras da recuperação de senha e da retomada do cadastro, sem dependências do app
// para poderem ser testadas com `npm test`.

export type RecoveryStep = 'code' | 'password'

/** Intervalo mínimo do Supabase entre dois envios para o mesmo e-mail. */
export const RESEND_SECONDS = 60

/** Depois disso o código já expirou e a recuperação não é mais retomada. */
const RECOVERY_TTL_MS = 60 * 60 * 1000

interface RecoveryState {
  step: RecoveryStep | null
  requestedAt: number
}

/** Etapa em que a recuperação continua quando o app é recarregado; null se não há o que retomar. */
export function recoveryStepToResume(
  { step, requestedAt }: RecoveryState,
  sessionEmail: string | null,
  email: string,
  now: number,
): RecoveryStep | null {
  if (!step || now - requestedAt > RECOVERY_TTL_MS) return null
  // O código só vale uma vez: com a sessão criada, não dá para pedi-lo de novo
  if (sessionEmail !== null && sessionEmail === email) return 'password'
  return step === 'code' ? 'code' : null
}

export function secondsUntilResend(requestedAt: number, now: number): number {
  const remaining = RESEND_SECONDS - Math.floor((now - requestedAt) / 1000)
  return Math.min(RESEND_SECONDS, Math.max(0, remaining))
}

export type RecoveryErrorKey =
  | 'errorEmailNotFound'
  | 'errorRateLimit'
  | 'errorInvalidCode'
  | 'errorSessionExpired'
  | 'errorWeakPassword'
  | 'errorGeneric'

export function recoveryErrorKey(error: unknown): RecoveryErrorKey {
  const { code, status, name } = (error ?? {}) as { code?: string; status?: number; name?: string }

  switch (code) {
    case 'otp_disabled': // resposta a shouldCreateUser: false quando a conta não existe
    case 'user_not_found':
      return 'errorEmailNotFound'
    case 'otp_expired': // o Supabase usa o mesmo código para errado e expirado
      return 'errorInvalidCode'
    case 'weak_password':
      return 'errorWeakPassword'
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
    case 'refresh_token_already_used':
    case 'reauthentication_needed':
      return 'errorSessionExpired'
  }
  if (name === 'AuthSessionMissingError') return 'errorSessionExpired'
  if (status === 429) return 'errorRateLimit'
  return 'errorGeneric'
}

interface RegistrationData {
  name: string
  email: string
  birthdate: string
  recoveredEmail: string
}

/**
 * Etapa em que continua o cadastro de quem ainda tem o perfil provisório; null se não
 * há dados para continuar. Quem recuperou a senha já a definiu, então pula essa etapa.
 */
export function registrationRouteToResume(
  { name, email, birthdate, recoveredEmail }: RegistrationData,
  sessionEmail: string,
): 'RegisterPassword' | 'RegisterPhoto' | 'CompleteProfile' | null {
  const hasData = name !== '' && birthdate !== '' && email === sessionEmail
  if (recoveredEmail === sessionEmail) return hasData ? 'RegisterPhoto' : 'CompleteProfile'
  return hasData ? 'RegisterPassword' : null
}
