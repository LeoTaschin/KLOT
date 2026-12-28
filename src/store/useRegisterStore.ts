import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

interface RegisterState {
  // Dados coletados durante o fluxo
  name: string
  email: string
  birthdate: string       // formato DD/MM/YYYY
  photoUri: string | null
  username: string

  // Sessão criada após verificação do OTP
  sessionToken: string | null
  userId: string | null

  // E-mail de quem recuperou a senha e pode ter ficado com o cadastro incompleto
  recoveredEmail: string

  // Impede o auto-login do onAuthStateChange enquanto o cadastro não terminou
  isInRegistrationFlow: boolean

  setName: (name: string) => void
  setEmail: (email: string) => void
  setBirthdate: (birthdate: string) => void
  setPhotoUri: (uri: string | null) => void
  setUsername: (username: string) => void
  setSession: (token: string, userId: string) => void
  setRecoveredEmail: (email: string) => void
  setInRegistrationFlow: (value: boolean) => void
  reset: () => void
}

const initial = {
  name: '',
  email: '',
  birthdate: '',
  photoUri: null,
  username: '',
  sessionToken: null,
  userId: null,
  recoveredEmail: '',
  isInRegistrationFlow: false,
}

export const useRegisterStore = create<RegisterState>()(persist((set) => ({
  ...initial,
  setName: (name) => set({ name }),
  setEmail: (email) => set({ email }),
  setBirthdate: (birthdate) => set({ birthdate }),
  setPhotoUri: (photoUri) => set({ photoUri }),
  setUsername: (username) => set({ username }),
  setSession: (sessionToken, userId) => set({ sessionToken, userId }),
  setRecoveredEmail: (recoveredEmail) => set({ recoveredEmail }),
  setInRegistrationFlow: (isInRegistrationFlow) => set({ isInRegistrationFlow }),
  reset: () => set(initial),
}), {
  name: 'klot-register',
  storage: createJSONStorage(() => AsyncStorage),
  // Só o necessário para retomar o cadastro se o app for recarregado.
  // A senha nunca passa por aqui.
  partialize: ({ name, email, birthdate, recoveredEmail }) => ({ name, email, birthdate, recoveredEmail }),
}))
