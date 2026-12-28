import './src/i18n'
import { NavigationContainer } from '@react-navigation/native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'

import { AnimatedSplash } from './src/components/AnimatedSplash'
import { linking } from './src/navigation/linking'
import { RootNavigator } from './src/navigation/RootNavigator'
import { AlertHost } from './src/lib/alert'
import { resumeRecovery } from './src/lib/recovery'
import { resumeRegistration } from './src/lib/registration'
import { supabase } from './src/lib/supabase'
import { useAuthStore } from './src/store/useAuthStore'
import { useRegisterStore } from './src/store/useRegisterStore'

// Mantém a splash nativa visível até os assets estarem prontos
SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient()

export default function App() {
  const [appReady, setAppReady] = useState(false)
  const [splashDone, setSplashDone] = useState(false)

  // Aguarda o zustand terminar de hidratar o estado do AsyncStorage
  const storeHydrated = useAuthStore.persist.hasHydrated()
  const login = useAuthStore((state) => state.login)
  const logout = useAuthStore((state) => state.logout)

  useEffect(() => {
    async function prepare() {
      try {
        // Restaura sessão ativa do Supabase
        const { data: { session } } = await supabase.auth.getSession()
        await useRegisterStore.persist.rehydrate()
        if (!session) {
          await resumeRecovery()
        } else if (!(await resumeRegistration(session))) {
          login(session.access_token)
        }

        // Listener para mudanças de sessão (logout, token refresh)
        // Ignora SIGNED_IN durante o fluxo de cadastro — o login acontece no último passo
        supabase.auth.onAuthStateChange((_event, session) => {
          const { isInRegistrationFlow } = useRegisterStore.getState()
          if (session && !isInRegistrationFlow) {
            login(session.access_token)
          } else if (!session) {
            logout()
          }
        })
      } catch (e) {
        console.warn(e)
      } finally {
        setAppReady(true)
      }
    }

    prepare()
  }, [])

  const onLayoutReady = useCallback(async () => {
    if (appReady) {
      // Esconde a splash nativa — o AnimatedSplash cobre a transição
      await SplashScreen.hideAsync()
    }
  }, [appReady])

  // Não renderiza nada até o store estar hidratado e os assets prontos
  if (!appReady || !storeHydrated) return null

  return (
    <QueryClientProvider client={queryClient}>
      <View style={{ flex: 1 }} onLayout={onLayoutReady}>
        <NavigationContainer linking={linking} documentTitle={{ formatter: () => 'KLOT' }}>
          <StatusBar style="auto" />
          <RootNavigator />
        </NavigationContainer>

        <AlertHost />

        {!splashDone && (
          <AnimatedSplash onAnimationEnd={() => setSplashDone(true)} />
        )}
      </View>
    </QueryClientProvider>
  )
}
