-- =====================================================================
-- Cria o usuário administrador padrão.
--   Usuário (login):  admin     (e-mail interno: admin@dslocacoes.com.br)
--   Senha padrão:     a que você definiu (guardada aqui SOMENTE como hash bcrypt)
--
-- Rode DEPOIS do 01_schema.sql. A senha NÃO aparece em texto puro neste
-- arquivo nem no código do site: só o hash (criptografia bcrypt, custo 12).
-- IMPORTANTE: depois do primeiro login, troque a senha em
-- "Configurações > Alterar senha".
-- =====================================================================

do $$
declare
  uid uuid := gen_random_uuid();
  mail text := 'admin@dslocacoes.com.br';
begin
  if not exists (select 1 from auth.users where email = mail) then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
      '$2a$12$8sMMCAw4Za5gIO4ffeQNlOT0JDarHwG8XBoIA8x4Kmp/i8RQkqs7W',
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nome":"Administrador"}'::jsonb,
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (
      id, provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), uid::text, uid,
      jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true),
      'email', now(), now(), now()
    );
  end if;

  insert into public.admins (user_id)
  select id from auth.users where email = mail
  on conflict do nothing;
end
$$;
