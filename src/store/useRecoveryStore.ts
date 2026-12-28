import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { RecoveryStep } from '../utils/recovery'

interface RecoveryState {
  email: string
  // Etapa em andamento; null quando a pessoa saiu da recuperação
  step: RecoveryStep | null
  requestedAt: number // último envio do código, em ms
}

const initial: RecoveryState = { email: '', step: null, requestedAt: 0 }

/** Permite retomar a recuperação se o app for recarregado. A senha nunca passa por aqui. */
export const useRecoveryStore = create<RecoveryState & { reset: () => void }>()(
  persist(
    (set) => ({ ...initial, reset: () => set(initial) }),
    {
      name: 'klot-recovery',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ email, step, requestedAt }) => ({ email, step, requestedAt }),
    },
  ),
)
