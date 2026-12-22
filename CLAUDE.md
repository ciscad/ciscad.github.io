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
- **Página:** https://ciscad.github.io/ (desde 18/12/2026; o endereço antigo, natanaeloliveirabm-svg.github.io/ciscad-selecao, não funciona mais).
- **Repositório:** ciscad/ciscad.github.io (organização GitHub `ciscad`, criada pela conta natanaeloliveirabm-svg, plano Free), branch `main`. O GitHub Pages publica a partir da raiz. O nome do repositório tem de ser exatamente `ciscad.github.io` para o site ficar na raiz do domínio.
- **Supabase:** projeto `rgybdrhfaadtfthynmdl`, região São Paulo, organização "natanaeloliveirabm-svg's Org". O login no painel é pela conta GitHub.
- **Perfil CIS:** natanael.oliveirabm@gmail.com.

## Arquitetura
- **Site estático, sem build:**
  - `index.html`;
  - `css/app.css`;
  - `js/app.js`: um módulo ES só, que usa supabase-js@2 via jsdelivr e o SheetJS do cdnjs para gerar o .xlsx;
  - `js/presenca.js`: lista de presença (ExcelJS), testável no Node;
  - `js/curso.js`: componentes curriculares, QTS sugerido, carga horária e montagem das abas da lista de presença, regras de frequência, notas, conduta, situação final, objetivos do PPC e perguntas da avaliação de reação, testável no Node;
  - `js/relatorios.js`: documentos de encerramento nos modelos do SEI (relatório de atividade do coordenador e do docente, relatório final da coordenação em .docx com a biblioteca docx@9.16.2, carregada sob demanda do jsDelivr; relação de discentes e resultado da avaliação de reação em .xlsx com a ExcelJS), testável no Node;
  - `js/config.js`: URL do Supabase e chave **publishable/anon**, que é pública. **Nunca** usar a chave service_role.
- **Banco:** `supabase/schema.sql`. Roda inteiro no SQL Editor e pode ser rodado de novo sem perder dados: usa `if not exists`, `create or replace` e `drop policy`/`drop function if exists` antes de recriar.
  - Ao mudar a assinatura de uma função, inclua o `drop function` da assinatura antiga.
  - Para aplicar o schema pelo navegador: abrir o SQL Editor, colocar o texto no Monaco com `window.monaco.editor.getModels()...setValue(...)`, buscando o arquivo do raw.githubusercontent pelo **SHA do commit** (a URL do `main` fica em cache), e clicar em Run. Aparece o aviso "destructive operation"; é só confirmar com "Run query". Se der `deadlock detected` (acontece quando a página está consultando o banco ao mesmo tempo), nada foi aplicado: rode de novo.
- **Arquivos de apoio:**
  - `assets/chamado.mp3`: áudio padrão da parte A, 41 s, gerado no ElevenLabs. É público; a CIS pode enviar outro pelo painel, e esse fica no bucket privado `audios`.
  - `assets/Modelo_Oficio_Indicacao_CISCAD_v3.docx`;
  - `assets/brasao.png`: brasão da República, tirado da planilha modelo da relação de discentes; vai nos documentos de encerramento.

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
- **Perfis:** a tabela `perfis` guarda **vários papéis por pessoa** na coluna `papeis text[]` (`master`, `cis`, `avaliador`, `coordenador`, `docente`; a antiga coluna `papel` foi migrada e removida). `tem_papel(p)` testa o papel; `definir_perfil(p_email, p_papeis text[], p_nome)` grava (lista vazia tira da equipe; ninguém tira o próprio `cis`). Aluno não é papel: é quem tem matrícula. Quem tem só coordenador/docente vê só as turmas em que está ligado, pela conta, na aba Instrutores (`turma_curso.docentes`, vagas `{nome, user_id}`); CIS e avaliador veem todas. As vagas só aceitam contas com o papel (coordenador ou docente), e `eh_coord`/`disc_docente` também exigem o papel. Funções de RLS: `eh_coord`, `disc_docente`, `na_turma`, `turma_da_matricula`, `equipe_ve_cand`.
- **Administrador master** (papel `master`, `eh_master()`; sempre junto com `cis`; só um master dá ou tira esse papel, e ninguém tira o próprio; o primeiro é natanael.oliveirabm@gmail.com, dado pelo schema quando não há nenhum):
  - **Regra:** a CIS exclui turma enquanto ninguém estiver matriculado nela; matriculado não sai da turma (é desligado, reprovado etc.). O trigger `trava_exclusao` (antes de excluir em `turmas`, `candidatos` e `matriculas`) barra isso para quem não é master; pelo SQL Editor (sem usuário) não trava.
  - **RPCs:** `excluir_candidato(p_cand, p_motivo)` (só master; leva tudo do candidato e da matrícula), `excluir_turma(p_turma, p_motivo)` (CIS sem matriculados; master sempre, com motivo) e `zerar_turma(p_turma, p_motivo)` (só master: apaga inscritos, alunos, agenda, relatórios e reação; mantém turma, instituições, teste, QTS e instrutores). Registram o motivo e um retrato em `eventos` e devolvem os caminhos dos arquivos, que a página apaga do bucket (política `docs_master_del`). A conta de acesso (auth.users) não é apagada.
  - **Na página:** coluna Excluir nas tabelas de pré-qualificação e de entrevistas, botão no horário agendado da agenda, "Zerar turma" no cartão da turma, coluna Matriculados na tabela de turmas, e "desfazer" matrícula só para o master.
