import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  Animated,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'

import { DebtDetailItem, type DebtDetail } from '../../components/DebtDetailItem'
import { LoadError } from '../../components/LoadError'
import { ScreenTransition } from '../../components/ScreenTransition'
import { Text } from '../../components/ui'
import { Colors, Radius, Shadows, Spacing } from '../../constants/theme'
import { fetchAllBalances } from '../../lib/friendBalance'
import { supabase } from '../../lib/supabase'
import type { TabScreenProps } from '../../navigation/types'
import { toDebtDetails } from '../../utils/friendBalance'

// ═══════════════════════════════════════════════════════════════════
// TIPOS
// ═══════════════════════════════════════════════════════════════════

type Direction = 'owe' | 'credit'
type ChipId = 'all' | 'individual' | string

interface Chip {
  id: ChipId
  label: string
}

interface Section {
  title: string
  data: DebtDetail[]
}

// ═══════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════

const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

function getPeriodKey(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const startOfWeek = new Date(now)
  const day = now.getDay()
  startOfWeek.setDate(now.getDate() - (day === 0 ? 6 : day - 1))
  startOfWeek.setHours(0, 0, 0, 0)
  if (date >= startOfWeek) return 'Esta semana'
  return `${MONTHS_PT[date.getMonth()]} ${date.getFullYear()}`
}

function groupByPeriod(items: DebtDetail[]): Section[] {
  const map = new Map<string, DebtDetail[]>()
  for (const item of items) {
    const key = getPeriodKey(item.date)
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(item)
  }
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }))
}

// ═══════════════════════════════════════════════════════════════════
// COMPONENTE
// ═══════════════════════════════════════════════════════════════════

