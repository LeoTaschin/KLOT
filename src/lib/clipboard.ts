import * as Clipboard from 'expo-clipboard'

import { showAlert } from './alert'

/** Copia o texto e devolve se deu certo. Avisa o usuário em caso de falha. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (await Clipboard.setStringAsync(text)) return true
  } catch {
    // cai no aviso abaixo
  }
  showAlert('Não foi possível copiar', 'Selecione o texto e copie manualmente.')
  return false
}
