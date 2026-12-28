import assert from 'node:assert/strict'
import { test } from 'node:test'

import { splitAmount } from './splitAmount.ts'

test('grupo de 3: quem pagou também entra na divisão', () => {
  assert.deepEqual([...splitAmount(9000, ['eu', 'bia', 'caio'], 'eu')], [['eu', 3000], ['bia', 3000], ['caio', 3000]])
})

test('os centavos que sobram ficam com quem pagou', () => {
  assert.deepEqual([...splitAmount(10001, ['bia', 'eu', 'caio'], 'eu')], [['bia', 3333], ['eu', 3335], ['caio', 3333]])
})

test('sem quem pagou, os centavos são distribuídos entre os outros', () => {
  assert.deepEqual([...splitAmount(10001, ['bia', 'caio'], 'eu')], [['bia', 5001], ['caio', 5000]])
})

test('ninguém selecionado', () => {
  assert.equal(splitAmount(9000, [], 'eu').size, 0)
})

test('a soma das partes é sempre o total', () => {
  for (let people = 1; people <= 12; people++) {
    const ids = Array.from({ length: people }, (_, i) => `p${i}`)
    for (const total of [1, 99, 100, 1000, 12345]) {
      for (const payer of ['p0', 'fora']) {
        const sum = [...splitAmount(total, ids, payer).values()].reduce((a, b) => a + b, 0)
        assert.equal(sum, total)
      }
    }
  }
})
