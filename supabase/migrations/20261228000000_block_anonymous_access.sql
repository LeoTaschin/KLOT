-- Bloqueia a leitura e a escrita sem login nas tabelas do app.
--
-- Hoje a chave anônima, que é pública, enxerga as linhas de "profiles", onde
-- ficam e-mail, data de nascimento, chave PIX e push_token. Remover as permissões
-- do papel "anon" resolve isso sem alterar as políticas RLS de quem está logado.

begin;

-- Única operação do banco usada antes do login (telas de login e de cadastro).
-- Precisa rodar como dona da tabela para continuar funcionando sem o acesso anônimo.
do $$
declare
  fn regprocedure;
begin
  select p.oid::regprocedure into strict fn
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname = 'check_email_exists';

  execute format('alter function %s security definer set search_path = public, pg_temp', fn);
  execute format('grant execute on function %s to anon, authenticated', fn);
end $$;

revoke all on table
  public.profiles,
  public.friendships,
  public.groups,
  public.group_members,
  public.expenses,
  public.expense_splits,
  public.notification_preferences
from anon, public;

commit;
