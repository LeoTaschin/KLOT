/**
 * Divide um valor em centavos entre as pessoas, sem perder nenhum centavo.
 * O que sobra da divisão fica com quem pagou ou, se essa pessoa não participa,
 * é distribuído de um em um centavo entre as primeiras.
 */
export function splitAmount(totalCents: number, personIds: string[], payerId: string): Map<string, number> {
  if (personIds.length === 0) return new Map()

  const share = Math.floor(totalCents / personIds.length)
  const remainder = totalCents - share * personIds.length
  const payerIsIn = personIds.includes(payerId)

  return new Map(
    personIds.map((id, index) => {
      const extra = payerIsIn ? (id === payerId ? remainder : 0) : index < remainder ? 1 : 0
      return [id, share + extra]
    })
  )
}
