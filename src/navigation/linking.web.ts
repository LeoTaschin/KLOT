import {
  getPathFromState,
  getStateFromPath,
  type LinkingOptions,
} from '@react-navigation/native'

import type { RootParamList } from './types'

const config = {
  screens: {
    Welcome: 'bem-vindo',
    Auth: {
      screens: {
        Login: 'entrar',
        RegisterInfo: 'cadastro',
        RegisterVerify: 'cadastro/codigo',
        RegisterPassword: 'cadastro/senha',
        RegisterPhoto: 'cadastro/foto',
        RegisterUsername: 'cadastro/usuario',
        CompleteProfile: 'cadastro/dados',
        ForgotPassword: 'recuperar-senha',
        RecoverVerify: 'recuperar-senha/codigo',
        RecoverPassword: 'recuperar-senha/nova-senha',
      },
    },
    App: {
      initialRouteName: 'Tabs',
      screens: {
        Tabs: {
          screens: { Home: '', Grupos: 'grupos', Contas: 'contas', Profile: 'perfil' },
        },
        AddFriend: 'adicionar-amigo',
        FriendProfile: 'amigo',
        GroupDetails: 'grupo',
        EditProfile: 'perfil/editar',
        PixSettings: 'perfil/pix',
        Notifications: 'perfil/notificacoes',
        ChangeName: 'perfil/nome',
        ChangeUsername: 'perfil/usuario',
        DebtDetail: 'divida',
        ReceivePix: 'receber',
        GroupFlow: {
          screens: {
            CreateGroupName: 'novo-grupo',
            CreateGroupMembers: 'novo-grupo/membros',
            CreateGroupReview: 'novo-grupo/revisao',
          },
        },
        DebtFlow: {
          screens: {
            DebtSelector: 'nova-divida',
            DebtValue: 'nova-divida/valor',
            DebtReviewIndividual: 'nova-divida/amigo',
            DebtReviewGroup: 'nova-divida/grupo',
          },
        },
        PaymentFlow: {
          screens: {
            PaymentSelectMode: 'pagar',
            PaymentValueSelector: 'pagar/valor',
            PaymentPix: 'pagar/pix',
          },
        },
        ChargeFlow: {
          screens: {
            ChargeSelectMode: 'cobrar',
            ChargeValueSelector: 'cobrar/valor',
            ChargeQRCode: 'cobrar/qrcode',
            ChargeNotificationConfirm: 'cobrar/confirmacao',
          },
        },
      },
    },
  },
} as const

// Telas que funcionam sem parâmetros e podem ser abertas direto pela URL
const REOPENABLE_PATHS = new Set([
  'grupos',
  'contas',
  'perfil',
  'adicionar-amigo',
  'perfil/editar',
  'perfil/pix',
  'perfil/notificacoes',
  'perfil/nome',
  'perfil/usuario',
  'novo-grupo',
  'nova-divida',
])

export const linking: LinkingOptions<RootParamList> = {
  prefixes: [],
  config: config as unknown as LinkingOptions<RootParamList>['config'],

  // As telas recebem chave PIX, nomes e valores como parâmetros. Eles nunca vão
  // para a URL, que fica no histórico; voltar/avançar usa o estado em memória.
  getPathFromState: (state, options) => getPathFromState(state, options).split('?')[0],

  // Ao recarregar uma tela que depende de parâmetros, volta para o início
  getStateFromPath: (path, options) => {
    const clean = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '')
    return REOPENABLE_PATHS.has(clean) ? getStateFromPath(clean, options) : undefined
  },
}
