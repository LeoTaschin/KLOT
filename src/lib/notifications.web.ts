export { notifyUser } from './notifyUser'

// A versão web não recebe push. Não pede permissão nem altera o push_token,
// que continua valendo para o app instalado da mesma pessoa.
export async function registerForPushNotifications(): Promise<void> {}