export function ContasScreen({ navigation }: TabScreenProps<'Contas'>) {
  const [direction, setDirection] = useState<Direction>('owe')
  const slideAnim = useRef(new Animated.Value(0)).current
  const [selectedChip, setSelectedChip] = useState<ChipId>('all')
  const [oweItems, setOweItems] = useState<DebtDetail[]>([])
  const [creditItems, setCreditItems] = useState<DebtDetail[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const fetchDebts = useCallback(async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const balances = await fetchAllBalances(user.id)
      const personIds = Array.from(balances.keys())
      const groupIds = Array.from(new Set(
        Array.from(balances.values())
          .flatMap((b) => [...b.toPay.debts, ...b.toCharge.debts])
          .map((d) => d.groupId)
          .filter((id): id is string => id !== null)
      ))

      const [profilesRes, groupsRes] = await Promise.all([
        personIds.length > 0
          ? supabase.from('profiles').select('id, name, avatar_url').in('id', personIds)
          : null,
        groupIds.length > 0
          ? supabase.from('groups').select('id, name').in('id', groupIds)
          : null,
      ])
      const profiles = new Map((profilesRes?.data ?? []).map((p: any) => [p.id, p]))
      const groupNames = Object.fromEntries((groupsRes?.data ?? []).map((g: any) => [g.id, g.name]))

      const items = personIds.flatMap((id) => toDebtDetails(
        balances.get(id)!,
        { id, name: profiles.get(id)?.name ?? '', avatarUrl: profiles.get(id)?.avatar_url ?? null },
        groupNames
      ))
      setOweItems(items.filter((item) => item.direction === 'owe'))
      setCreditItems(items.filter((item) => item.direction === 'credit'))
    } catch (err) {
      console.error('ContasScreen fetchDebts error:', err)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      fetchDebts()
    }, [fetchDebts])
  )

  const chips = useMemo<Chip[]>(() => {
    const base: Chip[] = [
      { id: 'all', label: 'Todos' },
      { id: 'individual', label: 'Individual' },
    ]
    const items = direction === 'owe' ? oweItems : creditItems
    const seen = new Set<string>()
    for (const item of items) {
      if (item.groupId && item.groupName && !seen.has(item.groupId)) {
        seen.add(item.groupId)
        base.push({ id: item.groupId, label: item.groupName })
      }
    }
    return base
  }, [direction, oweItems, creditItems])

  // Um grupo quitado some dos filtros; sem isso a lista ficaria vazia
  const activeChip = chips.some((chip) => chip.id === selectedChip) ? selectedChip : 'all'

  const handleDirectionChange = (dir: Direction) => {
    setDirection(dir)
    setSelectedChip('all')
    Animated.spring(slideAnim, {
      toValue: dir === 'owe' ? 0 : 1,
      useNativeDriver: false,
      damping: 20,
      stiffness: 200,
    }).start()
  }

  const sections = useMemo<Section[]>(() => {
    const items = direction === 'owe' ? oweItems : creditItems
    const filtered = items.filter((item) => {
      if (activeChip === 'all') return true
      if (activeChip === 'individual') return !item.groupId
      return item.groupId === activeChip
    })
    const sorted = [...filtered].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    )
    return groupByPeriod(sorted)
  }, [direction, oweItems, creditItems, activeChip])

  const handlePress = (item: DebtDetail) => {
    navigation.navigate('DebtDetail', item)
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenTransition>
        <View style={styles.flex}>

          {/* ── Header ── */}
          <View style={styles.header}>
            <Text variant="h1" color={Colors.neutral.primary} weight="800">
              Contas
            </Text>
            <Text variant="body" color={Colors.neutral.secondary}>
              Veja o que você deve e o que te devem
            </Text>
          </View>

          {/* ── Toggle Você deve / Te devem ── */}
          <View style={styles.selector}>
            <Animated.View
              style={[
                styles.selectorPill,
                {
                  left: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['2%', '50%'],
                  }),
                },
              ]}
            />
            <TouchableOpacity
              style={styles.selectorItem}
              onPress={() => handleDirectionChange('owe')}
              activeOpacity={0.8}
            >
              <Text
                variant="label"
                color={direction === 'owe' ? Colors.brand.primary : Colors.neutral.placeholder}
                weight={direction === 'owe' ? '600' : '400'}
              >
                Você deve
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.selectorItem}
              onPress={() => handleDirectionChange('credit')}
              activeOpacity={0.8}
            >
              <Text
                variant="label"
                color={direction === 'credit' ? Colors.brand.primary : Colors.neutral.placeholder}
                weight={direction === 'credit' ? '600' : '400'}
              >
                Te devem
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── Lista agrupada por período ── */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          >
            {/* Chips de filtro */}
            <View style={styles.chipsRow}>
              {chips.map((chip) => (
                <TouchableOpacity
                  key={chip.id}
                  style={[styles.chip, activeChip === chip.id && styles.chipActive]}
                  onPress={() => setSelectedChip(chip.id)}
                  activeOpacity={0.7}
                >
                  <Text
                    variant="caption"
                    color={activeChip === chip.id ? Colors.brand.primary : Colors.neutral.secondary}
                    weight={activeChip === chip.id ? '600' : '400'}
                  >
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Sem o saldo, uma lista vazia pareceria "sem dívidas" */}
            {loadError && (
              <LoadError message="Não foi possível carregar suas contas." onRetry={fetchDebts} />
            )}

            {/* Seções por período */}
            {!loadError && sections.map((section) => (
              <View key={section.title} style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text variant="caption" color={Colors.neutral.secondary} weight="600">
                    {section.title.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.sectionCard}>
                  {section.data.map((item, i) => (
                    <React.Fragment key={item.id}>
                      {i > 0 && <View style={styles.divider} />}
                      <DebtDetailItem item={item} onPress={handlePress} />
                    </React.Fragment>
                  ))}
                </View>
              </View>
            ))}

            {/* Estado vazio */}
            {!loading && !loadError && sections.length === 0 && (
              <View style={styles.empty}>
                <Text variant="body" color={Colors.neutral.placeholder}>
                  {direction === 'owe' ? 'Nenhuma dívida pendente' : 'Ninguém te deve nada'}
                </Text>
              </View>
            )}
          </ScrollView>

        </View>
      </ScreenTransition>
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
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.xs,
    marginBottom: Spacing.xs,
  },

  // Seletor
  selector: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    backgroundColor: Colors.neutral.surface,
    borderRadius: Radius.full,
    padding: 4,
    position: 'relative',
    height: 48,
  },
  selectorPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    width: '48%',
    backgroundColor: Colors.neutral.white,
    borderRadius: Radius.full,
    ...Shadows.sm,
  },
  selectorItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },

  // Chips
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.neutral.border,
    backgroundColor: Colors.neutral.white,
  },
  chipActive: {
    borderColor: Colors.brand.primary,
    backgroundColor: Colors.brand.xlight,
  },

  // Lista
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 100, // espaço para a barra inferior flutuante
    gap: Spacing.md,
  },

  // Seção estilo extrato
  section: {
    gap: Spacing.xs,
  },
  sectionHeader: {
    paddingLeft: 2,
    paddingBottom: Spacing.xs,
  },
  sectionCard: {
    backgroundColor: Colors.neutral.white,
    borderRadius: Radius.xl,
    borderWidth: 0.5,
    borderColor: Colors.neutral.border,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.neutral.border,
    marginLeft: 72, // Spacing.md(16) + avatar(40) + gap(16)
  },

  // Vazia
  empty: {
    marginTop: Spacing.xl,
    alignItems: 'center',
  },
})
