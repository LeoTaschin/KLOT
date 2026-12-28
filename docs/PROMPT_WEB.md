# Prompt: levar o KLOT para a web

## Objetivo

Publicar o KLOT como web app, acessível por um link, para que um amigo use no fim de ano pelo navegador do celular, sem App Store. O uso principal é Safari no iPhone e Chrome no Android. No desktop basta funcionar bem em uma coluna centralizada.

Mantenha **o mesmo código Expo** para iOS, Android e web. Não reescreva em Next.js, não migre para Expo Router e não redesenhe telas. O app nativo deve continuar funcionando como hoje.

## Contexto do projeto

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict.
- React Navigation 7 (native-stack e bottom-tabs), com entrada em `index.ts` → `App.tsx` → `src/navigation/RootNavigator.tsx`.
- Zustand + AsyncStorage para sessão, Supabase para auth, banco, storage e a edge function `send-notification`.
- Cadastro: e-mail → código OTP → senha → foto → username. Login: e-mail e senha.
- `.env` tem `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Não exiba os valores nem faça commit do arquivo.

### O que já foi testado (em uma cópia do projeto)

- Com `react-dom`, `react-native-web` e `@lottiefiles/dotlottie-react` instalados, `npx expo export -p web` compila (bundle de 2,3 MB). Sem o último, falha ao resolver `lottie-react-native`.
- Welcome (com a animação) e a primeira etapa do login renderizam no navegador.
- As telas após o login **não** foram testadas. Os problemas abaixo vêm da leitura do código e das bibliotecas.

## Antes de começar

1. Há mudanças não commitadas da atualização do SDK 58 (`app.json`, `package.json`, `package-lock.json`) e a pasta `ios/` fora do git. Pergunte o que fazer com elas; não as descarte nem as misture aos commits da web.
2. Trabalhe em uma branch `feat/web`, criada a partir da branch atual.

## Etapa 1: essencial para o amigo usar

### 1.1 Dependências
Instale com `npx expo install react-dom react-native-web @lottiefiles/dotlottie-react expo-clipboard`. Em `app.json`, configure `web.bundler: "metro"` e `web.output: "single"`.

### 1.2 `Alert.alert` não faz nada na web
No `react-native-web`, `Alert.alert` é uma função vazia. Consequências:
- não dá para sair da conta (`ProfileScreen`) nem remover amigo (`FriendProfileScreen`);
- a dívida ou o grupo é salvo, mas a tela não avisa nem fecha, o que induz a salvar em duplicidade (`DebtReviewIndividualScreen`, `DebtReviewGroupScreen`, `CreateGroupReviewScreen`);
- erros e validações somem em silêncio.

Crie um `showAlert(título, mensagem, botões)` em `src/lib/` com a mesma assinatura: no nativo delega para `Alert.alert`; na web abre um modal com o visual do app, montado na raiz e visível acima dos outros modais. Substitua todos os usos (11 arquivos; encontre com `git grep "Alert\.alert" -- src`).

### 1.3 Copiar código PIX
`PaymentCheckoutScreen` usa `Share.share`, que é rejeitado em navegadores sem `navigator.share`. `ChargeQRCodeScreen` e `ReceivePixScreen` usam o `Clipboard` obsoleto do React Native. Use `expo-clipboard` nas três telas, mostre "copiado" só depois de a cópia dar certo e trate a falha. Não altere `src/utils/pixPayload.ts`.

### 1.4 Upload de foto
`EditProfileScreen` e `RegisterUsernameScreen` leem o arquivo com `expo-file-system/legacy`, que não tem implementação web, e deduzem a extensão pela URI, o que não funciona com URIs `blob:` ou `data:`. No cadastro o erro é engolido e a pessoa fica sem foto.

Extraia um único helper de upload para as duas telas. Na web, use `fetch(uri)` → `Blob` e obtenha o tipo por `blob.type`; no nativo, mantenha a leitura atual. O recorte (`allowsEditing`) não existe na web, então confira se o avatar não distorce.

### 1.5 Notificações
Não implemente push na web nesta versão. Crie `src/lib/notifications.web.ts`, em que `registerForPushNotifications` não faz nada (não pede permissão nem altera `push_token`) e `notifyUser` continua chamando a edge function, para que quem usa o app nativo receba avisos. Garanta que `expo-notifications` não entre no bundle web.

A edge function só envia cabeçalhos CORS no `OPTIONS`. Inclua-os em todas as respostas, inclusive nas de erro.

### 1.6 Recarregar a página durante o cadastro
`useRegisterStore` só existe em memória, mas a sessão do Supabase é salva após o OTP. Se a pessoa recarregar antes de terminar, `App.tsx` a considera logada, sem senha nem perfil. Detecte uma sessão sem linha em `profiles` e retome o cadastro ou encerre a sessão com uma mensagem clara. Nunca persista a senha.

### 1.7 Botão voltar do navegador
O `NavigationContainer` não tem `linking`, então o voltar do navegador pode tirar a pessoa do app. Configure-o para que voltar e avançar sigam a navegação.

**Privacidade:** as rotas recebem `pixKey`, nomes e valores em `params`, e por padrão o React Navigation os coloca na URL. Impeça isso com um `getPathFromState` próprio. Ao abrir ou recarregar uma rota sem os parâmetros necessários, volte para a Home em vez de quebrar.

### 1.8 Layout
- Limite o app a uma coluna centralizada de cerca de 480 px em telas largas.
- `BalanceCard` e `GroupAddMember` calculam tamanhos com `Dimensions.get('window')` ao carregar o módulo. Use a largura real do container e reaja ao redimensionamento.
- Os `Modal` são renderizados fora do container na web e precisam do mesmo limite de largura.
- Remova o contorno padrão do navegador em `ui/Input.tsx`, que já indica foco com a linha inferior.
- Login e cadastro movem o rodapé com eventos `Keyboard`, que não disparam na web. Garanta que o botão "Próximo" fique visível com o teclado aberto, por exemplo com `visualViewport`.

### 1.9 Página e tela inicial
Gere o template com `npx expo customize public/index.html` e ajuste: `lang="pt-BR"`, título "KLOT" (hoje aparece "klot-temp"), `viewport-fit=cover` e altura `100dvh`. Adicione manifest e ícones para "Adicionar à Tela de Início". Não crie service worker, para evitar versões antigas em cache. Não altere `slug`, `bundleIdentifier` nem `projectId`.

## Etapa 2: segurança, antes de divulgar o link

1. **`profiles` está legível sem login.** Uma consulta com a chave anônima, que é pública no bundle, enxergou 7 perfis. O app grava nessa tabela e-mail, data de nascimento, chave PIX e `push_token`. Isso já ocorre hoje, independentemente da web.
   - Leia as políticas RLS atuais e proponha uma migration que bloqueie o acesso anônimo.
   - Avalie também limitar o que um usuário logado vê dos outros, já que qualquer pessoa pode criar conta. A busca de amigos, a checagem de username e o pagamento via PIX precisam continuar funcionando.
2. Revise as políticas de `friendships`, `groups`, `group_members`, `expenses`, `expense_splits` e do bucket `avatars`. O acesso anônimo às cinco tabelas retornou zero linhas, mas isso não prova que as políticas estejam corretas.
3. `send-notification` não verifica a relação entre remetente e destinatário. Proponha uma checagem.

Mostre o SQL e o código e **peça aprovação antes de aplicar qualquer mudança no Supabase**: ele é o backend real do app.

## Etapa 3: publicação

Use **EAS Hosting**, pois o projeto já tem `projectId` e o `eas` CLI está instalado:

1. `npx expo export -p web`
2. `eas deploy` para um link de preview.
3. Após aprovação, `eas deploy --prod`.

Peça autorização antes de cada deploy. Se for preciso fazer login no `eas`, peça que eu faça.

Antes de enviar o link, confirme no Supabase que o e-mail com o código de cadastro chega a um endereço **fora da equipe do projeto**. O SMTP padrão do Supabase é restrito e tem limite baixo de envios; talvez seja necessário configurar um SMTP próprio.

## Fora do escopo

Push na web, modo offline, SEO e redesign. "Esqueci a senha" hoje é uma tela vazia: não implemente agora, mas esconda o link na web para não levar a um beco sem saída.

## Critérios de aceite

- `npx tsc --noEmit` e `npx expo export -p web` passam sem erros, e o bundle iOS também compila (`npx expo export -p ios`).
- Testado no navegador em 375×812 e em 1280×800, sem erros no console:
  - [ ] cadastro completo, com e sem foto, e recarregando a página no meio;
  - [ ] login, recarregar mantendo a sessão e logout;
  - [ ] adicionar e remover amigo;
  - [ ] criar grupo e adicionar membro;
  - [ ] registrar dívida individual e em grupo, com confirmação e sem duplicar;
  - [ ] cobrar e pagar via PIX: QR visível e código copiado igual ao gerado;
  - [ ] voltar do navegador em cada fluxo, sem dados pessoais na URL.
- Use contas de teste, nunca dados de usuários reais. Peça as contas a mim se precisar.
- Ao final, informe o que foi testado, o que não foi e o que depende de um aparelho real (Safari no iPhone, teclado e câmera).

## Forma de trabalho

Siga a ordem das etapas e faça commits pequenos, em português, no padrão do repositório (`feat:`, `fix:`, `chore:`). Prefira arquivos `.web.ts(x)` a espalhar `Platform.OS === 'web'` pelas telas.
