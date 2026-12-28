import React from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'

import { PersonIcon, Text } from './ui'
import { Colors, Radius, Spacing } from '../constants/theme'

export interface DebtDetail {
  id: string
  title: string
  category: string
  /** Quanto ainda falta desta dívida. */
  amount: number
  /** Valor original, quando parte já foi paga ou compensada. */
  originalAmount?: number
  personName: string
  avatarUrl: string | null
  groupId: string | null
  groupName: string | null
  direction: 'owe' | 'credit'
  date: string
}

interface Props {
  item: DebtDetail
  onPress?: (item: DebtDetail) => void
}

export function DebtDetailItem({ item, onPress }: Props) {
  const firstName = item.personName.split(' ')[0]
  const amountStr = `R$ ${item.amount.toFixed(2).replace('.', ',')}`
  const isOwe = item.direction === 'owe'
  const amountColor = isOwe ? Colors.status.debt : Colors.status.credit
  const isPartial = item.originalAmount !== undefined && item.amount < item.originalAmount
  const subtitle =
    item.category === 'pagamento'
      ? isOwe ? `${firstName} te pagou a mais` : `${firstName} recebeu a mais`
      : isOwe ? `Pago por ${firstName}` : `${firstName} te deve`
  const dateStr = new Date(item.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress?.(item)}
      activeOpacity={0.75}
    >
      {item.avatarUrl ? (
        <Image source={{ uri: item.avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <PersonIcon size={18} color={Colors.neutral.placeholder} />
        </View>
      )}

      <View style={styles.info}>
        <Text variant="label" color={Colors.neutral.primary} weight="600" numberOfLines={1}>
          {item.title}
        </Text>
        <Text variant="caption" color={Colors.neutral.secondary} numberOfLines={1}>
          {subtitle}
        </Text>
        {isPartial && (
          <Text variant="caption" color={Colors.neutral.secondary} numberOfLines={1}>
            {`Restante de R$ ${item.originalAmount!.toFixed(2).replace('.', ',')}`}
          </Text>
        )}
        {item.groupName && (
          <View style={styles.groupBadge}>
            <Text style={styles.groupBadgeText} numberOfLines={1}>
              {item.groupName}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.right}>
        <Text variant="label" color={amountColor} weight="700">
          {amountStr}
        </Text>
        <Text variant="caption" color={Colors.neutral.secondary}>
          {dateStr}
        </Text>
      </View>
    </TouchableOpacity>
  )
}

const AVATAR_SIZE = 40

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    flexShrink: 0,
  },
  avatarFallback: {
    backgroundColor: Colors.neutral.surface,
    borderWidth: 1,
    borderColor: Colors.neutral.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  right: {
    alignItems: 'flex-end',
    gap: 2,
  },
  groupBadge: {
    alignSelf: 'flex-start',
    marginTop: 3,
    backgroundColor: Colors.brand.xlight,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.brand.light,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  groupBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.brand.primary,
  },
})
