# CISCAD – página do processo seletivo (e futura gestão do curso)

## Contexto
- **Curso:** Curso de Implantação e Sustentação do Sinesp CAD (CISCAD), da Senasp/MJSP.
- **Unidades:** DGI > CGSINESP > CIS/Sinesp (Coordenação de Implantação, Suporte e Sustentação), que é a dona do processo seletivo. A DEP (Diretoria de Ensino e Pesquisa) recebe a criação do curso.
- **Conteudista e dono do projeto:** Major BM Natanael Silva de Oliveira (CBMES), coautor do Sinesp CAD. Trabalha em **português**; responda sempre em português.
- **Termos do curso, que devem ser respeitados:**
  - "Operador Sinesp+", e não "agente operacional";
  - "região de atuação", e não "área";
  - "recursos" do Sinesp CAD, e não "capacidades".
- **Papéis da equipe local:** Gestor operacional, Ponto focal institucional, Administrador funcional (GSO), Facilitador local e Suporte local (Nível 2), além da opção "Nenhum destes papéis", que leva a inapto.
- **Documentos-fonte** (PPC v3.11, com o anexo do QTS sugerido v4, PEDs, roteiro R01 do processo seletivo, ofícios SEI) estão no Google Drive, pasta "CISCAD – Documentos do Curso". O R01 descreve as regras do processo seletivo que a página implementa.

## Endereços
- **Página:** https://natanaeloliveirabm-svg.github.io/ciscad-selecao/
- **Repositório:** natanaeloliveirabm-svg/ciscad-selecao, branch `main`. O GitHub Pages publica a partir da raiz.
- **Supabase:** projeto `rgybdrhfaadtfthynmdl`, região São Paulo, organização "natanaeloliveirabm-svg's Org". O login no painel é pela conta GitHub.
- **Perfil CIS:** natanael.oliveirabm@gmail.com.

## Arquitetura
- **Site estático, sem build:**
  - `index.html`;
  - `css/app.css`;
  - `js/app.js`: um módulo ES só, que usa supabase-js@2 via jsdelivr e o SheetJS do cdnjs para gerar o .xlsx;
  - `js/presenca.js`: lista de presença (ExcelJS), testável no Node;
  - `js/curso.js`: componentes curriculares, QTS sugerido, carga horária e montagem das abas da lista de presença, testável no Node;
  - `js/config.js`: URL do Supabase e chave **publishable/anon**, que é pública. **Nunca** usar a chave service_role.
- **Banco:** `supabase/schema.sql`. Roda inteiro no SQL Editor e pode ser rodado de novo sem perder dados: usa `if not exists`, `create or replace` e `drop policy`/`drop function if exists` antes de recriar.
  - Ao mudar a assinatura de uma função, inclua o `drop function` da assinatura antiga.
  - Para aplicar o schema pelo navegador: abrir o SQL Editor, colocar o texto no Monaco com `window.monaco.editor.getModels()...setValue(...)`, buscando o arquivo do raw.githubusercontent pelo **SHA do commit** (a URL do `main` fica em cache), e clicar em Run. Aparece o aviso "destructive operation"; é só confirmar com "Run query". Se der `deadlock detected` (acontece quando a página está consultando o banco ao mesmo tempo), nada foi aplicado: rode de novo.
- **Arquivos de apoio:**
  - `assets/chamado.mp3`: áudio padrão da parte A, 41 s, gerado no ElevenLabs. É público; a CIS pode enviar outro pelo painel, e esse fica no bucket privado `audios`.
  - `assets/Modelo_Oficio_Indicacao_CISCAD_v3.docx`.

