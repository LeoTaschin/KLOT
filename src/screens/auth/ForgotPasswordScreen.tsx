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

import { KlotLogo } from '../../components/KlotLogo'
import { ClearIcon, Input, Text } from '../../components/ui'
import { Colors, Radius, Shadows, Spacing } from '../../constants/theme'
import { startRecovery } from '../../lib/recovery'
import { useRecoveryStore } from '../../store/useRecoveryStore'
import { recoveryErrorKey } from '../../utils/recovery'
import type { AuthScreenProps } from '../../navigation/types'

// ═══════════════════════════════════════════════════════════════════
// COMPONENTE
// ═══════════════════════════════════════════════════════════════════

export function ForgotPasswordScreen({ navigation, route }: AuthScreenProps<'ForgotPassword'>) {
  const { t } = useTranslation()
  const { bottom: bottomInset } = useSafeAreaInsets()

  const [email, setEmail] = useState(
    () => route.params?.email || useRecoveryStore.getState().email,
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const footerBottom = useRef(new Animated.Value(0)).current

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

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  const handleBack = () => {
    // Ao retomar uma recuperação não há tela anterior
    if (navigation.canGoBack()) navigation.goBack()
    else navigation.replace('Login')
  }

  const handleNext = async () => {
    if (loading) return
    if (!isEmailValid) {
      setError(t('auth.forgotPassword.errorInvalidEmail'))
      return
    }

    setLoading(true)
    setError(null)
    try {
      await startRecovery(email.trim().toLowerCase())
      navigation.navigate('RecoverVerify')
    } catch (e) {
      setError(t(`auth.forgotPassword.${recoveryErrorKey(e)}`))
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
          {t('auth.forgotPassword.title')}
        </Text>

        <Text variant="body" color={Colors.neutral.secondary} style={styles.subtitle}>
          {t('auth.forgotPassword.subtitle')}
        </Text>

        <Input
          label={t('auth.forgotPassword.email')}
          value={email}
          onChangeText={(v) => { setEmail(v); setError(null) }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleNext}
          error={error}
          rightElement={
            email.length > 0 ? (
              <TouchableOpacity onPress={() => setEmail('')} hitSlop={8}>
                <ClearIcon />
              </TouchableOpacity>
            ) : null
          }
        />
      </View>

      {/* ── Rodapé animado ── */}
      <Animated.View style={[styles.footerWrap, { bottom: footerBottom }]}>
        <TouchableOpacity
          onPress={handleNext}
          disabled={!isEmailValid || loading}
          style={[styles.nextButton, (!isEmailValid || loading) && styles.nextButtonDisabled]}
          activeOpacity={0.8}
        >
          <Text variant="label" color={Colors.neutral.white} weight="600">
            {loading ? t('common.loading') : t('auth.forgotPassword.submit')}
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