- **Curso:** `matriculas` (CIS grava; coordenador só desliga/reativa), `frequencias` (CIS e coordenador gravam; docentes leem) e `notas` (CIS e coordenador da turma lançam as notas de qualquer componente, inclusive a recuperação; docente só a prática da sua disciplina, e os da 07 também a prova final). O aluno só lê o que é dele e envia justificativa de falta pela RPC `justificar_falta`, com o arquivo em `documentos/<user_id>/justificativas/...`.
- **Conduta e recursos do curso:** `condutas` (PPC 16: CIS e coordenador da turma registram; `pontos` é coluna gerada pela natureza: leve 10, média 25, grave 50, gravíssima 0 e desligamento; o aluno dá ciência pela RPC `dar_ciencia`). `recursos` (PPC 13: o aluno abre pela RPC `abrir_recurso`, contra nota ou conduta, em até 12 h do lançamento/registro, conferido no servidor; anexo em `documentos/<user_id>/recursos/...`; CIS e coordenador decidem pela RPC `decidir_recurso`, que aplica a nova nota, anula a conduta ou muda a natureza). Docente não vê conduta nem recursos.
- **Recursos do processo seletivo:** `recursos_selecao` (R01, seção 5): a CIS registra decisão, justificativa e referência (e-mail ou SEI), guardando o resultado anterior; deferido na pré-qualificação muda `candidatos.pre_status`; deferido no resultado final sobrepõe o cálculo (em `meu_resultado` e em `finalRes`). O candidato vê na etapa Resultado que o resultado foi revisto. A equipe pode entrar "como aluno" pelo botão no cabeçalho, que muda só a visão.
- **Encerramento:** `relatorios` (tipo `docente`, um por docente e disciplina; `coordenador` e `final`, um por turma; campo `dados` com `assinado` {caminho, nome, em} e, no final, `fotos` [{caminho, legenda}]). Grava só pela RPC `salvar_relatorio` (docente: disciplina dele; coordenador e final: coordenador da turma ou CIS); `concluido` = tem PDF assinado. Fotos e PDFs em `documentos/<user_id>/relatorios/<turma>/...`.
- **Avaliação de reação (anônima, PPC 12.3):** `reacoes` guarda a resposta sem usuário, só com a data; `reacao_feita` guarda só quem já respondeu. Grava pela RPC `enviar_reacao`, que exige matrícula ativa e abre no último dia da turma. **Não** pôr `reacoes` na auditoria (`trg_evento` grava o usuário). CIS e coordenador leem.
- **Nomes de pessoas:** `nome_proprio(text)` no banco e `nomeProprio()` no `app.js`, com a mesma regra: texto todo minúsculo ou todo MAIÚSCULO vira "Primeira Maiúscula" (de/da/do/das/dos/e minúsculas; romanos II, III maiúsculos); em texto misturado, só palavras todas minúsculas ganham a inicial, e siglas (BM, PM) e palavras como McDonald ficam. Vale no nome do candidato (`salvar_inscricao`), no nome do perfil (`definir_perfil`) e nos nomes de Instrutores; na página, todo `input[data-nome]` é ajustado ao sair do campo. O schema acerta uma vez os nomes já gravados. O campo da chefia não entra, porque mistura nome com posto e cargo.
- **Data de nascimento:** `candidatos.nascimento`, obrigatória na inscrição; quem se inscreveu antes completa pela RPC `salvar_nascimento`.
- **Auditoria:** a tabela `eventos`, alimentada por triggers e RPCs.