## Identidade visual
- Inspirada no Sinesp / Ambiente de Treinamento: fonte Titillium Web; azul-marinho `#0C326F`, azul-petróleo `#16597B`, laranja `#F47920` (ação), verde (marca e apto), cinza-azulado `#76868E`; topo branco, fundo em degradê azul, cartões brancos com sombra, rodapé cinza. Fica no bloco "IDENTIDADE" no fim do `css/app.css`.
- Topo: logotipo verde "Treinamento Sinesp – Sistema Nacional de Informações de Segurança Pública" (`assets/sinesp-treinamento.png`, 415×129, fundo transparente, a partir da imagem enviada pelo dono do projeto), com divisor e a sigla CISCAD e o nome do curso ao lado, numa faixa só, com o usuário à direita (sem o título "Processo seletivo", porque a página também faz a gestão do curso). A turma do candidato fica numa faixa fina abaixo do topo (`#turmaBar`); a equipe vê a turma no seletor. Enquanto a página estiver fora das soluções do Sinesp, a tela de login avisa para não usar a senha do Sinesp Segurança nem a do gov.br; quando migrar para o Sinesp, com o mesmo login, esse aviso sai.

## Regras de segurança, que não devem ser quebradas
- **Escrita do candidato:** o candidato só grava por funções RPC `security definer`, que recebem `p_turma`:
  - `salvar_inscricao(p)`, com `turma_id` dentro de `p`;
  - `salvar_declaracoes`, `registrar_documento` e `iniciar_teste`;
  - `enviar_parte_a`, `enviar_parte_b` e `enviar_parte_c`;
  - `horarios_disponiveis`, `agendar_entrevista`, `meu_resultado` e `meu_teste_correcao`.
- **Gabarito:** fica na tabela `gabarito`, que só a CIS lê. A pontuação automática é calculada no servidor. Vale uma tentativa por parte, e o tempo do teste (`config.minutos_teste` = 15) é conferido no servidor.
- **Correção vista pelo candidato:** só certo/errado por item, **sem** mostrar a resposta certa, porque o teste é o mesmo para todos.
- **Documentos:** ficam no bucket privado `documentos`, em `<user_id>/...`. A CIS abre por URL assinada.
- **Perfis:** a tabela `perfis` guarda **vários papéis por pessoa** na coluna `papeis text[]` (`cis`, `avaliador`, `coordenador`, `docente`; a antiga coluna `papel` foi migrada e removida). `tem_papel(p)` testa o papel; `definir_perfil(p_email, p_papeis text[], p_nome)` grava (lista vazia tira da equipe; ninguém tira o próprio `cis`). Aluno não é papel: é quem tem matrícula. Quem tem só coordenador/docente vê só as turmas em que está ligado, pela conta, na aba Instrutores (`turma_curso.docentes`, vagas `{nome, user_id}`); CIS e avaliador veem todas. As vagas só aceitam contas com o papel (coordenador ou docente), e `eh_coord`/`disc_docente` também exigem o papel. Funções de RLS: `eh_coord`, `disc_docente`, `na_turma`, `turma_da_matricula`, `equipe_ve_cand`.
- **Curso:** `matriculas` (CIS grava; coordenador só desliga/reativa), `frequencias` (CIS e coordenador gravam; docentes leem) e `notas` (CIS e coordenador gravam todas; docente só a prática da sua disciplina, e os da 07 também a prova final; a recuperação é do coordenador). O aluno só lê o que é dele e envia justificativa de falta pela RPC `justificar_falta`, com o arquivo em `documentos/<user_id>/justificativas/...`. A equipe pode entrar "como aluno" pelo botão no cabeçalho, que muda só a visão.
- **Auditoria:** a tabela `eventos`, alimentada por triggers e RPCs.

## Fluxo da página
- **Candidato:**
  1. Lista de turmas abertas.
  2. Login ou criação de conta (e-mail e senha).
  3. Cinco etapas: Inscrição, Documentos (requisitos 14.1 a 14.7 do PPC), Teste, Entrevista (escolhe um horário livre) e Resultado.
