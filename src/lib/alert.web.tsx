import { useEffect, useState } from 'react'
import { Modal, StyleSheet, TouchableOpacity, View, type AlertButton } from 'react-native'

import { Text } from '../components/ui'
import { Colors, Radius, Shadows, Spacing } from '../constants/theme'

// O Alert do react-native-web é uma função vazia. Aqui os alertas entram em uma
// fila e são exibidos pelo AlertHost, montado uma única vez no App.

interface AlertRequest {
  id: number
  title: string
  message?: string
  buttons: AlertButton[]
}

let queue: AlertRequest[] = []
let nextId = 1
let notifyHost: (() => void) | null = null

export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  queue = [
    ...queue,
    { id: nextId++, title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] },
  ]
  notifyHost?.()
}

export function AlertHost() {
  const [current, setCurrent] = useState<AlertRequest | undefined>(queue[0])

  useEffect(() => {
    notifyHost = () => setCurrent(queue[0])
    notifyHost()
    return () => { notifyHost = null }
  }, [])

  // Montado só quando há alerta, para ficar acima de outros modais já abertos
  if (!current) return null

  function press(button?: AlertButton) {
    queue = queue.slice(1)
    setCurrent(queue[0])
    button?.onPress?.()
  }

  function handleRequestClose() {
    // Esc equivale a cancelar; com um só botão, equivale a ele
    const { buttons } = current!
    const cancel = buttons.find((b) => b.style === 'cancel')
    if (cancel) press(cancel)
    else if (buttons.length === 1) press(buttons[0])
  }

  return (
    <Modal key={current.id} visible transparent animationType="fade" onRequestClose={handleRequestClose}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert">
          <Text variant="h3" color={Colors.neutral.primary} weight="700" style={styles.text}>
            {current.title}
          </Text>
          {current.message ? (
            <Text variant="body" color={Colors.neutral.secondary} style={styles.text}>
              {current.message}
            </Text>
          ) : null}

          <View style={styles.actions}>
            {current.buttons.map((button, i) => {
              const isCancel = button.style === 'cancel'
              const isDestructive = button.style === 'destructive'
              return (
                <TouchableOpacity
                  key={i}
                  accessibilityRole="button"
                  onPress={() => press(button)}
                  activeOpacity={0.7}
                  style={[
                    styles.button,
                    isCancel && styles.buttonCancel,
                    isDestructive && styles.buttonDestructive,
                  ]}
                >
                  <Text
                    variant="label"
                    weight="700"
                    color={isCancel ? Colors.neutral.secondary : Colors.neutral.white}
                  >
                    {button.text ?? 'OK'}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderRadius: Radius.xl,
    backgroundColor: Colors.neutral.white,
    ...Shadows.lg,
  },
  text: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  button: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.brand.primary,
    backgroundColor: Colors.brand.primary,
  },
  buttonCancel: {
    borderColor: Colors.neutral.border,
    backgroundColor: Colors.neutral.white,
  },
  buttonDestructive: {
    borderColor: Colors.status.debt,
    backgroundColor: Colors.status.debt,
  },
})