## Fluxo da página
- **Candidato:**
  1. Lista de turmas abertas.
  2. Login ou criação de conta (e-mail e senha). O link de confirmação do e-mail vale 24 h. Na aba Entrar há "Reenviar e-mail de confirmação" (`sb.auth.resend`, type `signup`), destacado quando o login falha por e-mail não confirmado; se a pessoa abre um link vencido ou inválido, a página lê o `#error_code` do endereço e explica o que fazer. A CIS pode confirmar o e-mail de uma conta em Usuários e equipe (RPC `confirmar_email(p_user)`, só CIS, registrada em `eventos`).
  3. Cinco etapas: Inscrição, Documentos (requisitos 14.1 a 14.7 do PPC), Teste, Entrevista (escolhe um horário livre) e Resultado.
  - **14.2 Preparo para ensinar:** três formas com documento e uma alternativa (`FORMA_ALT`: sem curso nem experiência em ensino, quer atuar como multiplicador). Na alternativa, o candidato explica em texto (`candidatos.ensino_justificativa`, por `salvar_declaracoes`), o arquivo é opcional e a CIS vê a explicação na conferência e um ponto de atenção no perfil.
- **CIS/Sinesp:** três áreas no topo (`AREAS_CIS` no `app.js`). **Seleção** e **Curso** têm o seletor da turma em trabalho; **Configurações gerais** vale para todas as turmas e não mostra seletor. Seleção: etapas 1 a 5 abaixo. Curso: QTS, Instrutores, Selecionados e matrícula (com a lista de presença), Frequência e Notas. Configurações gerais: Usuários e equipe.
  1. Criar e editar turma: tabela de turmas (editar, abrir/fechar, excluir enquanto não há matriculados; o master exclui sempre) e o cartão "Turma em edição", com os dados da turma à esquerda e as instituições à direita: tabela em ordem alfabética com inscritos por instituição, busca, remoção com aviso quando há inscritos, inclusão de várias de uma vez (uma por linha, sem repetir) e cópia das instituições de outra turma.
  2. Teste da turma: áudio e gabarito da parte A **por turma**, com até 12 elementos que dividem 30 pontos. O áudio da turma fica em `turmas.audio`; o gabarito próprio, na tabela `gabarito_turma`, que sobrepõe o padrão (tabela `gabarito`) chave por chave. A função interna `gab(p_turma, p_chave)` devolve o gabarito em vigor e é usada pelas funções de correção. Turma sem áudio ou gabarito próprio usa o padrão. B e C são iguais em todas as turmas.
  3. Avaliar pré-qualificação: perfil do candidato legível (resumo em texto e pontos de atenção montados por regras em `perfilAnalise`, sem IA, mais blocos de papéis, central, habilidades digitais em barras, contato e plano), conferência, correção da narrativa, respostas de B e C e quadro da nota (total e partes) junto do resultado. Correção da parte A feita com um gabarito de outro tamanho fica pendente até ser refeita. **Segunda chance:** para quem ficou inapto ou deixou o tempo esgotar sem enviar todas as partes, a CIS libera nova tentativa (RPC `nova_tentativa(p_cand, p_motivo)`): a tentativa anterior vai para a tabela `tentativas`, o teste recomeça do zero e a pré-qualificação volta a "Aguardando". O botão "Liberar" também fica na coluna Nova tentativa da tabela de inscritos.
  4. Marcar agenda: calendário semanal; clicar no bloco para editar.
  5. Entrevistas e resultado: ficha com 3 dimensões, níveis 0/1/2, apto se não houver 0 e a soma for de pelo menos 4. Publicar e exportar CSV.
  Curso – QTS: quadro de trabalho semanal da turma, editável (disciplina e atividade por hora-aula, horários e pausas), começando pelo QTS sugerido do PPC (anexo v4, em `js/curso.js`). Mostra a carga de cada componente contra a prevista e exporta .xlsx. Fica em `turma_curso.qts`.
  Curso – Instrutores: coordenador do curso e os docentes de cada componente (`turma_curso.docentes`), conforme o PPC (8.2 e 11.1): palestra com um docente do curso (palestrante), disciplinas com dois docentes, **sem monitor**. Componentes, nomes completos e cargas vêm da malha do PPC v3.11 (`DISC` em `js/curso.js`); confira o PPC antes de mudar regras do curso.
  Curso – Selecionados: aptos no resultado final, em ordem alfabética, com exportação CSV e a **lista de presença** em .xlsx no modelo Senasp/DGI: uma aba por dia e turno com aula no QTS, mais uma em branco, com os componentes (nomes completos do PPC), horários, docentes e coordenador preenchidos a partir do QTS e dos instrutores; sem a linha Monitor (o PPC não prevê monitor) com a palestra no rótulo "Palestra:" seguido do nome dela e as disciplinas com o número do PPC no rótulo ("Disciplina 01: Sinesp Segurança: ..."). Gerada por `js/presenca.js` com a ExcelJS carregada sob demanda do jsDelivr. O brasão do modelo não está na planilha (falta uma imagem boa).
  Configurações gerais: Usuários e equipe (coluna "Papéis na equipe" com uma caixa por papel): todas as contas da página (lidas de `auth.users` pela RPC `listar_usuarios()`, que só responde à CIS), com tipo, inscrições por turma, situação da pré-qualificação, último acesso e confirmação do e-mail. Tem busca, filtros e exportação CSV; o nome da turma abre a inscrição na pré-qualificação. A coluna Equipe define o perfil (avaliador ou CIS/Sinesp) pela RPC `definir_perfil`; não há mais aba separada de equipe.
  Curso – Frequência: por turno com aula no QTS: Presente (status `P`), Falta parcial (status `F` com `frequencias.horas` = início das horas-aula perdidas, tiradas do QTS) e Falta no turno (`F` com `horas` nulo); mais falta justificada (vale para todas as horas perdidas no turno), documento do aluno, observação e "marcar todos presentes". As horas contam uma a uma por disciplina (`aulasTurno`/`aulasPerdidas` em `js/curso.js`); situação por aluno com `resumoFreq` (PPC 15). Enquanto a turma não termina, quem passa do limite aparece "Em risco", porque a falta ainda pode ser justificada; depois do fim, "Reprovado".
  Curso – Notas: matriz aluno × componente (`COMP` em `js/curso.js`: práticas 01, 02, 03, 04, 06, prática instrucional 07, prova final, recuperação), situação por `situacaoNotas` (PPC 12.2), desligamento com os motivos do PPC 16.3 e exportação CSV.