- **CIS/Sinesp:** três áreas no topo (`AREAS_CIS` no `app.js`). **Seleção** e **Curso** têm o seletor da turma em trabalho; **Configurações gerais** vale para todas as turmas e não mostra seletor. Seleção: etapas 1 a 5 abaixo. Curso: QTS, Instrutores, Selecionados e matrícula (com a lista de presença), Frequência e Notas. Configurações gerais: Usuários e equipe.
  1. Criar e editar turma: tabela de turmas (editar, abrir/fechar, excluir só sem inscritos) e o cartão "Turma em edição", com os dados da turma à esquerda e as instituições à direita: tabela em ordem alfabética com inscritos por instituição, busca, remoção com aviso quando há inscritos, inclusão de várias de uma vez (uma por linha, sem repetir) e cópia das instituições de outra turma.
  2. Teste da turma: áudio e gabarito da parte A **por turma**, com até 12 elementos que dividem 30 pontos. O áudio da turma fica em `turmas.audio`; o gabarito próprio, na tabela `gabarito_turma`, que sobrepõe o padrão (tabela `gabarito`) chave por chave. A função interna `gab(p_turma, p_chave)` devolve o gabarito em vigor e é usada pelas funções de correção. Turma sem áudio ou gabarito próprio usa o padrão. B e C são iguais em todas as turmas.
  3. Avaliar pré-qualificação: perfil do candidato legível (resumo em texto e pontos de atenção montados por regras em `perfilAnalise`, sem IA, mais blocos de papéis, central, habilidades digitais em barras, contato e plano), conferência, correção da narrativa, respostas de B e C e quadro da nota (total e partes) junto do resultado. Correção da parte A feita com um gabarito de outro tamanho fica pendente até ser refeita. **Segunda chance:** para quem ficou inapto ou deixou o tempo esgotar sem enviar todas as partes, a CIS libera nova tentativa (RPC `nova_tentativa(p_cand, p_motivo)`): a tentativa anterior vai para a tabela `tentativas`, o teste recomeça do zero e a pré-qualificação volta a "Aguardando". O botão "Liberar" também fica na coluna Nova tentativa da tabela de inscritos.
  4. Marcar agenda: calendário semanal; clicar no bloco para editar.
  5. Entrevistas e resultado: ficha com 3 dimensões, níveis 0/1/2, apto se não houver 0 e a soma for de pelo menos 4. Publicar e exportar CSV.
  Curso – QTS: quadro de trabalho semanal da turma, editável (disciplina e atividade por hora-aula, horários e pausas), começando pelo QTS sugerido do PPC (anexo v4, em `js/curso.js`). Mostra a carga de cada componente contra a prevista e exporta .xlsx. Fica em `turma_curso.qts`.
  Curso – Instrutores: coordenador do curso e os docentes de cada componente (`turma_curso.docentes`), conforme o PPC (8.2 e 11.1): palestra com um docente do curso (palestrante), disciplinas com dois docentes, **sem monitor**. Componentes, nomes completos e cargas vêm da malha do PPC v3.11 (`DISC` em `js/curso.js`); confira o PPC antes de mudar regras do curso.
  Curso – Selecionados: aptos no resultado final, em ordem alfabética, com exportação CSV e a **lista de presença** em .xlsx no modelo Senasp/DGI: uma aba por dia e turno com aula no QTS, mais uma em branco, com os componentes (nomes completos do PPC), horários, docentes e coordenador preenchidos a partir do QTS e dos instrutores; sem a linha Monitor (o PPC não prevê monitor) com a palestra no rótulo "Palestra:" seguido do nome dela e as disciplinas com o número do PPC no rótulo ("Disciplina 01: Sinesp Segurança: ..."). Gerada por `js/presenca.js` com a ExcelJS carregada sob demanda do jsDelivr. O brasão do modelo não está na planilha (falta uma imagem boa).
  Configurações gerais: Usuários e equipe (coluna "Papéis na equipe" com uma caixa por papel): todas as contas da página (lidas de `auth.users` pela RPC `listar_usuarios()`, que só responde à CIS), com tipo, inscrições por turma, situação da pré-qualificação, último acesso e confirmação do e-mail. Tem busca, filtros e exportação CSV; o nome da turma abre a inscrição na pré-qualificação. A coluna Equipe define o perfil (avaliador ou CIS/Sinesp) pela RPC `definir_perfil`; não há mais aba separada de equipe.
  Curso – Frequência: por turno com aula no QTS: Presente, Atraso até 15 min (status `A`: conta presença; conduta leve do PPC 16.1, para o futuro módulo de conduta), Falta parcial (status `F` com `frequencias.horas` = início das horas-aula perdidas, tiradas do QTS) e Falta no turno (`F` com `horas` nulo); mais falta justificada (vale para todas as horas perdidas no turno), documento do aluno, observação e "marcar todos presentes". As horas contam uma a uma por disciplina (`aulasTurno`/`aulasPerdidas` em `js/curso.js`); situação por aluno com `resumoFreq` (PPC 15). Enquanto a turma não termina, quem passa do limite aparece "Em risco", porque a falta ainda pode ser justificada; depois do fim, "Reprovado".
  Curso – Notas: matriz aluno × componente (`COMP` em `js/curso.js`: práticas 01, 02, 03, 04, 06, prática instrucional 07, prova final, recuperação), situação por `situacaoNotas` (PPC 12.2), desligamento com os motivos do PPC 16.3 e exportação CSV.
