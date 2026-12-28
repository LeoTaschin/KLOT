import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardEvent,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'

import { KlotLogo } from '../../../components/KlotLogo'
import { EyeIcon, EyeOffIcon, Input, Text } from '../../../components/ui'
import { Colors, Radius, Shadows, Spacing } from '../../../constants/theme'
import { discardRecovery, saveRecoveredPassword } from '../../../lib/recovery'
import { leaveRegistration } from '../../../lib/registration'
import { supabase } from '../../../lib/supabase'
import { useRecoveryStore } from '../../../store/useRecoveryStore'
import { recoveryErrorKey } from '../../../utils/recovery'
import type { AuthScreenProps } from '../../../navigation/types'

// ═══════════════════════════════════════════════════════════════════
// COMPONENTE
// ═══════════════════════════════════════════════════════════════════

/** Etapa da senha no cadastro e, na rota RecoverPassword, na recuperação de senha. */
export function RegisterPasswordScreen({
  navigation,
  route,
}: AuthScreenProps<'RegisterPassword' | 'RecoverPassword'>) {
  const { t } = useTranslation()
  const { bottom: bottomInset } = useSafeAreaInsets()
  const isRecovery = route.name === 'RecoverPassword'

  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const footerBottom = useRef(new Animated.Value(0)).current

  // ── Recuperação de senha ─────────────────────────────────────────

  const isMounted = useRef(true)
  const isSaving = useRef(false)

  useEffect(() => {
    isMounted.current = true
    if (!isRecovery) return
    // O "avançar" do navegador pode trazer de volta uma recuperação já encerrada
    if (useRecoveryStore.getState().step !== 'password') navigation.replace('ForgotPassword')

    // Sair sem salvar encerra a sessão criada pelo código
    return () => {
      isMounted.current = false
      if (!isSaving.current && useRecoveryStore.getState().step === 'password') discardRecovery()
    }
  }, [])

  // ── Animação de teclado ──────────────────────────────────────────

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

    const onShow = (e: KeyboardEvent) => {
      Animated.timing(footerBottom, {
        toValue: e.endCoordinates.height - bottomInset,
        duration: e.duration || 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start()
    }
    const onHide = (e: KeyboardEvent) => {
      Animated.timing(footerBottom, {
        toValue: 0,
        duration: e.duration || 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start()
    }

    const showSub = Keyboard.addListener(showEvent, onShow)
    const hideSub = Keyboard.addListener(hideEvent, onHide)
    return () => { showSub.remove(); hideSub.remove() }
  }, [])

  // ── Handlers ─────────────────────────────────────────────────────

  const isPasswordValid = password.length >= 8

  const handleBack = () => {
    // Ao retomar o cadastro ou a recuperação esta é a primeira tela
    if (navigation.canGoBack()) navigation.goBack()
    else if (isRecovery) navigation.replace('ForgotPassword')
    else leaveRegistration()
  }

  const handleSaveRecovery = async () => {
    isSaving.current = true
    try {
      const nextRoute = await saveRecoveredPassword(password)
      // Sem próxima etapa, o login já trocou para as telas do app
      if (nextRoute) navigation.reset({ index: 0, routes: [{ name: nextRoute }] })
    } catch (e) {
      setError(t(`auth.forgotPassword.${recoveryErrorKey(e)}`))
      if (!isMounted.current) discardRecovery()
    } finally {
      isSaving.current = false
      setLoading(false)
    }
  }

  const handleNext = async () => {
    if (loading) return
    if (!isPasswordValid) {
      setError(t('auth.register.password.errorTooShort'))
      return
    }

    setLoading(true)
    setError(null)
    if (isRecovery) return handleSaveRecovery()
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      // Ao retomar o cadastro a senha pode já ter sido salva: segue em frente
      if (updateError && updateError.code !== 'same_password') throw updateError
      navigation.navigate('RegisterPhoto')
    } catch {
      setError(t('auth.register.password.errorGeneric'))
    } finally {
      setLoading(false)
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={12}>
          <Text variant="h2" color={Colors.neutral.primary}>‹</Text>
        </TouchableOpacity>
        <KlotLogo size={40} />
        <View style={styles.backButton} />
      </View>

      {/* ── Conteúdo ── */}
      <View style={styles.content}>
        <Text variant="h1" color={Colors.neutral.primary} style={styles.title}>
          {t(isRecovery ? 'auth.forgotPassword.passwordTitle' : 'auth.register.password.title')}
        </Text>

        <Text variant="body" color={Colors.neutral.secondary} style={styles.subtitle}>
          {t('auth.register.password.subtitle')}
        </Text>

        <Input
          label={t('auth.register.password.password')}
          value={password}
          onChangeText={(v) => { setPassword(v); setError(null) }}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          returnKeyType="done"
          onSubmitEditing={handleNext}
          error={error}
          autoFocus
          rightElement={
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </TouchableOpacity>
          }
        />
      </View>

      {/* ── Rodapé animado ── */}
      <Animated.View style={[styles.footerWrap, { bottom: footerBottom }]}>
        <TouchableOpacity
          onPress={handleNext}
          disabled={!isPasswordValid || loading}
          style={[styles.nextButton, (!isPasswordValid || loading) && styles.nextButtonDisabled]}
          activeOpacity={0.8}
        >
          <Text variant="label" color={Colors.neutral.white} weight="600">
            {loading ? t('common.loading') : t(isRecovery ? 'auth.forgotPassword.save' : 'auth.register.password.next')}
          </Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  )
}

// ═══════════════════════════════════════════════════════════════════
// ESTILOS
// ═══════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.neutral.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  backButton: {
    width: 40,
    alignItems: 'flex-start',
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: 100,
  },
  title: {
    marginBottom: Spacing.md,
  },
  subtitle: {
    marginBottom: Spacing.xxl,
  },
  footerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.neutral.white,
  },
  nextButton: {
    backgroundColor: Colors.brand.primary,
    paddingVertical: Spacing.md,
    borderRadius: Radius.full,
    alignItems: 'center',
    ...Shadows.sm,
  },
  nextButtonDisabled: {
    opacity: 0.35,
  },
})
