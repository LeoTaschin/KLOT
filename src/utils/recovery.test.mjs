import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  recoveryErrorKey,
  recoveryStepToResume,
  registrationRouteToResume,
  secondsUntilResend,
} from './recovery.ts'

const EMAIL = 'ana@teste.dev'
const NOW = 1_800_000_000_000
const MINUTE = 60_000
const resume = (step, sessionEmail, age = MINUTE) =>
  recoveryStepToResume({ step, requestedAt: NOW - age }, sessionEmail, EMAIL, NOW)

test('recarregar na etapa do código volta para ela', () => {
  assert.equal(resume('code', null), 'code')
})

test('recarregar com o código já validado volta para a senha', () => {
  assert.equal(resume('password', EMAIL), 'password')
  // Recarregou entre a resposta do servidor e a troca de etapa
  assert.equal(resume('code', EMAIL), 'password')
})

test('não retoma sem etapa, sem sessão, com sessão de outra conta ou após expirar', () => {
  assert.equal(resume(null, EMAIL), null)
  assert.equal(resume('password', null), null)
  assert.equal(resume('password', 'outra@teste.dev'), null)
  assert.equal(resume('code', null, 61 * MINUTE), null)
  assert.equal(resume('password', EMAIL, 61 * MINUTE), null)
})

test('contagem para reenviar', () => {
  assert.equal(secondsUntilResend(NOW, NOW), 60)
  assert.equal(secondsUntilResend(NOW - 45_000, NOW), 15)
  assert.equal(secondsUntilResend(NOW - 5 * MINUTE, NOW), 0)
  assert.equal(secondsUntilResend(NOW + 5 * MINUTE, NOW), 60) // relógio foi atrasado
})

test('erros do Supabase viram mensagens próprias', () => {
  assert.equal(recoveryErrorKey({ code: 'otp_disabled', status: 422 }), 'errorEmailNotFound')
  assert.equal(recoveryErrorKey({ code: 'otp_expired', status: 403 }), 'errorInvalidCode')
  assert.equal(recoveryErrorKey({ code: 'over_email_send_rate_limit', status: 429 }), 'errorRateLimit')
  assert.equal(recoveryErrorKey({ code: 'weak_password', status: 422 }), 'errorWeakPassword')
  assert.equal(recoveryErrorKey({ name: 'AuthSessionMissingError', status: 400 }), 'errorSessionExpired')
  assert.equal(recoveryErrorKey(new TypeError('Failed to fetch')), 'errorGeneric')
  assert.equal(recoveryErrorKey(undefined), 'errorGeneric')
})

test('perfil provisório: em que etapa o cadastro continua', () => {
  const empty = { name: '', email: '', birthdate: '', recoveredEmail: '' }
  const filled = { ...empty, name: 'Ana', email: EMAIL, birthdate: '01/01/2000' }

  assert.equal(registrationRouteToResume(empty, EMAIL), null)
  assert.equal(registrationRouteToResume(filled, EMAIL), 'RegisterPassword')
  assert.equal(registrationRouteToResume({ ...empty, recoveredEmail: EMAIL }, EMAIL), 'CompleteProfile')
  assert.equal(registrationRouteToResume({ ...filled, recoveredEmail: EMAIL }, EMAIL), 'RegisterPhoto')
  // Dados no aparelho são de outra pessoa
  assert.equal(
    registrationRouteToResume({ ...filled, email: 'outra@teste.dev', recoveredEmail: EMAIL }, EMAIL),
    'CompleteProfile',
  )
})