- **Avaliador:** só a etapa de entrevistas, e só dos horários atribuídos a ele.
- **Coordenador e docente:** abas Frequência, Notas e QTS (só leitura) das turmas em que foram designados; o coordenador tem também Conduta e Recursos.
  Curso – Conduta: novo registro (aluno, data e hora, natureza com os exemplos do PPC 16.1, descrição), situação por aluno com os pontos e o botão "Desligar (PPC 16.3)" quando chega a 100 pontos ou há gravíssima, e a lista de registros com ciência e prazo de recurso. Excluir só antes da ciência e sem recurso.
  Curso – Recursos: pendentes primeiro, com texto e anexo do aluno; decisão (deferido, deferido em parte, indeferido), fundamentação e novo valor.
- **Aluno (matriculado):** sexta etapa "Curso", com QTS (nome da disciplina em cada célula), frequência (envio de justificativa), notas, conduta (dar ciência), recursos (abrir dentro das 12 h e acompanhar a decisão) e, a partir do último dia, a avaliação de reação (modelo da Senasp usado no CMCAD, sem a pergunta do nome).
- **Encerramento (CIS e coordenador, aba no Curso):** situação final por aluno (`situacaoFinal`: Aprovado, Reprovado, Ausente, Desistente = desligado a pedido, Desligado) e a Relação de Discentes (.xlsx no modelo); resultado da avaliação de reação (médias e .xlsx); e um cartão por relatório (final, coordenador, cada docente). **Sem formulário de texto:** cada cartão tem "Baixar rascunho (.docx)" já redigido com os dados da página (`js/sugestoes.js`: `sugDocente`, `sugCoord`, `sugFinal`; o que a página não sabe vai [entre colchetes] e sai destacado em amarelo no Word), "Copiar pedido para IA" (`promptIA`: dados, comentários da reação e perguntas do modelo, para colar numa IA) e o envio opcional do PDF assinado. O relatório final tem ainda o mural de fotos (envio e legenda na página).
- **Meu relatório (docente):** o mesmo cartão, um por disciplina em que a pessoa está em Instrutores.
- **Teste:**
  - **A. Registro de chamado:** tela no padrão do Sinesp CAD. Narrativa de 30 pontos, natureza de 6 e perguntas de 4. Depois do áudio, o candidato tem 60 s para concluir. Nesses 60 s pode ouvir o áudio **mais uma vez** (botão "Ouvir mais uma vez (+1 min)"); ao fim da segunda, ganha outros 60 s. `enviar_parte_a` recebe `p_audicoes` (1 ou 2), gravado em `testes.a_audicoes` e mostrado à CIS na correção da parte A. O limite de 15 min do teste continua valendo.
  - **B. Mapa:** 4 chamados, 7,5 pontos cada (marcador, região de atuação e unidade mais próxima). A unidade mais próxima é de propósito de outra região; o enunciado avisa que essa pergunta não depende da região.
  - **C. Planilha no formato Discover:** 3 perguntas, 10 pontos cada. A planilha é gerada por semente fixa. Gabarito: 11 / Bela Vista / 19.