- **Avaliador:** só a etapa de entrevistas, e só dos horários atribuídos a ele.
- **Coordenador e docente:** abas Frequência, Notas e QTS (só leitura) das turmas em que foram designados.
- **Aluno (matriculado):** sexta etapa "Curso", com QTS, frequência (envio de justificativa) e notas.
- **Teste:**
  - **A. Registro de chamado:** tela no padrão do Sinesp CAD. Narrativa de 30 pontos, natureza de 6 e perguntas de 4. Depois do áudio, o candidato tem 60 s para concluir.
  - **B. Mapa:** 4 chamados, 7,5 pontos cada (marcador, região de atuação e unidade mais próxima). A unidade mais próxima é de propósito de outra região; o enunciado avisa que essa pergunta não depende da região.
  - **C. Planilha no formato Discover:** 3 perguntas, 10 pontos cada. A planilha é gerada por semente fixa. Gabarito: 11 / Bela Vista / 19.
- **Fim do tempo:** ao fim dos 15 minutos, a tela do teste do candidato trava (inclusive a parte A e o áudio) e é trocada pelo aviso de tentativa encerrada, com o que foi e o que não foi enviado; nova tentativa só mediante recurso formal à Senasp (a CIS libera pela segunda chance).
- **Mínimo:** 60 pontos.

## Como testar
- **Banco:** Postgres 16 local com stubs de `auth` (`auth.uid()` lendo `request.jwt.claim.sub`) e de `storage`. Rodar o schema e simular os papéis com `set role authenticated`.
- **Página:** cliente Supabase falso (in-memory) e a skill artifact-emulator para capturas de tela. O falso mais completo (`teste-ui/fake8.js`, fora do repositório) troca de perfil por `globalThis.__ROLE` (cis, coord, doc, aluno).
- **Antes de publicar:** rodar `node --check` numa cópia do `app.js` com extensão `.mjs` (`cp js/app.js /tmp/app.mjs && node --check /tmp/app.mjs`). Direto no `.js`, o Node não acusa, por exemplo, constante declarada duas vezes.

## Pendências
- **Cartilha de pré-cadastro:** falta o PDF. Quando chegar, vai para `assets/` e o caminho vai em `CARTILHA_URL`, no `js/config.js`.
- **E-mail:** configurar SMTP próprio no Supabase. O envio padrão tem limite baixo por hora.
- **Avisos automáticos:** e-mails de agendamento, de horário liberado e de resultado ainda não existem.
- **Próxima fase, gestão do curso:**
  - envio pelo aluno das evidências das práticas (prints) e do vídeo da prática instrucional;
  - registro de conduta (PPC 16) e recursos;
  - banco de aprovados e egressos;
  - certificados;
  - relatórios por turma e por instituição.
- **Futuro:** login gov.br e migração para infraestrutura oficial do MJSP.
