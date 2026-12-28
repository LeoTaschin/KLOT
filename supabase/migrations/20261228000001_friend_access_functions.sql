-- Parte 1 de 2: só acrescenta funções, nada do que existe muda.
-- Aplicar ANTES de publicar a versão do app que as usa.

begin;

-- Fora do schema "public" para não virar endpoint da API.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.are_friends(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a))
  )
$$;

create or replace function private.are_connected(a uuid, b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.are_friends(a, b) or exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = a and theirs.user_id = b
  )
$$;

-- Chave PIX: só do próprio usuário ou de um amigo. Para os demais, devolve null.
create or replace function public.get_pix_key(p_user_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select p.pix_key from public.profiles p
  where p.id = p_user_id
    and (p.id = auth.uid() or private.are_friends(auth.uid(), p.id))
$$;

-- Quem recebeu confirma o pagamento. O registro fica em nome de quem pagou, o que
-- as políticas não deixam fazer direto. Só reduz o que a outra pessoa deve a quem chama.
create or replace function public.confirm_payment_received(p_payer_id uuid, p_amount numeric)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_receiver uuid := auth.uid();
  v_payer_name text;
  v_expense_id uuid;
begin
  if v_receiver is null then
    raise exception 'Faça login para continuar.' using errcode = '42501';
  end if;
  if p_payer_id is null or p_payer_id = v_receiver
     or not private.are_connected(v_receiver, p_payer_id) then
    raise exception 'Vocês precisam ser amigos ou do mesmo grupo.' using errcode = '42501';
  end if;
  -- NaN é maior que qualquer número no Postgres, por isso o limite superior
  if p_amount is null or p_amount <= 0 or p_amount >= 100000000 then
    raise exception 'Valor inválido.' using errcode = '22023';
  end if;

  select split_part(p.name, ' ', 1) into v_payer_name
  from public.profiles p where p.id = p_payer_id;

  insert into public.expenses (title, category, amount, payer_id, date)
  values ('Pagamento de ' || coalesce(v_payer_name, 'amigo'), 'pagamento', round(p_amount, 2), p_payer_id, now())
  returning id into v_expense_id;

  insert into public.expense_splits (expense_id, user_id, amount, paid)
  values (v_expense_id, v_receiver, round(p_amount, 2), false);

  return v_expense_id;
end
$$;

-- Por padrão, toda função nova pode ser executada por qualquer um.
revoke all on function
  private.are_friends(uuid, uuid),
  private.are_connected(uuid, uuid),
  public.get_pix_key(uuid),
  public.confirm_payment_received(uuid, numeric)
from public, anon;

grant execute on function
  private.are_connected(uuid, uuid),
  public.get_pix_key(uuid),
  public.confirm_payment_received(uuid, numeric)
to authenticated;

commit;
