-- Parte 2 de 2: restringe o acesso entre usuários logados.
-- Aplicar DEPOIS de publicar a versão do app que usa as funções da parte 1.

begin;

-- 1. Perfis: os outros usuários só veem nome, username e foto. E-mail, nascimento,
--    chave PIX e push_token deixam de ser legíveis; a chave sai por get_pix_key.
--    As políticas não filtram colunas, então isso é feito por permissão.
revoke select on public.profiles from authenticated;
grant select (id, name, username, avatar_url) on public.profiles to authenticated;

-- 2. Amizades: o pedido nasce pendente e só quem o recebeu pode aceitar.
drop policy if exists "usuarios criam amizades" on public.friendships;
drop policy if exists "Criar friendship" on public.friendships;
drop policy if exists "Users can update their friendships" on public.friendships;
drop policy if exists "Atualizar friendship" on public.friendships;

drop policy if exists "Pedir amizade" on public.friendships;
create policy "Pedir amizade" on public.friendships
  for insert to authenticated
  with check (requester_id = auth.uid() and addressee_id <> auth.uid() and status = 'pending');

drop policy if exists "Aceitar pedido recebido" on public.friendships;
create policy "Aceitar pedido recebido" on public.friendships
  for update to authenticated
  using (addressee_id = auth.uid() and status = 'pending')
  with check (addressee_id = auth.uid() and status = 'accepted');

-- Sem isso, quem recebe um pedido poderia trocar o remetente ao aceitar.
revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;

-- 3. Dívidas: só para amigos ou pessoas do mesmo grupo.
drop policy if exists "usuarios criam splits" on public.expense_splits;

drop policy if exists "Cobrar amigos ou membros do grupo" on public.expense_splits;
create policy "Cobrar amigos ou membros do grupo" on public.expense_splits
  for insert to authenticated
  with check (
    auth.uid() = (select e.payer_id from public.expenses e where e.id = expense_splits.expense_id)
    and private.are_connected(auth.uid(), user_id)
  );

-- Sem isso, bastaria pôr um desconhecido em um grupo para poder cobrá-lo.
-- É um gatilho porque create_group pode não passar pelas políticas.
create or replace function private.check_new_group_member()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- Sem usuário logado: painel do Supabase ou service_role
  if auth.uid() is not null
     and new.user_id <> auth.uid()
     and not private.are_friends(auth.uid(), new.user_id) then
    raise exception 'Você só pode adicionar amigos ao grupo.' using errcode = '42501';
  end if;
  return new;
end
$$;
revoke all on function private.check_new_group_member() from public, anon;

drop trigger if exists only_friends_join_group on public.group_members;
create trigger only_friends_join_group
  before insert or update of user_id on public.group_members
  for each row execute function private.check_new_group_member();

commit;
