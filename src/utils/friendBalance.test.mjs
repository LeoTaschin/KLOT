// Rodar com `npm test` (Node 22.18+ lê TypeScript sem compilar).
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { computeFriendBalance, sumAmounts } from './friendBalance.ts'

// Banco falso: cada despesa gera um split em aberto de `payer` para `debtor`.
function ledger() {
  const rows = []
  const add = (payer, debtor, amount, category, date) =>
    rows.push({ payer, debtor, split: { id: `s${rows.length + 1}`, amount, expenses: { title: category, category, date } } })
  const between = (debtor, payer) =>
    rows.filter((r) => r.debtor === debtor && r.payer === payer).map((r) => r.split)

  return {
    owes: (debtor, payer, amount, date = '2026-12-01', category = 'comida') =>
      add(payer, debtor, amount, category, date),
    pays: (payer, receiver, amount, date = '2026-12-20') =>
      add(payer, receiver, amount, 'pagamento', date),
    balance: (me, friend) => computeFriendBalance(between(friend, me), between(me, friend)),
  }
}

/** O que um paga é o que o outro cobra, e as linhas somam o total. */
function check(db, debtor, creditor, expected) {
  const mine = db.balance(debtor, creditor)
  const theirs = db.balance(creditor, debtor)
  assert.equal(mine.net, expected === 0 ? 0 : -expected)
  assert.equal(theirs.net, expected)
  assert.equal(mine.toPay.total, expected)
  assert.equal(theirs.toCharge.total, expected)
  assert.equal(mine.toCharge.total, 0)
  assert.equal(theirs.toPay.total, 0)
  for (const side of [mine.toPay, mine.toCharge, theirs.toPay, theirs.toCharge]) {
    assert.equal(sumAmounts([...side.debts, { amount: side.overpaid }]), side.total)
    assert.ok(side.debts.every((d) => d.title !== 'pagamento' && d.amount > 0))
  }
  return { mine, theirs }
}

for (const [debtor, creditor] of [['ana', 'bia'], ['bia', 'ana']]) {
  const suffix = `(${debtor} deve a ${creditor})`

  test(`caso observado: dívida oposta já paga não entra no total ${suffix}`, () => {
    const db = ledger()
    db.owes(debtor, creditor, 45.5)
    db.owes(creditor, debtor, 70)
    db.pays(creditor, debtor, 70)
    const { mine, theirs } = check(db, debtor, creditor, 45.5)
    assert.equal(mine.toPay.debts.length, 1)
    assert.equal(theirs.toCharge.debts.length, 1)
  })

  test(`dívidas nos dois sentidos se descontam ${suffix}`, () => {
    const db = ledger()
    db.owes(debtor, creditor, 100)
    db.owes(creditor, debtor, 30)
    const { mine } = check(db, debtor, creditor, 70)
    assert.equal(mine.toPay.debts[0].originalAmount, 100)
    assert.equal(mine.toPay.hasDiscount, true)
  })

  test(`pagamento parcial abate da dívida mais antiga ${suffix}`, () => {
    const db = ledger()
    db.owes(debtor, creditor, 40, '2026-12-10')
    db.owes(debtor, creditor, 50, '2026-11-10')
    db.pays(debtor, creditor, 60)
    const { mine } = check(db, debtor, creditor, 30)
    assert.deepEqual(
      mine.toPay.debts.map((d) => [d.date, d.amount, d.originalAmount]),
      [['2026-12-10', 30, 40]]
    )
  })

  test(`pagar tudo zera o saldo e a lista ${suffix}`, () => {
    const db = ledger()
    db.owes(debtor, creditor, 33.33)
    db.owes(debtor, creditor, '0.10')
    db.owes(debtor, creditor, 0.2)
    db.owes(creditor, debtor, 10.01)
    db.pays(debtor, creditor, db.balance(debtor, creditor).toPay.total)
    const { mine, theirs } = check(db, debtor, creditor, 0)
    assert.equal(mine.toPay.debts.length + theirs.toCharge.debts.length, 0)
  })

  test(`pagamento a mais inverte o saldo sem virar dívida ${suffix}`, () => {
    const db = ledger()
    db.owes(creditor, debtor, 50)
    db.pays(creditor, debtor, 80)
    const { mine } = check(db, debtor, creditor, 30)
    assert.equal(mine.toPay.debts.length, 0)
    assert.equal(mine.toPay.overpaid, 30)
  })
}

test('sem lançamentos, estão quites', () => {
  check(ledger(), 'ana', 'bia', 0)
})

test('despesa sem categoria conta como dívida', () => {
  const db = ledger()
  db.owes('ana', 'bia', 12, '2026-12-01', null)
  assert.equal(db.balance('ana', 'bia').toPay.debts.length, 1)
})
