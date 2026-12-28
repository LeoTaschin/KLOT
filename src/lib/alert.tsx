import { Alert, type AlertButton } from 'react-native'

export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  Alert.alert(title, message, buttons)
}

// No nativo o alerta é do sistema; só a web precisa de um host na raiz (alert.web.tsx).
// Este arquivo é .tsx porque o Metro daria preferência a um alert.ts sobre o alert.web.tsx.
export function AlertHost() {
  return null
}
