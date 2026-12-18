# Processo seletivo CISCAD

Página do processo seletivo do **Curso de Implantação e Sustentação do Sinesp CAD (CISCAD)**, que cobre a pré-qualificação e a avaliação diagnóstica.

Onde fica cada parte:
- **Página:** site estático no GitHub Pages (HTML, CSS e JavaScript, sem etapa de build).
- **Banco de dados, login e arquivos:** [Supabase](https://supabase.com) (Postgres com regras de acesso por linha).

## O que a página faz

| Perfil | O que vê e faz |
|---|---|
| Candidato | Escolhe a turma na lista de turmas abertas e cria conta com e-mail e senha. Faz a inscrição, envia documentos e declarações, faz o teste prático (15 min), agenda a entrevista e vê o resultado. |
| CIS/Sinesp | Trabalha em etapas: 1. criar e editar turma, 2. avaliar pré-qualificação, 3. marcar agenda, 4. entrevistas e resultado, 5. teste (áudio e gabarito), 6. equipe. Pode entrar como aluno para testar. Troca o áudio da parte A (MP3) e o gabarito dela. Vê todos os inscritos. Confere os documentos, corrige a parte A, registra a pré-qualificação e preenche a ficha da entrevista. Publica o resultado e exporta a planilha. Mantém a turma, os horários, as instituições e a equipe. |
| Avaliador | Vê só os candidatos dos horários atribuídos a ele e preenche a ficha da entrevista. |

## Segurança dos dados

- **Acesso aos dados:** o candidato só lê os próprios dados. Grava somente por funções do banco, que conferem no servidor o prazo de inscrição, a tentativa única e o tempo do teste.
- **Gabarito:** fica no banco, numa tabela que só a CIS/Sinesp lê. A pontuação automática das partes A, B e C é calculada no servidor.
- **Documentos:** ficam num bucket privado, numa pasta por usuário. A CIS/Sinesp abre cada arquivo por um link temporário.
- **Auditoria:** cada ação relevante gera um registro na tabela `eventos`.
- **Chaves:** a página usa só a chave **anon public**, que é feita para ficar no navegador. A chave `service_role` **nunca** vai para o repositório.

## Implantação

1. **Supabase: criar o projeto.** Crie um projeto (região São Paulo).
2. **Supabase: criar o banco.** Em **SQL Editor**, cole `supabase/schema.sql` inteiro e clique em **Run**. Pode rodar de novo depois, sem perder dados.
3. **Supabase: configurar o login.** Em **Authentication > URL Configuration**:
   - **Site URL:** `https://ciscad.github.io/`
   - **Redirect URLs:** inclua o mesmo endereço.
4. **Página: ligar ao banco.** Em `js/config.js`, preencha `SUPABASE_URL` e `SUPABASE_ANON_KEY`, que ficam em Settings > API.
5. **GitHub: publicar.** Em **Settings > Pages**, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`.
6. **Primeiro acesso da CIS:** crie a sua conta na página e rode no SQL Editor, trocando o e-mail:
   ```sql
   insert into public.perfis (user_id, email, nome, papeis)
   select id, email, 'Seu nome', array['cis'] from auth.users where email = 'seu.email@exemplo.gov.br';
   ```
   A partir daí, em **Configurações gerais › Usuários e equipe**, a página inclui outros membros da CIS e os avaliadores.

### Antes de abrir as inscrições

- **E-mail:** o envio de e-mail padrão do Supabase tem limite baixo, de poucas mensagens por hora. Configure um SMTP próprio em **Authentication > Emails > SMTP Settings**, por exemplo o e-mail institucional ou um serviço como o Resend. Sem isso, a confirmação de conta e a troca de senha podem atrasar.
- **Cartilha:** coloque o PDF da cartilha de pré-cadastro em `assets/` e preencha `CARTILHA_URL` em `js/config.js`.
- **Turma e instituições:** confira na área CIS/Sinesp a turma (datas, vagas, prazo), as instituições atendidas e os horários de entrevista.

## Arquivos

```
index.html            página
css/app.css           estilos
js/config.js          endereço do Supabase e arquivos de apoio
js/app.js             aplicação
assets/               áudio da parte A e modelo de ofício
supabase/schema.sql   banco: tabelas, regras de acesso, funções e dados iniciais
```

## Migração para o MJSP

O banco é Postgres puro, e as regras ficam no próprio banco. Para levar o sistema a um ambiente oficial:
1. Exporte o banco com `pg_dump`.
2. Troque o login por e-mail pelo gov.br.
3. Hospede a página no servidor do MJSP.

## Créditos

O áudio da parte A (`assets/chamado.mp3`) foi gerado com o ElevenLabs, com vozes sintéticas e diálogo fictício. No plano gratuito do ElevenLabs, o uso é não comercial e exige atribuição.
