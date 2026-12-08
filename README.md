# DS Locações de Veículos – Sistema de gestão

Sistema para cadastrar clientes e veículos, gerar o contrato de locação já preenchido (para imprimir ou salvar em PDF) e controlar os pagamentos semanais.

- **Site:** HTML + CSS + JavaScript puro (sem instalar nada), publicado no **GitHub Pages**
- **Banco de dados e login:** **Supabase** (PostgreSQL + Auth)

## Passo a passo

### 1. Criar o projeto no Supabase
1. Acesse https://supabase.com, crie uma conta e um **New project** (guarde a senha do banco).
2. Em **Project Settings > API**, copie a **Project URL** e a chave **anon public**.

### 2. Criar as tabelas e o usuário administrador
1. No Supabase, abra **SQL Editor > New query**.
2. Cole o conteúdo de `supabase/01_schema.sql` e clique em **Run**.
3. Abra outra query, cole `supabase/02_admin_padrao.sql` e clique em **Run**.

Isso cria o usuário **admin** com a senha padrão combinada. A senha **não aparece em texto no código**: o arquivo guarda somente o *hash* criptografado (bcrypt) e o Supabase também a armazena criptografada.

> Se o login falhar depois disso, crie o usuário pelo painel (**Authentication > Users > Add user**, e-mail `admin@dslocacoes.com.br`, marcando *Auto Confirm*) e rode no SQL Editor:
> `insert into public.admins (user_id) select id from auth.users where email = 'admin@dslocacoes.com.br';`

### 3. Desativar cadastro público (importante)
Em **Authentication > Sign In / Providers** (ou *Settings*), **desligue "Allow new users to sign up"**. Assim ninguém consegue criar conta no seu sistema. Mesmo que alguém criasse, o banco só libera os dados para o administrador (regras RLS), mas é mais seguro desligar.

### 4. Configurar o site
Edite `js/config.js` e cole a **URL** e a chave **anon public** (nunca use a `service_role`).

### 5. Publicar no GitHub Pages
1. Envie todos os arquivos desta pasta para o repositório (`git add . && git commit -m "Sistema DS" && git push`).
2. No GitHub: **Settings > Pages > Build and deployment > Deploy from a branch**, escolha `main` e a pasta `/ (root)`.
3. O site ficará em `https://SEU-USUARIO.github.io/ds-locacoes-veiculos/`.

### 6. Primeiro acesso
- **Usuário:** `admin` · **Senha:** a senha padrão combinada.
- Vá em **Configurações** e: troque a senha, preencha os dados da locadora (CNPJ/CPF, endereço, PIX) e os valores padrão do contrato.

## Como usar
1. **Veículos** e **Clientes**: cadastre o carro e o locatário.
2. **Contratos > Novo contrato**: escolha cliente e carro, confira os valores (R$ 600/semana, caução, etc.) e salve.
3. O contrato abre pronto. Clique nos quadros da **última página (Anexo I)** para anexar as fotos do carro e use **Imprimir / Salvar em PDF**. As fotos servem só para a impressão (não são enviadas ao banco).
4. **Pagamentos**: as cobranças semanais são geradas automaticamente. Use *Registrar pagamento* e acompanhe os atrasos no **Painel**.
5. Ao receber o carro de volta: **Contratos > Detalhes > Encerrar contrato** (o carro volta a ficar disponível).

## Segurança e LGPD
- O sistema guarda CPF, CNH e endereço de clientes. Use senha forte, não compartilhe o acesso e baixe o **backup** (Configurações) de vez em quando.
- O site é público, mas os dados só aparecem para quem estiver logado como administrador.
- Em plano gratuito, o Supabase pode pausar projetos sem uso por um tempo; basta reativar no painel.

## Estrutura
```
index.html          página única do sistema
css/style.css       visual (cores da logo)
js/config.js        URL e chave do Supabase
js/app.js           telas e acesso ao banco
js/contrato.js      modelo do contrato
js/util.js          formatações, valor por extenso, máscaras
assets/             logos e ícone
supabase/           scripts SQL (tabelas, regras e admin)
```

> Modelo de contrato baseado em práticas de mercado; recomenda-se revisão por um advogado.
