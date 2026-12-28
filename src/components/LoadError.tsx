import React from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { Colors, Spacing } from '../constants/theme'
import { Text } from './ui'

interface Props {
  message: string
  onRetry: () => void
}

export function LoadError({ message, onRetry }: Props) {
  return (
    <View style={styles.container}>
      <Text variant="body" color={Colors.neutral.secondary} style={styles.message}>
        {message}
      </Text>
      <TouchableOpacity onPress={onRetry} hitSlop={12} activeOpacity={0.7}>
        <Text variant="label" color={Colors.brand.primary} weight="700">
          Tentar de novo
        </Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  message: {
    textAlign: 'center',
  },
})