- **Fim do tempo:** ao fim dos 15 minutos, a tela do teste do candidato trava (inclusive a parte A e o áudio) e é trocada pelo aviso de tentativa encerrada, com o que foi e o que não foi enviado; nova tentativa só mediante recurso formal à Senasp (a CIS libera pela segunda chance).
- **Mínimo:** 60 pontos.

## Como testar
- **Banco:** Postgres 16 local com stubs de `auth` (`auth.uid()` lendo `request.jwt.claim.sub`) e de `storage`. Rodar o schema e simular os papéis com `set role authenticated`.
- **Página:** cliente Supabase falso (in-memory) e a skill artifact-emulator para capturas de tela. O falso mais completo (`teste-ui/fake12.js`, fora do repositório) troca de perfil por `globalThis.__ROLE` (cis, coord, doc, aluno).
- **Desempenho:** `loadBase`, `loadEquipe` e `loadCand` buscam tudo numa onda só, em paralelo (`Promise.all`), com as tabelas ligadas embutidas pelo PostgREST (candidatos com `testes(*), documentos(*)...`; matrículas com `frequencias(*), notas(*), condutas(*), recursos(*)`). Não voltar a encadear `await` um depois do outro nem buscar tabelas sem filtro de turma. Nas políticas de RLS, `eh_cis()`, `eh_avaliador()`, `tem_papel()` e `auth.uid()` vão dentro de `(select ...)`. O cliente falso `teste-ui/fake12.js` entende os embutidos.
- **Antes de publicar:** rodar `node --check` numa cópia do `app.js` com extensão `.mjs` (`cp js/app.js /tmp/app.mjs && node --check /tmp/app.mjs`). Direto no `.js`, o Node não acusa, por exemplo, constante declarada duas vezes.

## Pendências
- **Cartilha de pré-cadastro:** falta o PDF. Quando chegar, vai para `assets/` e o caminho vai em `CARTILHA_URL`, no `js/config.js`.
- **E-mail:** configurar SMTP próprio no Supabase. O envio padrão tem limite baixo por hora.
- **Avisos automáticos:** e-mails de agendamento, de horário liberado e de resultado ainda não existem.
- **Próxima fase, gestão do curso:**
  - envio pelo aluno das evidências das práticas (prints) e do vídeo da prática instrucional;
  - banco de aprovados e egressos;
  - certificados;
  - relatórios por turma e por instituição.
- **Futuro:** login gov.br e migração para infraestrutura oficial do MJSP.
