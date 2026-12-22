// Processo seletivo CISCAD – página real (GitHub Pages + Supabase)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { listaPresenca, diasUteis, ufDe } from './presenca.js';
import { DISC, ATIV, discNome, qtsPadrao, cargaQts, abasPresenca, COMP, COMP_CURSO, MOTIVOS_DESLIG, slot, turnosComAula, aulasPerdidas, resumoFreq, situacaoNotas, NATUREZAS, natNome, resumoConduta, CURSO_NOME, CARGA_TOTAL, OBJ_GERAL, OBJ_ESPEC, situacaoFinal, periodoExtenso, dataExtenso, REACAO, DISC_REACAO, resumoReacao, discCompleto } from './curso.js';
import { relAtividade, relFinal, relacaoDiscentes, planilhaReacao } from './relatorios.js';
import { sugDocente, sugCoord, sugFinal, promptIA } from './sugestoes.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, AUDIO_URL, AUDIO_SEGUNDOS, OFICIO_URL, CARTILHA_URL } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const TZ = 'America/Sao_Paulo';

/* ======================= conteúdo fixo ======================= */
const PAPEIS = ['Gestor operacional', 'Ponto focal institucional', 'Administrador funcional (GSO)', 'Facilitador local', 'Suporte local (Nível 2)'];
const NENHUM = 'Nenhum destes papéis';
const FORMA_ALT = 'Ainda não tenho curso nem experiência em ensino, mas quero atuar como multiplicador na minha instituição (a coordenação do curso vai analisar)';
const FORMAS = ['Experiência como docente, instrutor ou multiplicador', 'Formação ou curso específico de docência (licenciatura, pedagogia, formação de instrutores)', 'Curso Docência e Segurança Pública: Noções Básicas (EaD Senasp, 30 h) ou equivalente, de mesmo tema e carga horária igual ou maior', FORMA_ALT];
// 14.2 atendido: pela opção alternativa basta a explicação (arquivo opcional); nas outras, o documento
const ensinoOk = c => c.formaEnsino === FORMA_ALT ? !!(c.ensinoJust || '').trim() : !!(c.docs.ensino && c.formaEnsino);
const REQS = [
  { k: 'cadoc', t: '14.1 CADOC concluído', d: 'Certificado do EaD Senasp', up: 1 },
  { k: 'ensino', t: '14.2 Preparo para ensinar', d: 'Escolha a forma de comprovação e envie o documento: declaração da instituição, diploma ou certificado. Sem curso nem experiência em ensino, use a última opção e explique: a coordenação analisa.', up: 1 },
  { k: 'oficio', t: '14.3 e 14.4 Vínculo e anuência da chefia', d: 'Ofício de indicação assinado pela chefia, no modelo do curso (um ofício pode relacionar vários indicados, em tabela): papéis, liberação integral e autorização para atuar na equipe local', up: 1 },
  { k: 'at', t: '14.5 Cadastro no Ambiente de Treinamento', d: 'Faça o pré-cadastro no Ambiente de Treinamento e envie para aprovação. A CIS/Sinesp confere pelo CPF; não precisa enviar arquivo.', up: 0 },
  { k: 'cel', t: '14.6 Smartphone compatível', d: 'Declaração nesta página, com sistema e versão', up: 0 },
  { k: 'equip', t: '14.7 Computador, câmera e conexão', d: 'Só na execução mediada por tecnologia; declaração nesta página', up: 0, med: 1 }];
const DIMS = [
  { k: 'com', t: 'Comunicação', q: ['Apresente-se e conte como a sua central funciona hoje e como vai funcionar com o Sinesp CAD.', 'Explique, como faria para um atendente recém-chegado, como um chamado é registrado hoje na sua central, mesmo que seja em papel ou planilha.', 'Conte uma situação em que você orientou um colega com dificuldade em um sistema ou procedimento.'] },
  { k: 'dig', t: 'Habilidade digital', q: ['Que sistemas ou ferramentas você usa no dia a dia e como costuma aprender um sistema novo?', 'Um colega diz que não consegue entrar em um sistema. Quais seriam as suas primeiras verificações?', 'Compartilhe a tela, abra a página do processo seletivo e localize o seu resultado no teste.'] },
  { k: 'disp', t: 'Disponibilidade para o papel', q: ['Quais papéis você vai exercer na equipe local e o que espera fazer depois do curso?', 'Como está organizada a sua liberação para o curso e para atuar depois? Você acumula escala ou chefia?', 'Quem mais compõe ou vai compor a equipe local da sua instituição?'] }];
const ROLES = [
  { p: PAPEIS[0], ic: 'fa-sitemap', d: 'Traduz as regras de funcionamento da central em configurações do sistema e acompanha a operação.' },
  { p: PAPEIS[1], ic: 'fa-handshake', d: 'Referência técnica do Sinesp CAD junto à Senasp e às unidades locais ou aos municípios geridos.' },
  { p: PAPEIS[2], ic: 'fa-sliders', d: 'Configura e mantém a estrutura da central. Como GSO, designa vinculadores e vincula usuários aos sistemas.' },
  { p: PAPEIS[3], ic: 'fa-chalkboard-user', d: 'Treina atendentes, despachantes, supervisores e Operadores Sinesp+ de forma padronizada.' },
  { p: PAPEIS[4], ic: 'fa-headset', d: 'Atende as dúvidas da operação diária, diagnostica problemas e escala o que não resolve.' }];
const NENH = 'Nenhuma dessas';
const SIS_ADM = [['Cadastrar usuários e perfis de acesso', 'fa-user-gear'], ['Configurar tabelas, parâmetros ou cadastros', 'fa-sliders'], ['Dar suporte a colegas e acionar o suporte técnico', 'fa-headset'], ['Treinar colegas no uso de um sistema', 'fa-chalkboard-user'], ['Participar da implantação de um sistema', 'fa-rocket'], [NENH, 'fa-ban']];
const NIV = ['Não uso', 'Básico', 'Intermediário', 'Avançado'];
const DIG = [
  { k: 'texto', ic: 'fa-file-word', t: 'Editor de texto', ex: 'Word, Google Docs, LibreOffice', h: ['Digitar, salvar e imprimir documentos', 'Usar estilos, tabelas, cabeçalho, revisão e gerar PDF', 'Criar modelos, sumário automático e mala direta'] },
  { k: 'planilha', ic: 'fa-file-excel', t: 'Planilha', ex: 'Excel, Google Planilhas', h: ['Digitar e formatar dados', 'Filtrar, ordenar e usar fórmulas simples, como SOMA e CONT.SE', 'Usar PROCV ou PROCX, tabela dinâmica e gráficos'] },
  { k: 'apres', ic: 'fa-file-powerpoint', t: 'Apresentações', ex: 'PowerPoint, Google Apresentações', h: ['Editar slides prontos', 'Montar uma apresentação com imagens e gráficos', 'Criar modelos próprios e apresentar com segurança'] },
  { k: 'com', ic: 'fa-envelope', t: 'E-mail, agenda e videoconferência', ex: 'Outlook, Gmail, Teams, Meet', h: ['Enviar e responder mensagens', 'Organizar pastas, anexar arquivos e agendar reuniões', 'Conduzir reuniões on-line, compartilhar tela e gravar'] },
  { k: 'nuvem', ic: 'fa-cloud', t: 'Arquivos e nuvem', ex: 'Google Drive, OneDrive, pastas da rede', h: ['Abrir e salvar arquivos', 'Organizar pastas e compartilhar com permissões', 'Editar em conjunto e recuperar versões anteriores'] },
  { k: 'ia', ic: 'fa-wand-magic-sparkles', t: 'Inteligência artificial', ex: 'ChatGPT, Gemini, Copilot, Claude', h: ['Fazer perguntas simples', 'Redigir, resumir e revisar textos de trabalho', 'Analisar dados ou montar rotinas com IA, conferindo o resultado'] },
  { k: 'mapas', ic: 'fa-map-location-dot', t: 'Mapas digitais', ex: 'Google Maps, Google Earth, Waze', h: ['Buscar um endereço', 'Traçar rotas, usar coordenadas e Street View', 'Marcar pontos, medir distâncias e usar camadas'] },
  { k: 'cel', ic: 'fa-mobile-screen', t: 'Celular e aplicativos', ex: 'Android ou iOS', h: ['Usar mensagens e ligações', 'Instalar e configurar aplicativos e permissões', 'Resolver problemas do aparelho e ajudar colegas'] }];
const CHEF_TXT = 'O perfil do aluno no PPC (item 7.3) prevê, preferencialmente, que o indicado não exerça cargo de chefia que limite a disponibilidade para a execução. E o item 14.4 exige que a chefia o libere de forma integral e exclusiva durante o curso, sem acúmulo de atividades de serviço. A inscrição segue, mas a disponibilidade será avaliada na conferência e na entrevista.';
const AMB = 'https://treinasinespseguranca.serpro.gov.br', VID = 'https://sinespdrive.mj.gov.br/index.php/s/PreCadastroSinesp';
const PRE_PASSOS = ['Acesse o Ambiente de Treinamento: <a href="' + AMB + '" target="_blank" rel="noopener">treinasinespseguranca.serpro.gov.br</a>.', 'Clique em "Faça seu cadastro aqui".', 'Use o acesso integrado do gov.br e identifique-se com o seu CPF.', 'Aceite o Termo de Uso e o Aviso de Privacidade.', 'Clique em "Tentar de outra forma".', 'Preencha exatamente com os parâmetros do ambiente de homologação e treinamento: <b>Nome da mãe:</b> Mamãe · <b>Ano:</b> 1980 · <b>Mês:</b> Janeiro · <b>Dia:</b> 01.', 'Clique em "Continuar".', 'Escolha a verificação por e-mail ou por celular, digite o código recebido e prossiga.', 'Cadastre uma senha de acesso e conclua a etapa inicial.', 'Acesse de novo o Ambiente de Treinamento, repita os passos iniciais com a nova senha, confirme o e-mail, preencha o formulário de pré-cadastro e envie para aprovação.'];

/* teste – parte A */
const NATS = ['Acidente de Trânsito', 'Furto de Veículo', 'Incêndio Em Veículo', 'Perturbação do Sossego', 'Resgate de Pessoa'];
const CHKS = [['fa-person', 'O Autor do fato está no local?'], ['fa-gun', 'O Autor do fato está armado?'], ['fa-user-injured', 'Há feridos com risco de morte?'], ['fa-users', 'Há risco de tumulto?'], ['fa-person-falling-burst', 'Fato está relacionado à Lei Maria da Penha?']];
/* teste – parte B (o gabarito fica no banco) */
const PTS = [[90, 60], [300, 52], [520, 120], [380, 230], [200, 100], [90, 180], [262, 168], [520, 250], [110, 300], [300, 330], [470, 345], [200, 370]];
const AREAS = [{ n: 'Região Norte', c: '#3b82c4', p: [[0, 0], [600, 0], [600, 150], [0, 130]] }, { n: 'Região Centro', c: '#d9a400', p: [[0, 130], [600, 150], [600, 280], [0, 265]] }, { n: 'Região Sul', c: '#2e9d5b', p: [[0, 265], [600, 280], [600, 400], [0, 400]] }];
const UNITS = [{ n: 'UR-01', x: 480, y: 70 }, { n: 'UR-02', x: 140, y: 210 }, { n: 'UR-03', x: 430, y: 330 }];
const lon = x => (-40.3450 + x * 0.00003).toFixed(4), lat = y => (-20.3100 - y * 0.00003).toFixed(4);
const CHAM = [
  'Rua das Acácias, esquina com a Av. Beira-Rio.',
  'Em frente à Praça da Matriz, do lado da igreja.',
  'Na Rua Projetada, depois do cruzamento com a Rua das Acácias, antes de chegar na Escola Municipal. Do lado do rio.',
  'Atrás do posto de combustível, ao lado do Terminal Rodoviário.'];
/* teste – parte C: planilha fictícia gerada com semente fixa */
const BAIRROS = ['Centro', 'Santa Luzia', 'Jardim América', 'Vila Nova', 'Bela Vista', 'Não Informado'];
const MOT = ['-', 'Outros', 'Boletim de Ocorrência', 'Prevenção encerrada', 'Atendida pelo SAMU', 'Averiguação Policial sem Alteração'];
const MES = ['Jan', 'Feb', 'Mar'];
const PLAN = (() => { let s = 20270301; const r = n => { s = s * 16807 % 2147483647; return s % n }; const out = []; for (let i = 0; i < 120; i++) { const m = r(3), d = r(28) + 1, h = r(24), mi = r(60), se = r(60), ms = r(1000); const loc = new Date(Date.UTC(2027, m, d, h, mi, se) - 3 * 3600e3); const p = n => String(n).padStart(2, '0'); const prot = 'CIDES' + loc.getUTCFullYear() + p(loc.getUTCMonth() + 1) + p(loc.getUTCDate()) + p(loc.getUTCHours()) + p(loc.getUTCMinutes()) + p(loc.getUTCSeconds()) + '-' + (r(30) + 1) + '-OC-' + ['CBM', 'PM', 'GM'][r(3)]; out.push({ m, d, ts: Date.UTC(2027, m, d, h, mi, se, ms), data: `${MES[m]} ${p(d)}, 2027 @ ${p(h)}:${p(mi)}:${p(se)}.${String(ms).padStart(3, '0')}`, bairro: BAIRROS[r(6)], nat: NATS[r(5)], prot, mot: MOT[r(6)] }) } return out.sort((a, b) => b.ts - a.ts) })();
const qcsv = v => '"' + String(v).replace(/"/g, '""') + '"';
const CSV = ['dataHoraRegistroChamadoUTC,bairro,naturezaInicialDescricao,nrProtocolo,motivoFinalizacaoDescricao', ...PLAN.map(o => [o.data, o.bairro, o.nat, o.prot, o.mot].map(qcsv).join(','))].join('\n');

/* ======================= estado ======================= */
const G = { turmas: [], minhas: [], pend: null, audio: null, user: null, perfil: null, turma: null, inst: [], minutos: 15, step: 0, me: null, slotsCand: [], resultado: null,
  cands: [], sel: null, horarios: [], equipe: [], usuarios: [], tent: [], qts: null, docentes: {}, mats: [], freqs: [], notas: [], condutas: [], recursos: [], recSel: [], relatorios: [], reacoes: [], minhasDisc: [], uFiltro: { q: '', tipo: '', pend: false }, gab: {}, recovery: false, authTab: 'entrar' };

/* ======================= utilidades ======================= */
const fmt = d => { const [y, m, dd] = String(d || '').split('-'); return dd ? `${dd}/${m}/${y}` : (d || '') };
const fmtDT = iso => iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ' às') : '';
const dayKey = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
const hourOf = iso => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const mmss = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
const cpfFmt = v => String(v || '').replace(/\D/g, '').replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
const pill = (s, t) => `<span class="pill ${s === 'apto' ? 'ok' : s === 'inapto' ? 'no' : s ? 'wait' : 'idle'}">${esc(t || ({ apto: 'Apto', inapto: 'Inapto', pendencia: 'Pendência' }[s] || 'Aguardando'))}</span>`;
let toastT = null;
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = err ? 'err' : ''; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true }, err ? 7000 : 3500) }
const errMsg = e => (e && (e.message || e.error_description)) || String(e);
async function run(fn, okMsg) { try { const r = await fn(); if (okMsg) toast(okMsg); return r } catch (e) { console.error(e); toast(errMsg(e), true); throw e } }
const must = ({ data, error }) => { if (error) throw error; return data };
const TMR = new Set(); function sI(f, t) { const id = setInterval(f, t); TMR.add(id); return id }
function stopAll() { TMR.forEach(i => clearInterval(i)); TMR.clear(); try { curAudio && curAudio.pause() } catch (e) { } curAudio = null }
let curAudio = null;
function download(name, data, type) { const b = data instanceof Blob ? data : new Blob([data], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000) }
const reqList = () => REQS.filter(r => !r.med || (G.turma && G.turma.forma !== 'Presencial'));

/* ======================= mapeamento banco ⇄ tela ======================= */
function blank() {
  return { id: null, nome: '', cpf: '', email: G.user?.email || '', tel: '', cargo: '', matricula: '', inst: '', unidade: '', mun: '', chefe: '', chefeEmail: '', papeis: [], chefia: '', disp: '', sit: '', sisAtual: '', tempo: '', sisAdm: [], digUso: '', chefiaCiente: false, plano: '', formaEnsino: '', inscrito: false,
    docs: {}, docPath: {}, decl: { so: '', ver: '', equip: false, pre: false }, conf: {}, teste: { t0: null, a: null, aOk: null, aDesc: 0, b: null, c: null }, pre: '', motivo: '', slot: '', slotId: null, avaliador: null, ficha: { com: '', dig: '', disp: '', j: {} } };
}
function toC(r, t, docs = [], confs = [], ent = null, hor = null) {
  const c = blank();
  Object.assign(c, { id: r.id, nome: r.nome, cpf: cpfFmt(r.cpf), nasc: r.nascimento || '', email: r.email, tel: r.telefone, cargo: r.cargo, matricula: r.matricula || '', inst: r.instituicao, unidade: r.unidade, mun: r.municipio, chefe: r.chefe, chefeEmail: r.chefe_email,
    papeis: r.papeis || [], chefia: r.chefia || '', chefiaCiente: !!r.chefia_ciente, disp: r.disponibilidade || '', sit: r.situacao_central || '', sisAtual: r.registro_atual || '', tempo: r.experiencia_despacho || '',
    digUso: r.uso_ferramentas || '', sisAdm: r.ja_fez || [], plano: r.plano || '', formaEnsino: r.forma_ensino || '', ensinoJust: r.ensino_justificativa || '', inscrito: true, userId: r.user_id, inscritoEm: r.inscrito_em,
    decl: { so: r.decl_so || '', ver: r.decl_versao || '', equip: !!r.decl_equip, pre: !!r.decl_pre_cadastro }, pre: r.pre_status || '', motivo: r.pre_motivo || '' });
  DIG.forEach(d => { c['dg_' + d.k] = (r.habilidades || {})[d.k] || '' });
  docs.forEach(d => { c.docs[d.requisito] = d.nome_arquivo; c.docPath[d.requisito] = d.caminho });
  confs.forEach(x => { if (x.conferido) c.conf[x.requisito] = 1 });
  if (t) c.teste = { t0: t.iniciado_em ? Date.parse(t.iniciado_em) : null, a: t.a_enviado_em ? (t.a_texto || '') : null, aNat: t.a_natureza, aFato: t.a_fato, aChk: t.a_checks, aAuto: t.a_auto == null ? null : +t.a_auto, aOk: t.a_elementos, aAud: t.a_audicoes, aDesc: +t.a_desconto || 0, b: t.b_enviado_em ? +t.b_pontos : null, c: t.c_enviado_em ? +t.c_pontos : null, bResp: t.b_respostas || null, cResp: t.c_respostas || null };
  if (ent) c.ficha = { com: ent.niveis?.com ?? '', dig: ent.niveis?.dig ?? '', disp: ent.niveis?.disp ?? '', j: ent.justificativas || {} };
  if (hor) { c.slot = hor.inicio; c.slotId = hor.id; c.avaliador = hor.avaliador_id }
  return c;
}
// correção feita com um gabarito de outro tamanho (a lista de elementos mudou depois) não vale: precisa ser refeita
const aDefasada = c => !!c.teste.aOk && Array.isArray(G.gab.a_elementos) && c.teste.aOk.length !== G.gab.a_elementos.length;
const scoreA = c => c.teste.aOk && !aDefasada(c) ? Math.max(0, Math.round((c.teste.aOk.reduce((a, b) => a + b, 0) * 30 / Math.max(1, c.teste.aOk.length) + (c.teste.aAuto || 0) - (+c.teste.aDesc || 0)) * 10) / 10) : null;
const total = c => { const a = scoreA(c); if (a == null || c.teste.b == null || c.teste.c == null) return null; return Math.round((a + c.teste.b + c.teste.c) * 10) / 10 };
const docsOk = c => reqList().every(r => c.conf[r.k]);
const docsSent = c => reqList().filter(r => r.k === 'ensino' ? ensinoOk(c) : r.up ? c.docs[r.k] : r.k === 'at' ? c.decl.pre : r.k === 'cel' ? c.decl.so && c.decl.ver : c.decl.equip).length;
const fichaRes = c => { const v = ['com', 'dig', 'disp'].map(k => c.ficha[k]); if (v.some(x => x === '' || x == null)) return ''; const n = v.map(Number); return n.includes(0) || n.reduce((a, b) => a + b, 0) < 4 ? 'inapto' : 'apto' };
const finalRes = c => c.recFinal ? c.recFinal : c.pre === 'inapto' ? 'inapto' : c.pre !== 'apto' ? '' : fichaRes(c);   // recFinal: revisto em recurso

/* ======================= carga de dados ======================= */
const TKEY = 'ciscad-turma', MKEY = 'ciscad-modo';
const staff = () => !!G.perfil && !G.asAluno;
const PAPEL_NOME = { master: 'Administrador master', cis: 'CIS/Sinesp', avaliador: 'Avaliador', coordenador: 'Coordenador', docente: 'Docente' };
const tem = r => (G.papeis || []).includes(r);
const PAPEIS_EQ = ['master', 'cis', 'avaliador', 'coordenador', 'docente'];
const papeisTxt = ps => PAPEIS_EQ.filter(r => (ps || []).includes(r)).map(r => PAPEL_NOME[r]).join(' + ');
// coordenador/docente sem CIS nem avaliador: só as turmas em que foi designado
const ehEquipeCurso = () => staff() && !tem('cis') && !tem('avaliador') && (tem('coordenador') || tem('docente'));
async function loadBase() {
  let q = sb.from('turmas').select('*').order('inicio');
  if (!staff()) q = q.eq('ativa', true);
  // primeira onda, em paralelo: turmas, turmas do coordenador/docente, inscrições do candidato e configuração
  const [turmas, ligadas, minhas, cfg] = await Promise.all([q.then(must),
    ehEquipeCurso() ? sb.from('turma_curso').select('turma_id').then(must) : null,
    G.user && !staff() ? sb.from('candidatos').select('turma_id').eq('user_id', G.user.id).then(must) : [],
    sb.from('config').select('chave,valor').in('chave', ['minutos_teste', 'audio_a']).then(must)]);
  G.turmas = ligadas ? turmas.filter(t => ligadas.some(x => x.turma_id === t.id)) : turmas;
  G.minhas = minhas.map(x => x.turma_id);
  // um candidato também vê a turma em que já está inscrito, mesmo que ela tenha saído da lista
  const faltam = G.minhas.filter(id => !G.turmas.some(t => t.id === id));
  if (faltam.length) G.turmas = G.turmas.concat(must(await sb.from('turmas').select('*').in('id', faltam)));
  const salva = (() => { try { return localStorage.getItem(TKEY) } catch (e) { return null } })();
  const pref = G.turma?.id || (staff() || G.minhas.includes(salva) ? salva : null);
  G.turma = G.turmas.find(t => t.id === pref) || (staff() ? (G.turmas.find(t => t.ativa) || G.turmas[0]) : null) || null;
  G.inst = G.turma ? must(await sb.from('instituicoes').select('id,nome').eq('turma_id', G.turma.id).order('nome')) : [];
  const cv = Object.fromEntries(cfg.map(x => [x.chave, x.valor]));
  G.minutos = cv.minutos_teste ? +cv.minutos_teste : 15;
  G.audioPadrao = cv.audio_a && cv.audio_a.caminho ? cv.audio_a : null;   // padrão enviado pela CIS (senão, o arquivo da página)
  G.audio = G.turma?.audio?.caminho ? G.turma.audio : G.audioPadrao;
}
async function loadPerfil() {
  G.perfil = null; if (!G.user) return;
  const p = must(await sb.from('perfis').select('papeis,nome').eq('user_id', G.user.id).maybeSingle());
  G.papeis = p?.papeis || []; G.perfil = G.papeis.length ? G.papeis.join(',') : null; G.perfilNome = p?.nome;
  try { G.asAluno = !!G.perfil && localStorage.getItem(MKEY) === 'aluno' } catch (e) { G.asAluno = false }
}
async function loadCand() {
  // uma onda só: a inscrição com o que depende dela embutido, mais as funções do candidato, em paralelo
  const tid = G.turma.id, q = p => p.then(must), opc = p => p.then(must).catch(() => null);
  const um = x => Array.isArray(x) ? (x[0] || null) : (x || null);
  const [r, slots, resultado, corr, tc, feita] = await Promise.all([
    q(sb.from('candidatos').select('*, testes(*), documentos(*), conferencias(*), tentativas(em), recursos_selecao(*), matriculas(*, frequencias(*), notas(*), condutas(*), recursos(*))').eq('user_id', G.user.id).eq('turma_id', tid).maybeSingle()),
    opc(sb.rpc('horarios_disponiveis', { p_turma: tid })),
    opc(sb.rpc('meu_resultado', { p_turma: tid })),
    opc(sb.rpc('meu_teste_correcao', { p_turma: tid })),
    opc(sb.from('turma_curso').select('qts').eq('turma_id', tid).maybeSingle()),
    opc(sb.from('reacao_feita').select('turma_id').eq('turma_id', tid).eq('user_id', G.user.id))]);
  if (!r) { G.me = blank(); G.minhaMat = null; return }
  G.me = toC(r, um(r.testes), r.documentos || [], r.conferencias || []);
  G.me.tent = (r.tentativas || []).length;
  G.slotsCand = slots || [];
  const meu = G.slotsCand.find(s => s.meu); if (meu) { G.me.slot = meu.inicio; G.me.slotId = meu.id }
  G.resultado = resultado;
  G.corr = G.me.teste.t0 ? (corr || {}) : {};
  G.meusRecSel = (r.recursos_selecao || []).sort((a, b) => a.em.localeCompare(b.em));
  const m = um(r.matriculas);
  G.minhaMat = m ? (({ frequencias, notas, condutas, recursos, ...x }) => x)(m) : null;
  if (m) {
    G.qts = tc?.qts || qtsPadrao(); G.minhasFreqs = m.frequencias || []; G.minhasNotas = m.notas || [];
    G.minhasCond = (m.condutas || []).sort((a, b) => a.ocorrido_em.localeCompare(b.ocorrido_em));
    G.meusRec = (m.recursos || []).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
    G.reacaoFeita = (feita || []).length > 0;
  }
}
async function loadEquipe() {
  // tudo em paralelo, numa onda só: tabelas ligadas vêm embutidas (candidatos com testes, documentos etc.; matrículas com frequência, notas etc.)
  const tid = G.turma.id, cis = isCis();
  const q = p => p.then(must), opc = p => p.then(must).catch(() => null);
  const um = x => Array.isArray(x) ? (x[0] || null) : (x || null);
  const [cands, hors, curso, mats, rels, reacs, glob] = await Promise.all([
    q(sb.from('candidatos').select(`*, testes(*), documentos(*), conferencias(*), entrevistas(*)${cis ? ', recursos_selecao(*)' : ''}`).eq('turma_id', tid).order('nome')),
    q(sb.from('horarios').select('*').eq('turma_id', tid).order('inicio')),
    opc(sb.from('turma_curso').select('*').eq('turma_id', tid).maybeSingle()),
    opc(sb.from('matriculas').select('*, frequencias(*), notas(*), condutas(*), recursos(*)').eq('turma_id', tid)),
    opc(sb.from('relatorios').select('*').eq('turma_id', tid)),
    opc(sb.from('reacoes').select('*').eq('turma_id', tid)),
    cis ? Promise.all([q(sb.from('candidatos').select('turma_id')), opc(sb.from('matriculas').select('turma_id')), opc(sb.from('instituicoes').select('turma_id,nome')), q(sb.from('perfis').select('*').order('email')),
      q(sb.from('gabarito').select('*')), q(sb.from('gabarito_turma').select('chave,valor').eq('turma_id', tid)), opc(sb.from('tentativas').select('*').order('em')),
      sb.rpc('listar_usuarios').then(r => r)]) : null]);
  G.horarios = hors;
  G.cands = cands.map(r => toC(r, um(r.testes), r.documentos || [], r.conferencias || [], um(r.entrevistas), hors.find(h => h.candidato_id === r.id)));
  // curso: QTS, instrutores, matrículas, frequência, notas, conduta e recursos (a RLS limita o que cada perfil vê)
  G.curso = curso; G.qts = curso?.qts || qtsPadrao(); G.docentes = curso?.docentes || {};
  G.mats = (mats || []).map(({ frequencias, notas, condutas, recursos, ...m }) => m);
  G.freqs = (mats || []).flatMap(m => m.frequencias || []); G.notas = (mats || []).flatMap(m => m.notas || []);
  G.condutas = (mats || []).flatMap(m => m.condutas || []).sort((a, b) => a.ocorrido_em.localeCompare(b.ocorrido_em));
  G.recursos = (mats || []).flatMap(m => m.recursos || []).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  G.relatorios = rels || []; G.reacoes = reacs || [];
  if (cis) {
    G.recSel = cands.flatMap(r => r.recursos_selecao || []).sort((a, b) => a.em.localeCompare(b.em));
    G.cands.forEach(c => { const f = G.recSel.filter(r => r.candidato_id === c.id && r.etapa === 'final' && r.decisao === 'deferido').pop(); c.recFinal = f ? f.resultado_novo : null });
    const [todos, matsT, inst, equipe, gab, gabT, tent, usu] = glob;
    G.contagem = todos.reduce((m, x) => (m[x.turma_id] = (m[x.turma_id] || 0) + 1, m), {});
    G.contMat = (matsT || []).reduce((m, x) => (m[x.turma_id] = (m[x.turma_id] || 0) + 1, m), {});
    G.instTodas = inst || []; G.equipe = equipe; G.tent = tent || [];
    G.gabPadrao = Object.fromEntries(gab.map(g => [g.chave, g.valor])); G.gabTurma = Object.fromEntries(gabT.map(g => [g.chave, g.valor])); G.gab = { ...G.gabPadrao, ...G.gabTurma };
    if (G.qtsEd?.turma !== tid || !G.qtsEd?.sujo) G.qtsEd = { turma: tid, sujo: false, q: JSON.parse(JSON.stringify(G.qts)) };
    if (usu.error) { G.usuarios = []; G.uErro = errMsg(usu.error) } else { G.usuarios = usu.data || []; G.uErro = null }
  }
  G.souCoord = isCis() || tem('coordenador') && slot(G.docentes.coordenador).user_id === G.user.id;
  G.minhasDisc = isCis() || G.souCoord ? DISC.map(d => d.c) : tem('docente') ? Object.entries(G.docentes.disc || {}).filter(([, v]) => [v.d1, v.d2].some(x => slot(x).user_id === G.user.id)).map(([k]) => k) : [];
  if (!G.cands.some(c => c.id === G.sel)) G.sel = G.cands[0]?.id || null;
}
async function reload() {
  if (staff()) await loadEquipe(); else await loadCand();
  render();
}

/* ======================= cabeçalho e login ======================= */
function head() {
  const t = G.turma;
  // a faixa da turma só aparece para o candidato; a equipe já vê a turma no seletor
  $('#turmaBar').hidden = !t || staff();
  $('#turmaLine').innerHTML = staff() ? '' : t ? `<i class="fas fa-calendar-days"></i> ${esc(t.nome)}${t.local ? ' · ' + esc(t.local) : ''} · ${esc(t.forma)} · ${fmt(t.inicio)} a ${fmt(t.fim)} · ${t.vagas} vagas · inscrições até ${fmt(t.inscricoes_ate)} ${staff() ? '' : '<button type="button" class="linkbtn" id="trocar"><i class="fas fa-list"></i> Ver turmas abertas</button>'}` : 'Turmas abertas do CISCAD';
  const tr = $('#trocar'); if (tr) tr.onclick = () => { escolher(null) };
  $('#who').hidden = !G.user;
  if (G.user) $('#whoTxt').innerHTML = `${esc(G.user.email)}${staff() ? ' · ' + papeisTxt(G.papeis) : G.perfil ? ' · como aluno' : ''}${G.perfil ? ` <button type="button" class="btn ghost" id="modo"><i class="fas ${staff() ? 'fa-user-graduate' : 'fa-user-shield'}"></i> ${staff() ? 'Entrar como aluno' : (isCis() ? 'Voltar à área da CIS/Sinesp' : 'Voltar à área da equipe')}</button>` : ''}`;
  const md = $('#modo'); if (md) md.onclick = () => trocarModo(!G.asAluno);
}
function authView() {
  stopAll();
  const tab = G.recovery ? 'nova' : G.authTab;
  $('#app').innerHTML = `<section class="card auth"><h2>${tab === 'nova' ? 'Nova senha' : 'Acesse a página'}</h2>
<p class="lead">${tab === 'nova' ? 'Digite a nova senha da sua conta.' : 'Use o seu e-mail institucional. Candidatos e equipe da CIS/Sinesp entram pelo mesmo lugar.'}</p>
${tab !== 'nova' ? '<p><button type="button" class="linkbtn" id="voltaT" style="padding:0"><i class="fas fa-arrow-left"></i> Ver turmas abertas</button></p>' : ''}
<p class="warnbox amber avisoconta"><i class="fas fa-key"></i> Esta conta é só da página do processo seletivo do CISCAD. <b>Não use a senha do Sinesp Segurança nem a do gov.br</b>: ${tab === 'entrar' ? 'entre com a senha que você criou aqui.' : 'crie uma senha própria para esta página.'}</p>
${G.turma && tab !== 'nova' ? `<p class="note">Turma escolhida: <b>${esc(G.turma.nome)}</b>. Na primeira vez, clique em "Criar conta".</p>` : ''}
${tab === 'nova' ? '' : `<div class="tabs seg" role="group" aria-label="Acesso">${[['entrar', 'Entrar'], ['criar', 'Criar conta'], ['esqueci', 'Esqueci a senha']].map(([k, l]) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>`}
<form id="fAuth" class="grid" style="grid-template-columns:1fr">
${tab !== 'nova' ? '<label>E-mail<input type="email" id="aEmail" autocomplete="email" required></label>' : ''}
${tab !== 'esqueci' ? `<label>Senha<input type="password" id="aPass" minlength="8" autocomplete="${tab === 'entrar' ? 'current-password' : 'new-password'}" required></label>` : ''}
${tab === 'criar' || tab === 'nova' ? '<label>Repita a senha<input type="password" id="aPass2" minlength="8" autocomplete="new-password" required></label><p class="note" style="margin:0">Mínimo de 8 caracteres.</p>' : ''}
<div class="row"><button class="btn red">${{ entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Enviar link para trocar a senha', nova: 'Salvar nova senha' }[tab]}</button></div></form>
${tab === 'entrar' ? `<div class="reenvio ${G.reenvio ? 'alerta' : ''}" id="reenvioBox">${G.reenvio ? `<p><b>${esc(G.reenvio)}</b></p>` : ''}<p class="note">Não recebeu o e-mail de confirmação, ou o link venceu (ele vale por 24 horas)? Digite o e-mail acima e peça outro.</p><button type="button" class="btn ghost" id="reenviar"><i class="fas fa-envelope"></i> Reenviar e-mail de confirmação</button></div>` : ''}</section>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { G.authTab = b.dataset.tab; authView() });
  const vt = $('#voltaT'); if (vt) vt.onclick = () => { G.loginAsk = false; escolher(null) };
  if (G.reenvioEmail && $('#aEmail')) $('#aEmail').value = G.reenvioEmail;
  const rv = $('#reenviar'); if (rv) rv.onclick = async () => {
    const email = $('#aEmail').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Digite o seu e-mail no campo E-mail.', true); $('#aEmail').focus(); return }
    rv.disabled = true;
    try { must(await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + location.pathname } })); G.reenvio = null; G.reenvioEmail = email; toast('Se a conta existir e ainda não estiver confirmada, enviamos um novo e-mail. Veja também a caixa de spam.') }
    catch (err) { toast(/rate|seconds|security purposes/i.test(errMsg(err)) ? 'Aguarde um minuto antes de pedir outro e-mail.' : traduz(errMsg(err)), true) }
    finally { rv.disabled = false }
  };
  $('#fAuth').onsubmit = async e => {
    e.preventDefault(); const f = e.target; f.classList.add('busy');
    const email = $('#aEmail')?.value.trim(), pass = $('#aPass')?.value, pass2 = $('#aPass2')?.value;
    const back = location.origin + location.pathname;
    try {
      if ((tab === 'criar' || tab === 'nova') && pass !== pass2) throw new Error('As senhas não conferem.');
      if (tab === 'entrar') must(await sb.auth.signInWithPassword({ email, password: pass }));
      else if (tab === 'criar') { const d = must(await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: back } })); if (!d.session) { toast('Conta criada. Abra o e-mail de confirmação que enviamos e depois entre com a sua senha.'); G.authTab = 'entrar'; authView(); return } }
      else if (tab === 'esqueci') { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: back })); toast('Se o e-mail estiver cadastrado, você vai receber um link para trocar a senha.'); return }
      else if (tab === 'nova') { must(await sb.auth.updateUser({ password: pass })); G.recovery = false; toast('Senha atualizada.'); await start(); }
    } catch (err) {
      const m = errMsg(err); toast(traduz(m), true);
      if (tab === 'entrar' && /not confirmed/i.test(m)) { G.reenvio = 'Seu e-mail ainda não foi confirmado. Peça um novo link abaixo.'; G.reenvioEmail = email; authView(); $('#reenvioBox')?.scrollIntoView({ block: 'center' }) }
    } finally { f.classList.remove('busy') }
  };
}
const traduz = m => ({ 'Invalid login credentials': 'E-mail ou senha incorretos.', 'Email not confirmed': 'Confirme o e-mail pelo link que enviamos antes de entrar.', 'User already registered': 'Já existe conta com este e-mail. Use "Entrar" ou "Esqueci a senha".' }[m] || m);

/* ======================= visão do candidato ======================= */
const STEPS = ['Inscrição', 'Documentos', 'Teste', 'Entrevista', 'Resultado', 'Curso'];
const passos = () => G.minhaMat ? STEPS : STEPS.slice(0, 5);
function stepState(i) { const c = G.me; return [c.inscrito, c.inscrito && docsSent(c) === reqList().length, c.teste.a !== null && c.teste.b !== null && c.teste.c !== null, !!c.slot, G.resultado != null, false][i] }
function cand() {
  const c = G.me;
  if (!c.inscrito) G.step = 0;
  if (G.step === 5 && !G.minhaMat) G.step = 4;
  const strip = `<nav class="steps ${G.minhaMat ? 'seis' : ''}" aria-label="Etapas">${passos().map((s, i) => `<button data-step="${i}" class="${i === 5 ? 'curso' : stepState(i) ? 'done' : 'todo'}" aria-current="${G.step === i}" ${!c.inscrito && i ? 'disabled' : ''}><b>${i + 1}. ${s}</b><span>${i === 5 ? (G.minhaMat.situacao === 'ativa' ? 'Matriculado' : 'Encerrado') : stepState(i) ? 'Concluído' : i === 2 && tentEncerrada(c) ? 'Tempo esgotado' : 'Pendente'}</span></button>`).join('')}</nav>`;
  // quem se inscreveu antes do campo existir completa a data de nascimento aqui
  const nascBox = c.inscrito && !c.nasc ? `<section class="card warnbox amber"><form id="fNasc" class="row" style="margin:0;align-items:end"><p style="flex:1 1 320px;margin:0"><i class="fas fa-cake-candles"></i> <b>Falta a sua data de nascimento.</b> Ela entra na relação de discentes enviada à Senasp.</p><label style="flex:0 1 200px;margin:0">Data de nascimento<input type="date" id="nascX" required min="1940-01-01"></label><button class="btn red">Salvar</button></form></section>` : '';
  $('#app').innerHTML = strip + nascBox + [insc, docs, teste, entrev, resul, cursoAluno][G.step](c);
  const fn = $('#fNasc'); if (fn) fn.onsubmit = async e => { e.preventDefault(); try { await run(async () => must(await sb.rpc('salvar_nascimento', { p_turma: G.turma.id, p_data: $('#nascX').value })), 'Data de nascimento salva.') } catch (err) { return } await reload() };
  if (G.step === 5) { $$('[data-step]').forEach(b => b.onclick = () => { G.step = +b.dataset.step; render() }); return bindCursoAluno() }
  bindCand();
}
const chips = (name, arr, v) => `<div class="chips" role="radiogroup">${arr.map(o => { const [t, ic] = Array.isArray(o) ? o : [o, '']; return `<label class="chip"><input type="radio" name="${name}" value="${esc(t)}" ${v === t ? 'checked' : ''}><span>${ic ? `<i class="fas ${ic}"></i>` : ''}${esc(t)}</span></label>` }).join('')}</div>`;
const chipsM = (name, arr, v) => `<div class="chips" role="group">${arr.map(([t, ic]) => `<label class="chip"><input type="checkbox" name="${name}" value="${esc(t)}" ${(v || []).includes(t) ? 'checked' : ''}><span><i class="fas ${ic}"></i>${esc(t)}</span></label>`).join('')}</div>`;
const INSC_REQ = ['nome', 'cpf', 'nasc', 'email', 'tel', 'cargo', 'inst', 'unidade', 'mun', 'chefe', 'chefeEmail'];
const INSC_RAD = ['chefia', 'disp', 'sit', 'sisAtual', 'tempo', ...DIG.map(d => 'dg_' + d.k)];
const INSC_MUL = ['sisAdm'];
const digHint = (d, v) => { const i = NIV.indexOf(v); return i > 0 ? d.h[i - 1] : i === 0 ? 'Não usa no trabalho' : 'Escolha o nível' };
const prazoOk = () => G.turma && new Date().toLocaleDateString('en-CA', { timeZone: TZ }) <= G.turma.inscricoes_ate;
function insc(c) {
  const aberto = prazoOk();
  return `<section class="card"><h2>Inscrição</h2><p class="lead">Preencha com os dados de quem foi indicado pela instituição. O curso forma a equipe local que vai implantar e sustentar o Sinesp CAD: não é preciso já conhecer o sistema.</p>
${aberto ? '' : `<p class="pill no">As inscrições desta turma terminaram em ${fmt(G.turma.inscricoes_ate)}.${c.inscrito ? ' Os dados abaixo não podem mais ser alterados.' : ''}</p>`}
<div class="prog"><div class="pbar"><i id="pFill"></i></div><span id="pTxt" class="note">0 de 0 itens</span></div>
<form id="fInsc" ${aberto ? '' : 'inert'}>
<div class="sec"><h3><i class="fas fa-id-card"></i> Quem é você</h3><div class="grid">
<label>Nome completo<input type="text" id="nome" data-nome value="${esc(c.nome)}" autocomplete="name"></label>
<label>CPF<input type="text" id="cpf" inputmode="numeric" value="${esc(c.cpf)}" placeholder="000.000.000-00" maxlength="14"></label>
<label>Data de nascimento<input type="date" id="nasc" value="${esc(c.nasc || '')}" min="1940-01-01" max="${new Date(Date.now() - 16 * 365.25 * 864e5).toISOString().slice(0, 10)}"></label>
<label>E-mail institucional<input type="email" id="email" value="${esc(c.email)}"></label>
<label>Telefone com DDD<input type="text" id="tel" inputmode="tel" value="${esc(c.tel)}" placeholder="(00) 00000-0000" maxlength="15"></label>
<label>Cargo, posto ou graduação<input type="text" id="cargo" value="${esc(c.cargo)}"></label>
<label>Matrícula funcional <span class="note">(opcional)</span><input type="text" id="matricula" value="${esc(c.matricula)}"></label>
</div></div>
<div class="sec"><h3><i class="fas fa-building-shield"></i> Sua instituição</h3><div class="grid">
<label>Instituição<select id="inst"><option value="">Escolha</option>${G.inst.map(o => `<option ${c.inst === o.nome ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select>${G.inst.length ? '' : '<small class="note">A lista de instituições ainda não foi aberta pela CIS/Sinesp.</small>'}</label>
<label>Unidade de lotação<input type="text" id="unidade" value="${esc(c.unidade)}" placeholder="Ex.: central de operações"></label>
<label>Município e UF<input type="text" id="mun" value="${esc(c.mun)}" placeholder="Ex.: Vitória/ES"></label>
<label>Chefia que assina a indicação<input type="text" id="chefe" value="${esc(c.chefe)}" placeholder="Nome e cargo"></label>
<label class="full">E-mail da chefia<input type="email" id="chefeEmail" value="${esc(c.chefeEmail)}"></label>
</div></div>
<div class="sec"><h3><i class="fas fa-people-group"></i> Seu papel na equipe local</h3>
<p class="note" style="margin:0 0 10px">Marque todos os papéis que você vai exercer. É comum acumular mais de um.</p>
<div class="roles">${ROLES.map(r => `<label class="role"><input type="checkbox" name="papel" value="${esc(r.p)}" ${c.papeis.includes(r.p) ? 'checked' : ''}><span class="rc"><i class="fas ${r.ic}"></i><b>${esc(r.p)}</b><small>${esc(r.d)}</small><em class="fas fa-circle-check"></em></span></label>`).join('')}
<label class="role none"><input type="checkbox" name="papel" value="${NENHUM}" ${c.papeis.includes(NENHUM) ? 'checked' : ''}><span class="rc"><i class="fas fa-ban"></i><b>${NENHUM}</b><small>Não vou exercer nenhum dos papéis acima.</small><em class="fas fa-circle-check"></em></span></label></div>
<p class="warnbox" id="papelWarn" ${c.papeis.includes(NENHUM) ? '' : 'hidden'}><i class="fas fa-triangle-exclamation"></i> O curso forma quem vai exercer esses papéis. Sem nenhum deles, a inscrição segue, mas o resultado da pré-qualificação será inapto.</p>
<div class="grid" style="margin-top:14px"><div><label>Exerce cargo de chefia?</label>${chips('chefia', [['Sim', 'fa-user-tie'], ['Não', 'fa-user']], c.chefia)}
<div class="warnbox amber" id="chefWarn" ${c.chefia === 'Sim' ? '' : 'hidden'}><p><i class="fas fa-circle-info"></i> ${CHEF_TXT}</p><label class="checks"><input type="checkbox" id="chefCi" ${c.chefiaCiente ? 'checked' : ''}> Estou ciente e confirmo que terei tempo para executar os papéis marcados.</label></div></div>
<div><label>Disponibilidade para atuar depois do curso</label>${chips('disp', ['Integral, na implantação', 'Parcial, conciliando com a escala', 'Parcial, conciliando com a chefia', 'Ainda não definida'], c.disp)}</div></div></div>
<div class="sec"><h3><i class="fas fa-laptop"></i> Suas habilidades digitais</h3>
<p class="note" style="margin:0 0 10px">Vale para o trabalho e para a vida pessoal. Não há resposta certa: o curso usa estas ferramentas, e a resposta ajuda a CIS/Sinesp a preparar a turma. Ao escolher o nível, veja embaixo o que ele significa.</p>
<div class="dig">${DIG.map(d => { const v = c['dg_' + d.k] || ''; return `<div class="dgrow"><div class="dgn"><i class="fas ${d.ic}"></i><div><b>${esc(d.t)}</b><small>${esc(d.ex)}</small></div></div><div>${chips('dg_' + d.k, NIV, v)}<small class="dgh" id="h_${d.k}">${esc(digHint(d, v))}</small></div></div>` }).join('')}</div>
<label style="margin-top:12px">Para que você mais usa essas ferramentas? <span class="note">(opcional) Ex.: relatórios do serviço, escalas em planilha, apresentações de instrução.</span><textarea id="digUso" style="min-height:70px">${esc(c.digUso || '')}</textarea></label></div>
<div class="sec"><h3><i class="fas fa-tower-broadcast"></i> Sua central e o Sinesp CAD</h3>
<label>Situação da sua central</label>${chips('sit', [['Primeira central com sistema informatizado', 'fa-seedling'], ['Migrando de outro sistema para o Sinesp CAD', 'fa-right-left'], ['Já usa o Sinesp CAD e vai ampliar', 'fa-up-right-and-down-left-from-center'], ['Município Gestor, orientando municípios geridos', 'fa-diagram-project'], ['Central ainda em estruturação', 'fa-helmet-safety']], c.sit)}
<label style="margin-top:12px">Como os chamados são registrados hoje</label>${chips('sisAtual', [['Papel ou planilha', 'fa-file-pen'], ['Sistema próprio do estado ou município', 'fa-server'], ['Outro sistema de atendimento e despacho', 'fa-desktop'], ['Sinesp CAD', 'fa-circle-check'], ['A central ainda não opera', 'fa-clock']], c.sisAtual)}
<div class="grid" style="margin-top:12px"><div><label>Experiência em atendimento e despacho</label>${chips('tempo', ['Nenhuma', 'Menos de 1 ano', 'De 1 a 5 anos', 'Mais de 5 anos'], c.tempo)}</div></div>
<label style="margin-top:12px">Além de usar, o que você já fez com algum sistema? <span class="note">Marque todos que se aplicam.</span></label>${chipsM('sisAdm', SIS_ADM, c.sisAdm)}
<label style="margin-top:12px">Como pretende atuar na implantação e na sustentação do Sinesp CAD na sua instituição? <span class="note">(opcional)</span><textarea id="plano" style="min-height:90px">${esc(c.plano)}</textarea></label></div>
<div class="row"><button class="btn red"><i class="fas fa-paper-plane"></i> ${c.inscrito ? 'Atualizar inscrição' : 'Confirmar inscrição'}</button>${c.inscrito ? `<span class="pill ok">Inscrição registrada em ${esc(fmtDT(c.inscritoEm))}</span>` : ''}<span id="msg" class="note" role="alert"></span></div>
</form></section>`
}
function docs(c) {
  return `<section class="card"><h2>Documentos e declarações</h2><p class="lead">Um item por requisito da seção 14 do PPC. Arquivos em PDF, JPG ou PNG, até 10 MB. Um arquivo novo substitui o anterior e volta para conferência.</p>
${reqList().map(r => `<div class="req"><div><b>${esc(r.t)}</b><small>${esc(r.d)}</small></div><div>${
  r.up ? `${r.k === 'ensino' ? `<div class="formas">${FORMAS.map(f => `<label class="checks" style="font-weight:400"><input type="radio" name="forma" value="${esc(f)}" ${c.formaEnsino === f ? 'checked' : ''}> ${esc(f)}</label>`).join('')}</div>${c.formaEnsino === FORMA_ALT ? `<label style="margin-bottom:8px">Conte por que quer atuar como multiplicador e como pretende se preparar para ensinar <span class="note">(obrigatório nesta opção; é o que a coordenação vai analisar)</span><textarea id="ensJust" maxlength="2000" style="min-height:90px">${esc(c.ensinoJust)}</textarea></label><span class="note" style="display:block;margin-bottom:4px">Se tiver algo que ajude na análise (declaração da chefia, por exemplo), anexe abaixo. É opcional.</span>` : ''}` : ''}${r.k === 'oficio' ? `<a class="btn ghost" href="${OFICIO_URL}" download style="margin-bottom:8px;text-decoration:none;display:inline-flex;gap:6px;align-items:center"><i class="fas fa-file-word"></i> Baixar modelo de ofício (.docx)</a><br>` : ''}<input type="file" data-doc="${r.k}" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" aria-label="${esc(r.t)}">${c.docs[r.k] ? `<small>Enviado: ${esc(c.docs[r.k])}</small>` : ''}`
  : r.k === 'cel' ? `<div class="grid"><label>Sistema<select id="so"><option value="">Escolha</option>${['Android', 'iOS'].map(o => `<option ${c.decl.so === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label><label>Versão<input type="text" id="ver" value="${esc(c.decl.ver)}"></label></div>`
  : r.k === 'equip' ? `<label class="checks"><input type="checkbox" id="equip" ${c.decl.equip ? 'checked' : ''}> Declaro dispor de computador com câmera, microfone e conexão estável</label>`
  : r.k === 'at' ? preCad(c) : ''}</div><div>${c.conf[r.k] ? pill('apto', 'Conferido') : pill('', (r.k === 'ensino' ? ensinoOk(c) : r.up ? c.docs[r.k] : r.k === 'at' ? c.decl.pre : r.k === 'cel' ? c.decl.so && c.decl.ver : c.decl.equip) ? 'Em conferência' : 'Falta')}</div></div>`).join('')}
${c.pre === 'pendencia' ? `<p class="pill no">Pendência: ${esc(c.motivo)}</p>` : ''}</section>`
}
const preCad = c => `<div class="pre"><div class="row" style="margin:0 0 8px;gap:8px;flex-wrap:wrap">
<a class="btn" href="${AMB}" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square"></i> Fazer o cadastro</a>
<a class="btn ghost" href="${VID}" target="_blank" rel="noopener"><i class="fas fa-circle-play"></i> Vídeo de orientação</a>
${CARTILHA_URL ? `<a class="btn ghost" href="${CARTILHA_URL}" download><i class="fas fa-file-pdf"></i> Baixar cartilha (PDF)</a>` : ''}</div>
<details><summary><b>Passo a passo rápido</b></summary><ol>${PRE_PASSOS.map(x => `<li>${x}</li>`).join('')}</ol></details>
<label class="checks" style="margin-top:8px"><input type="checkbox" id="preOk" ${c.decl.pre ? 'checked' : ''}> Já enviei o pré-cadastro para aprovação</label></div>`;

const audKey = c => 'ciscad-audio-' + c.id + '-' + (c.teste.t0 || '');
const mk = ok => ok == null ? '' : ok ? '<span class="mk ok"><i class="fas fa-check"></i> Certo</span>' : '<span class="mk no"><i class="fas fa-xmark"></i> Errado</span>';
const fimTeste = c => c.teste.a !== null && c.teste.b !== null && c.teste.c !== null;
// o tempo total acabou sem o envio das três partes: a tentativa está encerrada
const tentEncerrada = c => !!c.teste.t0 && !fimTeste(c) && Date.now() >= c.teste.t0 + G.minutos * 60e3;
function testeEncerrado(c) {
  const t = c.teste, it = (l, ok, extra) => `<li>${ok ? '<i class="fas fa-circle-check" style="color:var(--ok)"></i>' : '<i class="fas fa-circle-xmark" style="color:var(--red)"></i>'} <b>${l}</b>: ${ok ? 'enviada' + (extra || '') : 'não enviada, fica sem pontos'}</li>`;
  return `<section class="card encerrado"><h2><i class="fas fa-lock"></i> Tempo do teste esgotado</h2>
<p class="lead">O tempo total de ${G.minutos} minutos terminou em ${esc(fmtDT(new Date(t.t0 + G.minutos * 60e3).toISOString()))}. Esta tentativa está encerrada e não aceita mais respostas.</p>
<ul class="enc">${it('A. Registro de chamado', t.a !== null, ' (corrigida pela CIS/Sinesp)')}${it('B. Leitura de mapa', t.b !== null, ` (${String(t.b).replace('.', ',')} de 30)`)}${it('C. Planilha', t.c !== null, ` (${String(t.c).replace('.', ',')} de 30)`)}</ul>
<p class="warnbox"><i class="fas fa-scale-balanced"></i> Uma nova tentativa só poderá ser disponibilizada mediante <b>recurso formal à Senasp</b>, dirigido à CIS/Sinesp, com a justificativa do ocorrido.</p>
<p class="note">A inscrição e os documentos continuam registrados. O resultado da pré-qualificação sai depois da conferência da CIS/Sinesp.</p></section>`;
}
function teste(c) {
  const t = c.teste;
  if (!t.t0) return `<section class="card intro"><h2>Teste prático de habilidades</h2>
${c.tent ? `<p class="pill ok" style="white-space:normal">A CIS/Sinesp liberou uma nova tentativa do teste (${c.tent + 1}ª). Ela vale do zero: faça as três partes de novo.</p>` : ''}<p class="lead">Três partes em ${G.minutos} minutos no total, uma única tentativa por parte. Mínimo de 60 pontos no total, somado à conferência dos documentos.</p>
<ul><li><b>A. Registro de chamado</b> (40 pontos, cerca de 2 minutos): ouvir um chamado e registrá-lo numa tela parecida com a do Sinesp CAD. Você pode ouvir o áudio até duas vezes; use fone de ouvido.</li>
<li><b>B. Leitura de mapa</b> (30 pontos, cerca de 5 minutos): localizar chamados no mapa e escolher a região de atuação e a viatura mais próxima.</li>
<li><b>C. Planilha</b> (30 pontos, cerca de 8 minutos): baixar uma planilha em Excel e responder três perguntas usando filtros.</li></ul>
<p class="note">O relógio começa quando você clicar abaixo e não para se você fechar a página. Ao fim do tempo, as partes não enviadas ficam sem pontos. Faça num computador, com Excel ou outro programa de planilhas instalado.</p>
${c.inscrito ? '<div class="row"><button class="btn red" id="iniciar"><i class="fas fa-stopwatch"></i> Iniciar o teste agora</button></div>' : '<p class="pill no">Faça a inscrição primeiro.</p>'}</section>`;
  if (tentEncerrada(c)) return testeEncerrado(c);
  const audVez = t.a === null ? +(sessionStorage.getItem(audKey(c)) || 0) : 0, audioUsado = audVez > 0;
  return `<section class="card"><h2>Teste prático de habilidades</h2><p class="lead">Três partes em ${G.minutos} minutos no total, uma única tentativa por parte.</p>
${fimTeste(c) ? `<div class="row"><div class="timer">00:00</div><span class="pill ok">Teste enviado. Pontos automáticos: B ${t.b} de 30 · C ${t.c} de 30. A parte A é corrigida pela CIS/Sinesp.</span></div>` : `<div class="row"><div class="timer" id="clock">${G.minutos}:00</div><span class="note">Tempo total do teste, contado desde o início. Cada parte enviada não pode ser enviada de novo.</span></div>`}</section>
<section class="card"><h2>A. Registro de chamado <span class="note">40 pontos</span></h2>
<p class="lead">A tela imita a de chamado do Sinesp CAD. Ouça o chamado e, enquanto o áudio toca, descreva os fatos em "Diga o que está acontecendo!", classifique a natureza e marque as perguntas que se aplicam. Ao fim do áudio, você tem 60 segundos para concluir. Nesse tempo, se precisar, pode ouvir o áudio mais uma vez: ao fim da segunda vez, ganha outros 60 segundos. Quando o tempo zera, a tela trava e a parte A é enviada.</p>
<div class="big" id="bigBox" ${t.a !== null ? 'hidden' : ''}><div class="bwrap"><span class="bl" id="bigLbl">Tempo do áudio</span><span class="bt" id="bigT">0:00</span><span class="bs" id="bigS">de ${mmss(audSeg())}</span></div><div class="bbar"><i id="bigBar"></i></div></div>
<div class="cad"><div class="side"><div class="rail" aria-hidden="true"><span><i class="fas fa-cog"></i>Parametr.</span><span><i class="fas fa-th-large"></i>Dashboard</span><span><i class="fas fa-car-side"></i>Despacho</span><span><i class="fas fa-search"></i>Pesquisar</span></div><div class="main">
<div class="crumb"><span><i class="fas fa-home"></i> &gt; Chamado</span><b>Cad-Ocorrências</b></div>
<div class="top"><div class="tc"><i class="fas fa-phone-volume"></i><div><b>CISCAD-TESTE-1</b><small>Central de teste · simulação</small></div><div class="tt"><span id="aClock">0:00 / ${mmss(audSeg())}</span><small>Tempo do áudio</small></div></div>
<div class="tc"><i class="fas fa-circle-user"></i><div><b>Nome do Solicitante não informado</b><small><i>Meio de Aviso: Telefone</i></small></div></div>
<div class="tc"><i class="fas fa-circle-notch"></i><div><b id="natCard">${esc(t.aNat || 'Natureza Inicial Não Informada')}</b><small>Classificação: Ocorrência</small></div></div></div>
<div class="bh">Dados da Ocorrência</div>
<div class="bd"><textarea id="txtA" data-a ${audioUsado ? '' : 'disabled'} maxlength="10000" placeholder="Diga o que está acontecendo!" aria-label="Diga o que está acontecendo!">${esc(t.a || '')}</textarea>
<div class="cnt" id="aCnt">Caracteres Restantes: ${10000 - (t.a || '').length}</div>
<label><span class="flt">Natureza Inicial* ${mk(G.corr?.a?.natureza)}</span><select id="aNat" data-a ${audioUsado ? '' : 'disabled'}><option value="">Selecione a Natureza Inicial</option>${NATS.map(n => `<option ${t.aNat === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
<label><span class="flt">Fato está ocorrendo neste momento?*</span><select id="aFato" data-a ${audioUsado ? '' : 'disabled'}>${['Sim', 'Não'].map(o => `<option ${(t.aFato || 'Sim') === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
<div class="ck">${CHKS.map(([ic, l], i) => `<label><input type="checkbox" data-a data-chk="${i}" ${audioUsado ? '' : 'disabled'} ${(t.aChk || [])[i] ? 'checked' : ''}><i class="fas ${ic}"></i> ${l} ${mk(G.corr?.a?.checks?.[i])}</label>`).join('')}</div></div>
<div class="foot"><button class="bb w" type="button" disabled>Cancelar</button><button class="bb" type="button" disabled>Encaminhar</button></div>
</div></div></div>
<p class="note">Duração do áudio: ${mmss(audSeg())}. Naturezas fictícias, só para o teste.</p>
<div class="row">${t.a !== null ? '<span class="pill ok">Parte A enviada. A narrativa é corrigida pela CIS/Sinesp.</span>' : audioUsado ? `<button class="btn red" id="sendA">Enviar parte A</button>${audVez < 2 ? '<button class="btn ghost" id="againA"><i class="fas fa-rotate-right"></i> Ouvir mais uma vez (+1 min)</button>' : ''}<span class="note">O áudio já foi tocado ${audVez < 2 ? 'uma vez' : 'duas vezes'} nesta sessão. Conclua e envie.</span>` : '<button class="btn red" id="startA">Ouvir o chamado e começar</button>'}<span id="aStat" class="note" aria-live="polite"></span></div></section>
<section class="card"><h2>B. Leitura de mapa <span class="note">30 pontos</span></h2>
<p class="lead">Mapa no padrão do Sinesp CAD, com 12 marcadores numerados, as regiões de atuação desenhadas e as unidades de serviço livres. Para cada chamado, responda três perguntas:</p>
<ol class="bq"><li><b>Marcador:</b> qual marcador numerado corresponde ao endereço do chamado.</li>
<li><b>Região de atuação:</b> em qual região desenhada no mapa o marcador está.</li>
<li><b>Unidade mais próxima:</b> qual viatura está mais perto do marcador, medindo no mapa. <b>Atenção:</b> esta pergunta não depende da região. A viatura mais próxima pode estar parada em outra região; não marque a unidade só porque ela fica na mesma região do chamado.</li></ol>
<div class="cad"><div class="bh">Mapa</div><div class="mapcad" id="map"></div>
<div style="padding:8px 10px;font-size:13px"><b>Unidades de Serviço</b> <svg width="30" height="21" viewBox="-17 -12 34 24" style="vertical-align:middle" aria-hidden="true">${car(0, 0)}</svg> viaturas livres, que podem ser empenhadas em qualquer região · <b>Ocorrências</b> marcador numerado</div></div>
<form id="fB">${CHAM.map((h, i) => `<div class="cham"><div><b>Chamado ${i + 1}</b><br>${esc(h)}</div>
${[['p', 'Marcador', PTS.map((_, k) => k + 1)], ['a', 'Região de atuação', AREAS.map(a => a.n.replace('Região ', ''))], ['u', 'Unidade mais próxima (de qualquer região)', UNITS.map(u => u.n)]].map(([f, lab, opts]) => { const v = t.bResp?.[i]?.[f]; return `<label>${lab} ${mk(G.corr?.b?.[i]?.[f])}<select name="${f}${i}" required ${t.b !== null ? 'disabled' : ''}><option value="">–</option>${opts.map((o, k) => `<option value="${k}" ${v != null && String(v) === String(k) ? 'selected' : ''}>${o}</option>`).join('')}</select></label>` }).join('')}</div>`).join('')}
<div class="row">${t.b === null ? '<button class="btn">Enviar parte B</button>' : `<span class="pill ok">Parte B enviada: ${t.b} de 30</span>`}</div></form></section>
<section class="card"><h2>C. Planilha <span class="note">30 pontos</span></h2>
<p class="lead">Baixe a planilha em Excel, com as colunas da extração do Discover dos Painéis Estatísticos do Sinesp CAD (data e hora em UTC, "-" para campo vazio) e filtros já ligados no cabeçalho. Abra no Excel ou em outro programa de planilhas e responda. São 120 ocorrências fictícias.</p>
<div class="row"><button class="btn" id="dl" type="button"><i class="fas fa-file-excel"></i> Baixar planilha Excel (.xlsx)</button><button class="btn ghost" id="cp" type="button">Copiar dados</button><span id="cpStat" class="note" aria-live="polite"></span></div>
<form id="fC" class="grid" style="margin-top:16px">
<label class="full">1. Quantas ocorrências de natureza inicial "Incêndio Em Veículo" foram registradas em março de 2027 (data UTC)? ${mk(G.corr?.c?.q0)}<input type="number" name="q0" required value="${esc(t.cResp?.q0 ?? '')}" ${t.c !== null ? 'disabled' : ''}></label>
<label class="full">2. Considerando todo o período, qual bairro teve mais ocorrências de natureza inicial "Incêndio Em Veículo"? ${mk(G.corr?.c?.q1)}<select name="q1" required ${t.c !== null ? 'disabled' : ''}><option value="">Escolha</option>${BAIRROS.map(b => `<option ${t.cResp?.q1 === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
<label class="full">3. Quantas ocorrências estão sem motivo de finalização (campo com "-")? ${mk(G.corr?.c?.q2)}<input type="number" name="q2" required value="${esc(t.cResp?.q2 ?? '')}" ${t.c !== null ? 'disabled' : ''}></label>
<div class="full row">${t.c === null ? '<button class="btn">Enviar parte C</button>' : `<span class="pill ok">Parte C enviada: ${t.c} de 30</span>`}</div></form></section>`
}
function slotDays(list) { const m = {}; list.forEach(h => { const d = dayKey(h.inicio); (m[d] = m[d] || []).push(h) }); return Object.entries(m) }
function entrev(c) {
  if (c.pre !== 'apto') return `<section class="card"><h2>Entrevista</h2><p class="lead">O agendamento abre quando a CIS/Sinesp registrar você como apto na pré-qualificação.</p>${pill(c.pre)}</section>`;
  const days = slotDays(G.slotsCand);
  return `<section class="card"><h2>Entrevista</h2><p class="lead">Entrevista individual de 20 minutos, por videoconferência, com câmera ligada. Escolha um horário (horário de Brasília).</p>
${days.length ? days.map(([d, arr]) => `<div class="sday"><b>${esc(fmt(d))}</b><div class="chips" role="radiogroup">${arr.map(h => `<label class="chip"><input type="radio" name="slot" value="${h.id}" ${h.meu ? 'checked' : ''}><span><i class="fas fa-clock"></i>${hourOf(h.inicio)}</span></label>`).join('')}</div></div>`).join('') : '<p class="pill no">Não há horários livres no momento. A CIS/Sinesp vai disponibilizar novos horários.</p>'}
${c.slot ? `<p class="pill ok">Agendada para ${esc(fmtDT(c.slot))}</p><p class="note">A CIS/Sinesp envia o link da videoconferência para o seu e-mail antes da entrevista.</p>` : ''}</section>`
}
function resul(c) {
  const pub = G.resultado != null;
  return `<section class="card"><h2>Resultado</h2>
<div class="req"><div><b>Pré-qualificação</b><small>${esc(c.motivo || 'Documentos e teste prático')}</small></div><div></div><div>${pill(c.pre)}</div></div>
<div class="req"><div><b>Resultado final</b><small>${pub ? 'Publicado pela CIS/Sinesp. Recurso por e-mail à CIS/Sinesp ou pelo SEI, no prazo do edital.' : 'Ainda não publicado'}</small></div><div></div><div>${pub ? pill(G.resultado) : pill('')}</div></div>
${(G.meusRecSel || []).length ? `<h3>Recursos</h3>${G.meusRecSel.map(r => `<div class="req"><div><b>${r.etapa === 'pre' ? 'Pré-qualificação' : 'Resultado final'}: recurso ${r.decisao}</b><small>${r.decisao === 'deferido' ? `Resultado revisto após recurso: ${esc(({ apto: 'Apto', inapto: 'Inapto', pendencia: 'Pendência' })[r.resultado_anterior] || '–')} → ${esc(r.resultado_novo === 'apto' ? 'Apto' : 'Inapto')}. ` : 'Resultado mantido. '}${esc(r.justificativa)} (${esc(r.referencia)}, ${esc(fmtDT(r.em))})</small></div><div></div><div>${pill(r.decisao === 'deferido' ? 'apto' : 'inapto', r.decisao === 'deferido' ? 'Deferido' : 'Indeferido')}</div></div>`).join('')}` : ''}</section>`
}

const audSeg = () => G.audio ? (+G.audio.segundos || AUDIO_SEGUNDOS) : AUDIO_SEGUNDOS;
async function audioSrc() { if (!G.audio) return AUDIO_URL; const d = must(await sb.storage.from('audios').createSignedUrl(G.audio.caminho, 900)); return d.signedUrl }
/* relógio do teste */
function clock() {
  const c = G.me; const el = $('#clock'); if (!el || !c.teste.t0) return;
  const left = Math.max(0, G.minutos * 60 - Math.floor((Date.now() - c.teste.t0) / 1000));
  el.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
  el.classList.toggle('hot', left < 180);
  if (left === 0 && !el.dataset.over) {
    el.dataset.over = 1;
    // trava tudo na hora (inclusive a parte A e o áudio) e mostra o aviso de tentativa encerrada
    $$('#app input, #app select, #app textarea, #app button:not([data-step])').forEach(x => x.disabled = true);
    stopAll(); toast('Tempo do teste esgotado. A tentativa foi encerrada.', true);
    setTimeout(() => { if (G.step === 2) { cand(); window.scrollTo(0, 0) } }, 1500);
  }
}
const car = (x, y) => `<g transform="translate(${x - 17} ${y - 12})"><rect width="34" height="24" rx="6" fill="#41753e" stroke="#fff" stroke-width="1.5"/><rect x="13" y="3" width="4" height="3" rx="1" fill="#e63946"/><rect x="17" y="3" width="4" height="3" rx="1" fill="#4ea8de"/><path d="M5 17 v-4 l3 -5 h14 l5 5 h2 v4z" fill="#fff"/><path d="M10 9.5 h5 v3.5 h-7z M17 9.5 h4 l3.5 3.5 h-7.5z" fill="#41753e"/><circle cx="10" cy="17.5" r="2.6" fill="#fff" stroke="#41753e" stroke-width="1.2"/><circle cx="24" cy="17.5" r="2.6" fill="#fff" stroke="#41753e" stroke-width="1.2"/></g>`;
function drawMap() {
  const box = $('#map'); if (!box) return;
  const streets = [['Rua Sete', 0, 100, 600, 100], ['Av. Beira-Rio', 0, 230, 600, 230], ['Rua Projetada', 0, 320, 600, 320], ['Rua dos Ipês', 200, 0, 200, 400, 300], ['Rua das Acácias', 380, 0, 380, 400, 190]];
  const pin = (x, y, n) => `<g><path d="M${x} ${y} c-4 -8 -13 -13 -13 -23 a13 13 0 1 1 26 0 c0 10 -9 15 -13 23z" fill="#148cac" stroke="#0c5f75" stroke-width="1"/><circle cx="${x}" cy="${y - 23}" r="9" fill="#9d0208"/><text x="${x}" y="${y - 19}" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">${n}</text></g>`;
  const poi = (x, y, ic, l, below) => `<g><circle cx="${x}" cy="${y}" r="9" fill="#4285f4"/><text x="${x}" y="${y + 4}" font-family="'Font Awesome 6 Free'" font-weight="900" font-size="10" fill="#fff" text-anchor="middle">${ic}</text><text x="${below ? x : x + 13}" y="${below ? y + 22 : y + 4}" ${below ? 'text-anchor="middle"' : ''} font-size="11" fill="#1a73e8" style="paint-order:stroke;stroke:#f5f1e6;stroke-width:3px">${l}</text></g>`;
  box.innerHTML = `<svg viewBox="0 0 600 400" role="img" aria-label="Mapa fictício no padrão do Sinesp CAD, com 12 marcadores numerados, três regiões de atuação e três unidades de serviço">
<rect width="600" height="400" fill="#f5f1e6"/><path d="M0 365 Q150 350 300 372 T600 360 V400 H0Z" fill="#aadaff"/><rect x="420" y="160" width="120" height="50" rx="6" fill="#c8e6c9"/>
${streets.map(s => `<line x1="${s[1]}" y1="${s[2]}" x2="${s[3]}" y2="${s[4]}" stroke="#dadce0" stroke-width="12" stroke-linecap="round"/><line x1="${s[1]}" y1="${s[2]}" x2="${s[3]}" y2="${s[4]}" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`).join('')}
${streets.map(s => s[1] === s[3] ? `<text x="${s[1] + 4}" y="${s[5]}" font-size="11" fill="#5f6368" transform="rotate(-90 ${s[1] + 4} ${s[5]})">${s[0]}</text>` : `<text x="12" y="${s[2] + 4}" font-size="11" fill="#5f6368">${s[0]}</text>`).join('')}
${AREAS.map(a => `<polygon points="${a.p.map(q => q.join(',')).join(' ')}" fill="${a.c}" fill-opacity=".08" stroke="${a.c}" stroke-width="2.5" stroke-dasharray="8 5"/>`).join('')}
<rect x="285" y="148" width="60" height="42" rx="4" fill="#c8e6c9"/>${poi(300, 203, '\uf1bb', 'Praça da Matriz')}${poi(312, 140, '\uf51d', 'Igreja')}${poi(352, 48, '\uf207', 'Terminal Rodoviário')}${poi(236, 36, '\uf52f', 'Posto')}${poi(214, 352, '\uf07a', 'Mercadinho')}${poi(545, 345, '\uf549', 'Escola Municipal', 1)}
${AREAS.map((a, i) => `<text x="590" y="${[18, 168, 296][i]}" font-size="12" font-weight="700" fill="${a.c}" text-anchor="end" style="paint-order:stroke;stroke:#f5f1e6;stroke-width:3px">${a.n}</text>`).join('')}
${UNITS.map(u => `<g>${car(u.x, u.y)}<text x="${u.x}" y="${u.y + 28}" font-size="12" font-weight="700" fill="#000" text-anchor="middle" style="paint-order:stroke;stroke:#f5f1e6;stroke-width:3px">${u.n}</text></g>`).join('')}
${PTS.map((p, i) => pin(p[0], p[1] + 12, i + 1)).join('')}
${[100, 200, 300, 400, 500].map(x => `<text x="${x}" y="396" font-size="10" fill="#5f6368" text-anchor="middle">${lon(x)}</text>`).join('')}
${[100, 200, 300].map(y => `<text x="596" y="${y + 4}" font-size="10" fill="#5f6368" text-anchor="end">${lat(y)}</text>`).join('')}
</svg>`;
}
function readA() { return { texto: $('#txtA').value.trim(), nat: $('#aNat').value, fato: $('#aFato').value, chk: $$('[data-chk]').map(x => x.checked ? 1 : 0) } }
async function sendA() {
  const c = G.me, a = readA(), vez = Math.min(2, Math.max(1, +(sessionStorage.getItem(audKey(c)) || 1)));
  if (cdA) { clearInterval(cdA); cdA = null } try { curAudio && curAudio.pause() } catch (e) { }
  $$('[data-a]').forEach(e => e.disabled = true); $$('#againA,#sendA').forEach(b => b.disabled = true);
  try { await run(async () => must(await sb.rpc('enviar_parte_a', { p_turma: G.turma.id, p_texto: a.texto, p_natureza: a.nat, p_fato: a.fato, p_checks: a.chk, p_audicoes: vez })), 'Parte A enviada.') } catch (e) { }
  sessionStorage.removeItem(audKey(c));
  await reload();
}
function enableA() {
  const ta = $('#txtA');
  $$('[data-a]').forEach(e => e.disabled = false); ta.focus();
  ta.oninput = () => { $('#aCnt').textContent = 'Caracteres Restantes: ' + (10000 - ta.value.length) };
  $('#aNat').onchange = () => { $('#natCard').textContent = $('#aNat').value || 'Natureza Inicial Não Informada' };
}
let cdA = null;   // contagem dos 60 s depois do áudio
async function playA(vez = 1) {
  const c = G.me; const st = $('#aStat'), btn = vez === 2 ? $('#againA') : $('#startA'), ck = $('#aClock'); if (btn) btn.disabled = true;
  let src; try { src = await audioSrc() } catch (e) { if (btn) btn.disabled = false; st.textContent = 'Não foi possível carregar o áudio: ' + errMsg(e); return }
  if (cdA) { clearInterval(cdA); cdA = null } ck.style.color = '';
  const au = new Audio(src); curAudio = au;
  let total = audSeg(), t0 = Date.now(), done = false;
  const big = (lbl, t, sub, pct, hot) => { $('#bigLbl').textContent = lbl; $('#bigT').textContent = t; $('#bigS').textContent = sub; $('#bigBar').style.width = pct + '%'; $('#bigBox').classList.toggle('hot', !!hot) };
  au.onloadedmetadata = () => { total = Math.round(au.duration) || total };
  try { await au.play() } catch (e) { if (btn) btn.disabled = false; st.textContent = 'Não foi possível tocar o áudio. Verifique o som do computador e clique de novo.'; return }
  sessionStorage.setItem(audKey(c), String(vez));
  t0 = Date.now(); enableA(); st.textContent = vez === 2 ? 'Áudio tocando pela segunda e última vez.' : 'Áudio tocando.'; $$('#startA,#againA').forEach(b => b.remove());
  const iv = sI(() => { if (done) return; const e = (Date.now() - t0) / 1000; ck.textContent = `${mmss(Math.min(e, total))} / ${mmss(total)}`; big('Tempo do áudio', mmss(Math.min(e, total)), 'de ' + mmss(total), Math.min(100, e / total * 100)) }, 250);
  const finish = () => {
    if (done) return; done = true; clearInterval(iv); ck.textContent = `${mmss(total)} / ${mmss(total)}`; let n = 60;
    const show = () => { st.textContent = `Áudio encerrado. ${n} segundos para concluir.`; ck.textContent = `${mmss(n)} para concluir`; ck.style.color = '#dc2f02'; big('Tempo para concluir', mmss(n), 'a tela trava em zero', n / 60 * 100, true) };
    show(); cdA = sI(() => { n--; show(); if (n <= 0) { clearInterval(cdA); cdA = null; sendA() } }, 1000);
    if (vez === 1) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.id = 'againA'; b.innerHTML = '<i class="fas fa-rotate-right"></i> Ouvir mais uma vez (+1 min)'; b.onclick = () => playA(2); st.before(b) }
  };
  au.onended = finish;
}
function bindCand() {
  $$('[data-step]').forEach(b => b.onclick = () => { G.step = +b.dataset.step; stopAll(); render() });
  const fI = $('#fInsc');
  if (fI) {
    const prog = () => { const ch = document.querySelector('[name=chefia]:checked')?.value === 'Sim'; const t = INSC_REQ.length + INSC_RAD.length + INSC_MUL.length + 1 + (ch ? 1 : 0); let d = INSC_REQ.filter(k => $('#' + k).value.trim()).length + INSC_RAD.filter(k => document.querySelector(`[name=${k}]:checked`)).length + INSC_MUL.filter(k => document.querySelector(`[name=${k}]:checked`)).length + (document.querySelector('[name=papel]:checked') ? 1 : 0) + (ch && $('#chefCi').checked ? 1 : 0); $('#pFill').style.width = (d / t * 100) + '%'; $('#pTxt').textContent = `${d} de ${t} itens obrigatórios` };
    prog(); fI.oninput = prog; fI.onchange = prog;
    const cpf = $('#cpf'); cpf.oninput = () => { const v = cpf.value.replace(/\D/g, '').slice(0, 11); cpf.value = v.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2') };
    const tel = $('#tel'); tel.oninput = () => { const v = tel.value.replace(/\D/g, '').slice(0, 11); const d = v.slice(0, 2), r = v.slice(2), k = v.length > 10 ? 5 : 4; tel.value = !v ? '' : v.length <= 2 ? '(' + d : '(' + d + ') ' + (r.length > k ? r.slice(0, k) + '-' + r.slice(k) : r) };
    fI.onsubmit = async e => {
      e.preventDefault();
      const miss = INSC_REQ.filter(k => !$('#' + k).value.trim()).concat(INSC_RAD.filter(k => !document.querySelector(`[name=${k}]:checked`)));
      const pp = $$('[name=papel]:checked').map(x => x.value); if (!pp.length) miss.push('papel');
      INSC_MUL.forEach(k => { if (!document.querySelector(`[name=${k}]:checked`)) miss.push(k) });
      const chS = document.querySelector('[name=chefia]:checked')?.value === 'Sim'; if (chS && !$('#chefCi').checked) miss.push('chefCi');
      if (!validCPF($('#cpf').value)) { $('#msg').textContent = 'CPF inválido. Confira os números.'; $('#cpf').focus(); return }
      if (miss.length) { $('#msg').textContent = `Faltam ${miss.length} itens obrigatórios. Confira a barra de progresso no topo.`; const f = document.getElementById(miss[0]) || document.querySelector(`[name=${miss[0]}]`); f && f.focus(); return }
      const v = k => $('#' + k).value.trim(), r = k => document.querySelector(`[name=${k}]:checked`).value;
      const p = { turma_id: G.turma.id, nome: nomeProprio(v('nome')), cpf: v('cpf'), nascimento: v('nasc'), email: v('email'), telefone: v('tel'), cargo: v('cargo'), matricula: v('matricula'), instituicao: v('inst'), unidade: v('unidade'), municipio: v('mun'), chefe: v('chefe'), chefe_email: v('chefeEmail'),
        papeis: pp, chefia: r('chefia'), chefia_ciente: chS && $('#chefCi').checked, disponibilidade: r('disp'), situacao_central: r('sit'), registro_atual: r('sisAtual'), experiencia_despacho: r('tempo'),
        habilidades: Object.fromEntries(DIG.map(d => [d.k, r('dg_' + d.k)])), uso_ferramentas: v('digUso'), ja_fez: $$('[name=sisAdm]:checked').map(x => x.value), plano: v('plano') };
      fI.classList.add('busy');
      try { await run(async () => must(await sb.rpc('salvar_inscricao', { p })), 'Inscrição registrada.'); G.step = 1; await reload() } catch (err) { } finally { fI.classList.remove('busy') }
    };
  }
  DIG.forEach(d => $$(`[name=dg_${d.k}]`).forEach(x => x.addEventListener('change', () => { $('#h_' + d.k).textContent = digHint(d, x.value) })));
  INSC_MUL.forEach(k => $$(`[name=${k}]`).forEach(x => x.addEventListener('change', () => { const all = $$(`[name=${k}]`); if (x.value === NENH && x.checked) all.forEach(y => { if (y !== x) y.checked = false }); else if (x.checked) all.forEach(y => { if (y.value === NENH) y.checked = false }) })));
  $$('[name=chefia]').forEach(x => x.addEventListener('change', () => { $('#chefWarn').hidden = x.value !== 'Sim' }));
  $$('[name=papel]').forEach(x => x.onchange = () => { const all = $$('[name=papel]'); if (x.value === NENHUM && x.checked) all.forEach(y => { if (y !== x) y.checked = false }); else if (x.checked) all.forEach(y => { if (y.value === NENHUM) y.checked = false }); $('#papelWarn').hidden = !all.some(y => y.value === NENHUM && y.checked) });
  // documentos e declarações
  const decl = async (p, msg) => { try { await run(async () => must(await sb.rpc('salvar_declaracoes', { p_turma: G.turma.id, p })), msg); await reload() } catch (e) { } };
  $$('[name=forma]').forEach(r => r.onchange = () => decl({ forma_ensino: r.value }, 'Forma de comprovação salva.'));
  const ej = $('#ensJust'); if (ej) ej.onchange = () => decl({ ensino_justificativa: ej.value.trim() }, 'Explicação salva.');
  $$('[data-doc]').forEach(inp => inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 10 * 1024 * 1024) { toast('Arquivo maior que 10 MB.', true); inp.value = ''; return }
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) { toast('Envie PDF, JPG ou PNG.', true); inp.value = ''; return }
    const req = inp.dataset.doc, ext = f.name.split('.').pop().toLowerCase();
    const path = `${G.user.id}/${req}-${Date.now()}.${ext}`;
    inp.disabled = true; toast('Enviando o arquivo…');
    try {
      await run(async () => { must(await sb.storage.from('documentos').upload(path, f, { contentType: f.type || undefined, upsert: false })); must(await sb.rpc('registrar_documento', { p_turma: G.turma.id, p_req: req, p_caminho: path, p_nome: f.name })) }, 'Arquivo enviado.');
      await reload();
    } catch (e) { inp.disabled = false }
  });
  const so = $('#so'), ver = $('#ver');
  if (so) so.onchange = () => decl({ decl_so: so.value }, 'Declaração salva.');
  if (ver) ver.onchange = () => decl({ decl_versao: ver.value.trim() }, 'Declaração salva.');
  const po = $('#preOk'); if (po) po.onchange = () => decl({ decl_pre_cadastro: po.checked }, 'Declaração salva.');
  const eq = $('#equip'); if (eq) eq.onchange = () => decl({ decl_equip: eq.checked }, 'Declaração salva.');
  // teste
  const ini = $('#iniciar'); if (ini) ini.onclick = async () => { ini.disabled = true; try { await run(async () => must(await sb.rpc('iniciar_teste', { p_turma: G.turma.id }))); await reload() } catch (e) { ini.disabled = false } };
  const sa = $('#startA'); if (sa) sa.onclick = () => playA(1);
  const ag = $('#againA'); if (ag) ag.onclick = () => playA(2);
  const sd = $('#sendA'); if (sd) { enableA(); sd.onclick = () => { sd.disabled = true; sendA() } }
  drawMap();
  const fB = $('#fB'); if (fB) fB.onsubmit = async e => {
    e.preventDefault(); const f = new FormData(fB); const p = CHAM.map((_, i) => ({ p: f.get('p' + i), a: f.get('a' + i), u: f.get('u' + i) }));
    fB.classList.add('busy'); try { const v = await run(async () => must(await sb.rpc('enviar_parte_b', { p_turma: G.turma.id, p }))); toast(`Parte B enviada: ${v} de 30.`); await reload() } catch (err) { } finally { fB.classList.remove('busy') }
  };
  const fC = $('#fC'); if (fC) fC.onsubmit = async e => {
    e.preventDefault(); const f = new FormData(fC); const p = { q0: f.get('q0'), q1: f.get('q1'), q2: f.get('q2') };
    fC.classList.add('busy'); try { const v = await run(async () => must(await sb.rpc('enviar_parte_c', { p_turma: G.turma.id, p }))); toast(`Parte C enviada: ${v} de 30.`); await reload() } catch (err) { } finally { fC.classList.remove('busy') }
  };
  const cp = $('#cp'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(CSV); $('#cpStat').textContent = 'Planilha copiada. Cole no seu programa de planilhas.' } catch (e) { $('#cpStat').textContent = 'Não foi possível copiar neste navegador.' } };
  const dl = $('#dl'); if (dl) dl.onclick = () => {
    const X = window.XLSX;
    if (!X) { download('Pesquisa_do_Discover_ficticia.csv', '﻿' + CSV, 'text/csv'); return }
    const rows = PLAN.map(o => ({ dataHoraRegistroChamadoUTC: new Date(o.ts), bairro: o.bairro, naturezaInicialDescricao: o.nat, nrProtocolo: o.prot, motivoFinalizacaoDescricao: o.mot }));
    const ws = X.utils.json_to_sheet(rows, { cellDates: true, dateNF: 'dd/mm/yyyy hh:mm:ss' }); ws['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 24 }, { wch: 32 }, { wch: 34 }]; ws['!autofilter'] = { ref: ws['!ref'] };
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Ocorrências');
    download('Pesquisa_do_Discover_ficticia.xlsx', X.write(wb, { type: 'array', bookType: 'xlsx', cellDates: true }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };
  $$('[name=slot]').forEach(r => r.onchange = async () => { try { await run(async () => must(await sb.rpc('agendar_entrevista', { p_horario: r.value })), 'Entrevista agendada.') } catch (e) { } await reload() });
  if (G.me.teste.t0 && G.step === 2 && !fimTeste(G.me) && !tentEncerrada(G.me)) { sI(clock, 1000); clock() }
}
function validCPF(v) {
  const s = String(v).replace(/\D/g, ''); if (s.length !== 11 || /^(\d)\1+$/.test(s)) return false;
  const dv = n => { let t = 0; for (let i = 0; i < n; i++) t += +s[i] * (n + 1 - i); const r = t * 10 % 11; return r === 10 ? 0 : r };
  return dv(9) === +s[9] && dv(10) === +s[10];
}

/* ======================= visão da equipe (CIS e avaliador) ======================= */
// nome de pessoa: texto todo minúsculo ou todo MAIÚSCULO vira "Primeira Maiúscula" (de/da/do/das/dos/e minúsculas,
// romanos II e III maiúsculos); em texto misturado, só as palavras todas minúsculas ganham a inicial maiúscula, e
// siglas em maiúsculas (BM, PM) e palavras como McDonald ficam. Igual a nome_proprio() no banco.
const PARTIC = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'd', 'di', 'du']);
function nomeProprio(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); if (!s) return s;
  const uniforme = s === s.toLowerCase() || s === s.toUpperCase();   // tudo minúsculo ou tudo maiúsculo: acerta tudo
  return s.split(' ').map((w, i) => {
    if (w !== w.toLowerCase() && w !== w.toUpperCase()) return w;
    if (!uniforme && w === w.toUpperCase()) return w;   // texto misturado: sigla ou posto em maiúsculas (BM, PM) fica
    const l = w.toLowerCase();
    if (i > 0 && PARTIC.has(l)) return l;
    if (i > 0 && /^(i{1,3}|iv|vi{0,3}|ix|x)$/.test(l)) return l.toUpperCase();
    return l.replace(/(^|[-'’])([^-'’])/gu, (m, a, b) => a + b.toUpperCase()).replace(/^([^\p{L}]*)(\p{L})/u, (m, a, b) => a + b.toUpperCase());
  }).join(' ');
}
// ajusta ao sair do campo (o banco ajusta de novo ao gravar)
document.addEventListener('focusout', e => { const el = e.target; if (el && el.matches && el.matches('input[data-nome]')) { const v = nomeProprio(el.value); if (v !== el.value) el.value = v } });
const isCis = () => tem('cis');
const isMaster = () => tem('master');
// apaga do bucket os arquivos de quem foi excluído (o banco devolve os caminhos); falha aqui não desfaz a exclusão
async function apagaArqs(paths) { if (paths && paths.length) { try { await sb.storage.from('documentos').remove(paths) } catch (e) { } } }
// excluir candidato ou aluno: só o administrador master
async function excluirCand(id) {
  const c = G.cands.find(x => x.id === id); if (!c) return;
  const mat = (G.mats || []).some(m => m.candidato_id === id);
  const motivo = prompt(`EXCLUIR ${c.nome} da ${G.turma.nome}?\n\n${mat ? 'Esta pessoa já está MATRICULADA. ' : ''}Some da lista de inscritos${mat ? ', da matrícula, da frequência, das notas, da conduta e dos recursos' : ''}. Os documentos enviados são apagados. A conta de acesso continua existindo. Não dá para desfazer.\n\nMotivo (fica na auditoria):`, '');
  if (motivo === null) return;
  if (!motivo.trim()) { toast('Informe o motivo para excluir.', 'err'); return }
  try { const arq = await run(async () => must(await sb.rpc('excluir_candidato', { p_cand: id, p_motivo: motivo.trim() })), `${c.nome} foi excluído(a).`); await apagaArqs(arq) } catch (e) { return }
  if (G.sel === id) G.sel = null; G.slotSel = null; await reload();
}
const ABAS_CIS = [['turma', 'Criar e editar turma', 'fa-calendar-plus'], ['teste', 'Teste da turma', 'fa-headphones'], ['pre', 'Avaliar pré-qualificação', 'fa-clipboard-check'], ['agenda', 'Marcar agenda', 'fa-calendar-days'], ['entrev', 'Entrevistas e resultado', 'fa-user-check'],
  ['qts', 'QTS', 'fa-table-cells'], ['instr', 'Instrutores', 'fa-chalkboard-user'], ['selec', 'Selecionados', 'fa-list-check'], ['freq', 'Frequência', 'fa-user-clock'], ['notas', 'Notas', 'fa-star-half-stroke'], ['conduta', 'Conduta', 'fa-scale-balanced'], ['recursos', 'Recursos', 'fa-gavel'], ['encerr', 'Encerramento', 'fa-flag-checkered'], ['relat', 'Meu relatório', 'fa-file-signature'], ['usuarios', 'Usuários e equipe', 'fa-users-gear']];
const ABAS_AVAL = [['entrev', 'Entrevistas', 'fa-user-check']];
const ABAS_EQ = [['freq', 'Frequência', 'fa-user-clock'], ['notas', 'Notas', 'fa-star-half-stroke'], ['conduta', 'Conduta', 'fa-scale-balanced'], ['recursos', 'Recursos', 'fa-gavel'], ['encerr', 'Encerramento', 'fa-flag-checkered'], ['relat', 'Meu relatório', 'fa-file-signature'], ['qts', 'QTS', 'fa-table-cells']];   // coordenador e docente (conduta, recursos e encerramento: só coordenador; meu relatório: docente)
// áreas da CIS: as duas primeiras dependem da turma em trabalho; a última vale para todas
const AREAS_CIS = [{ k: 'selecao', t: 'Seleção', ic: 'fa-filter', abas: ['turma', 'teste', 'pre', 'agenda', 'entrev'] },
  { k: 'curso', t: 'Curso', ic: 'fa-graduation-cap', abas: ['qts', 'instr', 'selec', 'freq', 'notas', 'conduta', 'recursos', 'encerr', 'relat'] },
  { k: 'geral', t: 'Configurações gerais', ic: 'fa-gears', abas: ['usuarios'], geral: true }];
const ABAS_GERAIS = AREAS_CIS.filter(a => a.geral).flatMap(a => a.abas);   // valem para todas as turmas
const areaDe = k => AREAS_CIS.find(a => a.abas.includes(k)) || AREAS_CIS[0];
function abaInfo(k) {
  const L = G.cands;
  return { turma: `${G.inst.length} instituições`, pre: `${L.filter(c => !c.pre).length} a avaliar · ${L.length} inscritos`, agenda: `${G.horarios.filter(h => !h.candidato_id).length} livres · ${G.horarios.length} horários`,
    entrev: `${L.filter(c => c.pre === 'apto' && !fichaRes(c)).length} a avaliar${G.turma.resultado_publicado ? ' · publicado' : ''}`, teste: `${G.turma.audio ? 'áudio próprio' : 'áudio padrão'} · ${Object.keys(G.gabTurma || {}).length ? 'gabarito próprio' : 'gabarito padrão'}`, equipe: `${G.equipe.length} pessoas`, selec: `${G.cands.filter(c => finalRes(c) === 'apto').length} aptos · ${G.mats.length} matriculados`,
    freq: `${G.mats.length} alunos · ${turnosComAula(G.qts, diasUteis(G.turma.inicio, G.turma.fim)).filter(t => G.freqs.some(f => f.data === t.iso && f.turno === t.turno && f.status)).length} turnos lançados`,
    notas: `${G.notas.filter(n => n.componente !== 'rec').length} de ${G.mats.length * COMP_CURSO.length} notas`,
    conduta: `${G.condutas.filter(k => !k.anulada).length} registro(s)${G.mats.some(m => m.situacao === 'ativa' && resumoConduta(condDe(m.id)).desligar) ? ' · desligamento a decidir' : ''}`,
    recursos: `${G.recursos.filter(r => r.status === 'pendente').length} pendente(s) · ${G.recursos.length} no total`,
    encerr: `reação ${G.reacoes.length}/${G.mats.length} · ${G.relatorios.filter(r => r.dados?.assinado).length} PDF(s) assinado(s)`,
    relat: `${new Set(meusSlots().map(x => x.c)).size} disciplina(s) · ${meusSlots().filter(x => G.relatorios.some(r => r.tipo === 'docente' && r.disc === x.c && r.autor === G.user.id && r.dados?.assinado)).length} PDF assinado`,
    qts: G.curso?.qts ? 'QTS próprio' : 'QTS sugerido do PPC', instr: `${DISC.filter(d => ['d1', 'd2'].slice(0, d.doc).every(f => (slot(G.docentes.disc?.[d.c]?.[f]).nome || '').trim())).length} de ${DISC.length} completos`, usuarios: `${G.usuarios.length} contas · ${G.equipe.length} na equipe` }[k] || '';
}
function equipeView() {
  stopAll();
  const abas = isCis() ? ABAS_CIS.filter(a => a[0] !== 'relat' || meusSlots().length) : [...(tem('avaliador') ? ABAS_AVAL : []), ...(tem('coordenador') || tem('docente') ? ABAS_EQ.filter(a => a[0] === 'relat' ? meusSlots().length : tem('coordenador') || !['conduta', 'recursos', 'encerr'].includes(a[0])) : [])];
  if (!abas.some(a => a[0] === G.aba)) G.aba = abas[0][0];
  const t = G.turma;
  const area = isCis() ? areaDe(G.aba) : null, geral = !!area?.geral;
  G.ultAba = G.ultAba || {}; if (area) G.ultAba[area.k] = G.aba;
  const abasArea = area ? abas.filter(a => area.abas.includes(a[0])) : abas;
  let html = area ? `<nav class="areas" aria-label="Área da CIS/Sinesp" style="grid-template-columns:repeat(${AREAS_CIS.length},minmax(0,1fr))">${AREAS_CIS.map(ar => `<button type="button" data-area="${G.ultAba[ar.k] || ar.abas[0]}" aria-current="${ar.k === area.k}"><i class="fas ${ar.ic}"></i> ${ar.t}<small>${ar.geral ? 'valem para todas as turmas' : esc(t ? t.nome : '')}</small></button>`).join('')}</nav>` : '';
  const nav = abasArea.length > 1 || geral ? `<nav class="steps abas${geral ? ' geral' : ''}" aria-label="Etapas">${abasArea.map(([k, l, ic], i) => `<button data-aba="${k}" class="todo" aria-current="${G.aba === k}"><b title="${esc(l)}"><i class="fas ${ic}"></i> ${geral ? '' : i + 1 + '. '}${l}</b><span title="${esc(abaInfo(k))}">${esc(abaInfo(k))}</span></button>`).join('')}</nav>` : '';
  if (!geral) html += `<section class="card turmasel"><div class="row" style="margin:0;align-items:end"><label style="flex:1 1 320px">Turma em trabalho<select id="selTurma">${G.turmas.map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(x.nome)}${x.local ? ' · ' + esc(x.local) : ''} · ${fmt(x.inicio)}${x.ativa ? '' : ' (fechada)'}</option>`).join('')}</select></label>${isCis() ? '<button type="button" class="btn ghost" id="novaT"><i class="fas fa-plus"></i> Nova turma</button>' : ''}<button class="btn ghost" id="atu" type="button"><i class="fas fa-rotate"></i> Atualizar</button></div>
${nav}</section>`;
  else html += `<section class="card turmasel"><p class="lead" style="margin:0 0 12px">Configurações que valem para <b>todas as turmas</b>, sem relação com a turma em trabalho.</p>
${nav}<div class="row" style="margin:0"><button class="btn ghost" id="atu" type="button"><i class="fas fa-rotate"></i> Atualizar</button></div></section>`;
  const sel = G.cands.find(c => c.id === G.sel);
  if (G.aba === 'turma') html += turmasListCard() + `<div id="novaBox2" ${G.novaAberta ? '' : 'hidden'}>${novaTurmaCard()}</div>` + turmaEdicaoCard();
  else if (G.aba === 'pre') html += tabela(G.cands, 'pre', 'Inscritos e pré-qualificação', 'Clique num candidato para conferir os documentos, corrigir a parte A e registrar a pré-qualificação.') + (sel ? detail(sel, 'pre') : '');
  else if (G.aba === 'agenda') html += agendaCard();
  else if (G.aba === 'entrev') { const aptos = G.cands.filter(c => c.pre === 'apto'); const s2 = aptos.find(c => c.id === G.sel); html += tabela(aptos, 'entrev', isCis() ? 'Entrevistas e resultado final' : 'Seus entrevistados', 'Só aparecem os aptos na pré-qualificação. Clique num candidato para preencher a ficha da entrevista.', isCis()) + (s2 ? detail(s2, 'entrev') : '') }
  else if (G.aba === 'teste') html += testeCard();
  else if (G.aba === 'usuarios') html += usuariosCard();
  else if (G.aba === 'selec') html += selecCard();
  else if (G.aba === 'qts') html += isCis() ? qtsCard() : qtsLeituraCard();
  else if (G.aba === 'freq') html += freqCard();
  else if (G.aba === 'notas') html += notasCard();
  else if (G.aba === 'conduta') html += condutaCard();
  else if (G.aba === 'recursos') html += recursosCard();
  else if (G.aba === 'encerr') html += encerrCard();
  else if (G.aba === 'relat') html += meuRelatorioCard();
  else if (G.aba === 'instr') html += instrCard();
  $('#app').innerHTML = html;
  $$('[data-aba], [data-area]').forEach(b => b.onclick = () => { G.aba = b.dataset.aba || b.dataset.area; render(); window.scrollTo(0, 0) });
  bindEquipe(G.aba === 'entrev' ? G.cands.filter(c => c.pre === 'apto').find(c => c.id === G.sel) : sel);
}
function tabela(list, modo, titulo, dica, pub) {
  const t = G.turma;
  return `<section class="card"><h2>${esc(titulo)}</h2><p class="lead">${list.length} candidato(s) · ${G.cands.filter(c => c.pre === 'apto').length} aptos na pré-qualificação · ${G.cands.filter(c => finalRes(c) === 'apto').length} aptos no resultado final · ${t.vagas} vagas. ${esc(dica)}</p>
${list.length ? `<div class="scroll"><table><thead><tr><th>Candidato</th><th>Papel</th>${modo === 'pre' ? '<th>Docs</th><th>Teste</th><th>Pré-qualificação</th><th>Nova tentativa</th>' : '<th>Teste</th><th>Entrevista</th><th>Ficha</th><th>Final</th>'}${isMaster() ? '<th>Excluir</th>' : ''}</tr></thead><tbody>
${list.map(c => { const tt = total(c); const teste = tt == null ? (c.teste.a != null && (!c.teste.aOk || aDefasada(c)) ? 'Corrigir A' : c.teste.t0 ? 'Em andamento' : 'Não iniciado') : tt + ' pts'; return `<tr class="click ${c.id === G.sel ? 'sel' : ''}" data-id="${c.id}" tabindex="0"><td><b>${esc(c.nome)}</b><br><span class="note">${esc(c.inst)}</span></td><td>${esc(c.papeis.join(', '))}</td>${modo === 'pre' ? `<td class="n">${reqList().filter(r => c.conf[r.k]).length}/${reqList().length}</td><td class="n">${teste}</td><td>${pill(c.pre)}</td><td>${podeNovaTent(c) ? `<button type="button" class="btn ghost mini" data-nt="${c.id}" title="Liberar nova tentativa do teste"><i class="fas fa-rotate-right"></i> Liberar ${tentDe(c.id).length + 2}ª</button>` : ''}${tentDe(c.id).length ? `${podeNovaTent(c) ? '<br>' : ''}<span class="note">${tentDe(c.id).length + 1}ª tentativa</span>` : podeNovaTent(c) ? '' : '<span class="note">–</span>'}</td>` : `<td class="n">${teste}</td><td>${c.slot ? esc(fmtDT(c.slot)) : 'Não agendou'}</td><td>${pill(fichaRes(c))}</td><td>${pill(finalRes(c))}</td>`}${isMaster() ? `<td><button type="button" class="btn ghost mini xdel" data-xcand="${c.id}" title="Excluir ${esc(c.nome)} (administrador master)"><i class="fas fa-trash"></i> Excluir</button>${(G.mats || []).some(m => m.candidato_id === c.id) ? '<br><span class="note">matriculado</span>' : ''}</td>` : ''}</tr>` }).join('')}
</tbody></table></div>` : '<p class="note">Nenhum candidato nesta etapa ainda.</p>'}
${pub ? `<div class="row"><button class="btn ${t.resultado_publicado ? 'ghost' : 'red'}" id="pub">${t.resultado_publicado ? 'Resultado publicado · desfazer' : 'Publicar resultado final'}</button><button class="btn ghost" id="exp"><i class="fas fa-file-csv"></i> Exportar planilha</button></div>` : ''}</section>`;
}
/* quadro da nota do teste: partes e total, com o mínimo de 60 */
function placar(c) {
  const a = scoreA(c), tt = total(c), t = c.teste;
  const parte = (l, v, max, falta) => `<div class="pp"><span>${l}</span><b>${v == null ? '–' : String(v).replace('.', ',')}<small> / ${max}</small></b><em>${v == null ? falta : ''}</em></div>`;
  const faltaA = t.a == null ? (t.t0 ? 'não enviada' : 'não iniciada') : aDefasada(c) ? 'corrigir de novo (gabarito mudou)' : 'corrigir a narrativa';
  const st = tt == null ? ['idle', 'Total sai quando as três partes estiverem pontuadas'] : tt >= 60 ? ['ok', 'Atingiu o mínimo de 60 pontos'] : ['no', 'Abaixo do mínimo de 60 pontos'];
  return `<div class="placar ${st[0]}"><div class="ptot"><span>Total do teste</span><b>${tt == null ? '–' : String(tt).replace('.', ',')}<small> / 100</small></b><em>${st[1]}</em></div>
${parte('A. Registro de chamado', a, 40, faltaA)}${parte('B. Mapa', t.b, 30, t.t0 ? 'não enviada' : 'não iniciada')}${parte('C. Planilha', t.c, 30, t.t0 ? 'não enviada' : 'não iniciada')}</div>`;
}
const tentDe = id => (G.tent || []).filter(t => t.candidato_id === id);
const tempoEsgotado = c => !!c.teste.t0 && Date.now() > c.teste.t0 + (G.minutos + 1) * 60e3;
const podeNovaTent = c => c.pre !== 'apto' && (c.pre === 'inapto' || (tempoEsgotado(c) && !fimTeste(c)));
function segundaChance(c) {
  const ts = tentDe(c.id), num = ts.length + 1;
  const hist = ts.length ? `<p class="note">Esta é a ${num}ª tentativa do teste. Anteriores: ${ts.map((t, i) => { const x = t.teste || {}; const pts = ['b_pontos', 'c_pontos'].map(k => x[k] == null ? '–' : String(x[k]).replace('.', ',')); return `${i + 1}ª em ${esc(fmtDT(x.iniciado_em || t.em))} (A ${x.a_enviado_em ? 'enviada' : 'não enviada'} · B ${pts[0]} · C ${pts[1]}${t.pre_status ? ' · ' + ({ apto: 'apto', inapto: 'inapto', pendencia: 'pendência' }[t.pre_status]) : ''}), liberada em ${esc(fmtDT(t.em))}${t.motivo ? ': ' + esc(t.motivo) : ''}` }).join('; ')}.</p>` : '';
  if (!podeNovaTent(c)) return hist;
  const porque = c.pre === 'inapto' ? 'Inapto na pré-qualificação.' : 'O tempo do teste esgotou sem o envio de todas as partes.';
  return `${hist}<div class="warnbox amber" style="margin-top:12px"><p style="margin:0 0 8px"><i class="fas fa-rotate-right"></i> <b>Segunda chance.</b> ${porque} A CIS/Sinesp pode liberar uma nova tentativa: o teste volta ao início (as três partes) e a pré-qualificação volta para "Aguardando". A tentativa atual fica guardada no histórico. Avise o candidato. Para o candidato, a página informa que nova tentativa só sai mediante recurso formal à Senasp.</p>
<div class="row" style="margin:0;align-items:end"><label style="flex:1 1 300px">Motivo (registro interno, ex.: o recurso deferido)<input type="text" id="ntMotivo" placeholder="Ex.: recurso formal deferido, processo SEI nº ..."></label><button type="button" class="btn red" id="ntLib"><i class="fas fa-rotate-right"></i> Liberar ${num + 1}ª tentativa</button></div></div>`;
}
/* Perfil do candidato para o avaliador: resumo em texto e pontos de atenção montados por regras
   a partir das respostas do formulário (sem IA: nada sai do sistema e o resultado é sempre o mesmo) */
const P_FAC = PAPEIS[3], P_ADM = PAPEIS[2], P_SUP = PAPEIS[4], P_GES = PAPEIS[0];
const nivelDig = v => NIV.indexOf(v);   // -1 sem resposta, 0 não usa ... 3 avançado
function perfilAnalise(c) {
  const fez = (c.sisAdm || []).filter(x => x !== NENH), tem = t => fez.includes(SIS_ADM.find(s => s[0].startsWith(t))?.[0]);
  const niv = DIG.map(d => ({ d, n: nivelDig(c['dg_' + d.k]) })).filter(x => x.n >= 0);
  const media = niv.length ? niv.reduce((a, x) => a + x.n, 0) / niv.length : null;
  const nivTxt = media == null ? null : media >= 2.5 ? 'alta' : media >= 1.6 ? 'média' : 'baixa';
  const fortes = niv.filter(x => x.n === 3).map(x => x.d.t.toLowerCase()), fracos = niv.filter(x => x.n <= 1).map(x => x.d.t.toLowerCase());
  const exp = { 'Nenhuma': 'nenhuma experiência em atendimento e despacho', 'Menos de 1 ano': 'menos de 1 ano de experiência em atendimento e despacho', 'De 1 a 5 anos': 'de 1 a 5 anos de experiência em atendimento e despacho', 'Mais de 5 anos': 'mais de 5 anos de experiência em atendimento e despacho' }[c.tempo];
  const papeis = c.papeis.filter(p => p !== NENHUM);
  const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
  const listaPv = a => a.join('; ');   // itens que já têm "e" no nome: separa com ponto e vírgula
  const frases = [];
  const repete = c.unidade && normInst(c.inst || '').includes(normInst(c.unidade));   // unidade já no nome da instituição
  frases.push(`${esc(c.cargo || 'Profissional')} da ${esc(c.inst || 'instituição não informada')}${c.unidade && !repete ? ' (' + esc(c.unidade) + ')' : ''}${c.mun ? ', em ' + esc(c.mun) : ''}.`);
  if (papeis.length) frases.push(`Indicado para ${papeis.length > 1 ? 'os papéis de' : 'o papel de'} <b>${esc(lista(papeis.map(p => p.toLowerCase().replace('(gso)', '(GSO)').replace('(nível 2)', '(Nível 2)'))))}</b>.`);
  if (exp) frases.push(`${c.tempo === 'Nenhuma' ? 'Não tem experiência em atendimento e despacho' : 'Tem ' + exp}${c.sit ? `. Situação da central: ${esc(c.sit)}` : ''}${c.sisAtual ? `; registro dos chamados hoje: ${esc(c.sisAtual)}` : ''}.`);
  if (nivTxt) frases.push(`Habilidade digital declarada <b>${nivTxt}</b>${fortes.length ? `, com nível avançado em ${esc(listaPv(fortes))}` : ''}${fracos.length ? `. Básico ou sem uso em ${esc(listaPv(fracos))}` : ''}.`);
  frases.push(fez.length ? `Com sistemas, já: ${esc(listaPv(fez.map(x => x.charAt(0).toLowerCase() + x.slice(1))))}.` : 'Não declarou experiência com administração, suporte, treinamento ou implantação de sistemas.');
  // pontos de atenção (coerência entre papel e experiência declarada, e o que o PPC 7.3/14.4 pede)
  const at = [];
  if (c.papeis.includes(NENHUM)) at.push(['no', 'Não indicado para nenhum papel da equipe local (PPC 7.1): inapto.']);
  if (c.chefia === 'Sim') at.push([c.chefiaCiente ? 'wait' : 'no', `Exerce chefia${c.chefiaCiente ? ' (declarou ciência da ressalva do PPC 7.3 e 14.4)' : ' e não registrou ciência da ressalva do PPC 7.3 e 14.4'}. Verificar a liberação na entrevista.`]);
  if (/Parcial|não definida/i.test(c.disp || '')) at.push(['wait', `Disponibilidade depois do curso: ${esc(c.disp.toLowerCase())}.`]);
  if (papeis.includes(P_FAC) && !tem('Treinar')) at.push(['wait', 'Indicado como facilitador local, mas não declarou já ter treinado colegas.']);
  if (papeis.includes(P_ADM) && !tem('Cadastrar') && !tem('Configurar')) at.push(['wait', 'Indicado como administrador funcional, mas não declarou ter cadastrado usuários nem configurado sistemas.']);
  if (papeis.includes(P_SUP) && !tem('Dar suporte')) at.push(['wait', 'Indicado como suporte local, mas não declarou já ter dado suporte a colegas.']);
  if (papeis.includes(P_GES) && c.tempo === 'Nenhuma') at.push(['wait', 'Indicado como gestor operacional sem experiência em atendimento e despacho.']);
  if (c.tempo === 'Nenhuma' && !papeis.includes(P_GES)) at.push(['idle', 'Sem experiência em atendimento e despacho (comum em central que está implantando o primeiro sistema).']);
  const pl = nivelDig(c.dg_planilha), mp = nivelDig(c.dg_mapas);
  if (c.formaEnsino === FORMA_ALT) at.push(['wait', 'Preparo para ensinar (14.2) pela opção alternativa: sem curso nem experiência em ensino, quer atuar como multiplicador. Analisar a explicação na conferência e na entrevista.']);
  if ((pl >= 0 && pl <= 1) || (mp >= 0 && mp <= 1)) at.push(['idle', `Habilidade ${[pl >= 0 && pl <= 1 ? 'em planilha' : '', mp >= 0 && mp <= 1 ? 'em mapas digitais' : ''].filter(Boolean).join(' e ')} declarada como básica ou sem uso (são usadas nas partes B e C do teste e no curso).`]);
  return { frases, at, niv };
}
function perfil(c) {
  const { frases, at } = perfilAnalise(c);
  const fez = new Set(c.sisAdm || []);
  const bloco = (ic, t, corpo) => `<div class="pbloco"><h4><i class="fas ${ic}"></i> ${t}</h4>${corpo}</div>`;
  const dado = (l, v) => `<div class="pdado"><span>${l}</span><b>${v ? esc(v) : '<span class="note">não informado</span>'}</b></div>`;
  return `<div class="presumo"><h4><i class="fas fa-align-left"></i> Resumo do perfil</h4><p>${frases.join(' ')}</p><p class="note" style="margin:6px 0 0">Montado automaticamente a partir das respostas do formulário.</p></div>
${at.length ? `<ul class="patencao">${at.map(([k, t]) => `<li class="${k}"><i class="fas ${k === 'no' ? 'fa-circle-xmark' : k === 'wait' ? 'fa-triangle-exclamation' : 'fa-circle-info'}"></i> ${t}</li>`).join('')}</ul>` : ''}
<div class="pgrid">
${bloco('fa-people-group', 'Papéis e disponibilidade', `<div class="pchips">${c.papeis.map(p => `<span class="pchip ${p === NENHUM ? 'no' : ''}">${esc(p)}</span>`).join('') || '<span class="note">nenhum marcado</span>'}</div>${dado('Exerce chefia', c.chefia + (c.chefia === 'Sim' ? (c.chefiaCiente ? ' (ciente da ressalva)' : ' (sem ciência registrada)') : ''))}${dado('Disponibilidade depois do curso', c.disp)}`)}
${bloco('fa-tower-broadcast', 'Central e experiência', `${dado('Situação da central', c.sit)}${dado('Registro dos chamados hoje', c.sisAtual)}${dado('Atendimento e despacho', c.tempo)}
<div class="pdado"><span>Com sistemas, já fez</span><ul class="pfez">${SIS_ADM.filter(([t]) => t !== NENH).map(([t]) => `<li class="${fez.has(t) ? 'sim' : 'nao'}"><i class="fas ${fez.has(t) ? 'fa-check' : 'fa-minus'}"></i> ${esc(t)}</li>`).join('')}</ul></div>`)}
${bloco('fa-laptop', 'Habilidades digitais', `<div class="pdig">${DIG.map(d => { const n = nivelDig(c['dg_' + d.k]); return `<div class="pdl"><span>${esc(d.t)}</span><span class="pniv" title="${esc(c['dg_' + d.k] || 'não informado')}">${[1, 2, 3].map(k => `<i class="${n >= k ? 'on' : ''}"></i>`).join('')}</span><small>${esc(c['dg_' + d.k] || '–')}</small></div>` }).join('')}</div>${c.digUso ? `<p class="pcit"><b>Usa para:</b> ${esc(c.digUso)}</p>` : ''}`)}
${bloco('fa-id-card', 'Contato e indicação', `${dado('CPF', c.cpf)}${dado('E-mail', c.email)}${dado('Telefone', c.tel)}${dado('Município', c.mun)}${dado('Chefia que indica', c.chefe + (c.chefeEmail ? ' · ' + c.chefeEmail : ''))}`)}
</div>
${c.plano ? `<div class="pplano"><h4><i class="fas fa-quote-left"></i> Como pretende atuar (nas palavras do candidato)</h4><p>${esc(c.plano)}</p></div>` : ''}`;
}
function detail(c, modo) {
  const tt = total(c), a = scoreA(c); const sug = c.papeis.includes(NENHUM) || (tt != null && tt < 60) ? 'inapto' : docsOk(c) && tt != null ? 'apto' : 'pendencia';
  const gNat = (G.gab.a_natureza || [])[0], gChk = G.gab.a_checks || [], elem = G.gab.a_elementos || [];
  const cis = isCis();
  return `<section class="card"><h2>${esc(c.nome)}</h2>${perfil(c)}
${c.papeis.includes(NENHUM) ? '<p class="pill no">Não indicado para nenhum papel da equipe local: inapto na pré-qualificação (item 7.1 do PPC).</p>' : ''}
${cis && modo === 'pre' ? `<h3>Conferência dos requisitos</h3>${reqList().map(r => `<div class="req"><div><b>${esc(r.t)}</b><small>${r.k === 'ensino' ? esc((c.formaEnsino || 'Forma não escolhida') + ' · ') + (c.formaEnsino === FORMA_ALT ? `<span class="pill wait">Opção alternativa: analisar</span><br><i>“${esc(c.ensinoJust || 'sem explicação')}”</i><br>` : '') : ''}${r.up ? (c.docs[r.k] ? `<a href="#" data-open="${esc(c.docPath[r.k])}">${esc(c.docs[r.k])}</a>` : 'Não enviado') : r.k === 'cel' ? esc((c.decl.so || '–') + ' ' + (c.decl.ver || '')) : r.k === 'equip' ? (c.decl.equip ? 'Declarado' : 'Não declarado') : (c.decl.pre ? 'Diz que enviou o pré-cadastro · ' : 'Não declarou o pré-cadastro · ') + 'consultar o CPF no Ambiente de Treinamento'}</small></div><div></div><label class="checks"><input type="checkbox" data-conf="${r.k}" ${c.conf[r.k] ? 'checked' : ''}> Conferido</label></div>`).join('')}
<h3>Correção da parte A</h3>${c.teste.a != null && c.teste.aAud ? `<p class="note"><b>Ouviu o áudio ${c.teste.aAud === 2 ? 'duas vezes (usou a segunda chance, com mais 1 min)' : 'uma vez'}.</b></p>` : ''}<p class="note">Automático: natureza ${esc(c.teste.aNat || '–')} ${c.teste.aNat ? (c.teste.aNat === gNat ? '(certa, 6 pts)' : '(errada, 0)') : ''} · perguntas ${c.teste.aAuto == null ? '–' : Math.round(((c.teste.aAuto || 0) - (c.teste.aNat === gNat ? 6 : 0)) * 10) / 10} de 4 pts${gChk.length ? ' (gabarito: ' + CHKS.filter((_, i) => gChk[i]).map(x => x[1]).join('; ') + ')' : ''}. Narrativa: 30 pts divididos entre ${elem.length} elementos.</p><p class="note">Narrativa do candidato:</p><p style="background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:10px;white-space:pre-wrap">${esc(c.teste.a ?? 'Parte A ainda não feita.')}</p>
${aDefasada(c) ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> Esta narrativa foi corrigida quando o gabarito tinha ${c.teste.aOk.length} elementos; hoje ele tem ${elem.length}. A nota da parte A fica pendente até você marcar de novo os elementos abaixo.</p>` : ''}
${c.teste.a != null ? `${elem.map((e, i) => `<label class="checks"><input type="checkbox" data-el="${i}" ${c.teste.aOk && !aDefasada(c) && c.teste.aOk[i] ? 'checked' : ''}> ${esc(e)} <span class="note">${Math.round(30 / elem.length * 10) / 10} pts</span></label>`).join('')}
<label style="max-width:260px">Desconto por informação errada<input type="number" id="aDesc" min="0" max="40" value="${esc(c.teste.aDesc)}"></label>` : ''}` : ''}
${cis && modo === 'pre' ? respostasBC(c) : ''}
${cis && modo === 'pre' ? `<h3>Resultado da pré-qualificação</h3>${placar(c)}<p class="note">Sugestão pelos dados: ${pill(sug)}</p>` : placar(c)}
${cis && modo === 'pre' ? `
<div class="row">${['apto', 'pendencia', 'inapto'].map(s => `<button class="btn ${c.pre === s ? '' : 'ghost'}" data-pre="${s}">${{ apto: 'Apto', pendencia: 'Pendência', inapto: 'Inapto' }[s]}</button>`).join('')}</div>
<label class="full" style="margin-top:10px">Motivo (aparece para o candidato e vai à instituição)<input type="text" id="motivo" value="${esc(c.motivo)}"></label>${segundaChance(c)}` : ''}
${modo !== 'entrev' ? '' : `<h3>Ficha da entrevista ${c.slot ? `<span class="note">${esc(fmtDT(c.slot))}</span>` : ''}</h3>
${c.pre !== 'apto' ? '<p class="note">Disponível para candidatos aptos na pré-qualificação.</p>' : DIMS.map(d => `<div class="dim"><div><b>${d.t}</b><ol>${d.q.map(q => `<li>${esc(q)}</li>`).join('')}</ol>
<label style="margin-top:8px">Justificativa<input type="text" data-j="${d.k}" value="${esc(c.ficha.j[d.k] || '')}"></label></div>
<label>Nível<select data-dim="${d.k}"><option value="">–</option><option value="2" ${c.ficha[d.k] === '2' ? 'selected' : ''}>Atende (2)</option><option value="1" ${c.ficha[d.k] === '1' ? 'selected' : ''}>Atende parcialmente (1)</option><option value="0" ${c.ficha[d.k] === '0' ? 'selected' : ''}>Não atende (0)</option></select></label></div>`).join('') + `<p>Resultado da entrevista: ${pill(fichaRes(c))} <span class="note">Apto sem nenhum "não atende" e com soma de pelo menos 4.</span></p>`}`}
${cis ? recSelCard(c, modo) : ''}</section>`
}
function respostasBC(c) {
  const gb = G.gab.b || [], gc = G.gab.c || {}, t = c.teste;
  const cel = (v, g, fmtv) => { if (v == null || v === '') return '<td>–</td>'; const ok = String(v).trim().toLowerCase() === String(g).trim().toLowerCase(); return `<td>${esc(fmtv(v))} ${mk(ok)}${ok ? '' : `<br><span class="note">certo: ${esc(fmtv(g))}</span>`}</td>` };
  const B = t.bResp ? `<h4>Parte B: respostas</h4><div class="scroll"><table><thead><tr><th>Chamado</th><th>Marcador</th><th>Região</th><th>Unidade</th></tr></thead><tbody>${CHAM.map((h, i) => `<tr><td>${i + 1}. <span class="note">${esc(h)}</span></td>${cel(t.bResp[i]?.p, gb[i]?.p, v => +v + 1)}${cel(t.bResp[i]?.a, gb[i]?.a, v => AREAS[+v]?.n.replace('Região ', '') || v)}${cel(t.bResp[i]?.u, gb[i]?.u, v => UNITS[+v]?.n || v)}</tr>`).join('')}</tbody></table></div>` : '<p class="note">Parte B ainda não enviada.</p>';
  const Q = ['1. Incêndio Em Veículo em março (UTC)', '2. Bairro com mais Incêndio Em Veículo', '3. Sem motivo de finalização ("-")'];
  const C = t.cResp ? `<h4>Parte C: respostas</h4><div class="scroll"><table><thead><tr><th>Pergunta</th><th>Resposta</th></tr></thead><tbody>${['q0', 'q1', 'q2'].map((k, i) => `<tr><td>${Q[i]}</td>${cel(t.cResp[k], gc[k], v => v)}</tr>`).join('')}</tbody></table></div>` : '<p class="note">Parte C ainda não enviada.</p>';
  return B + C;
}
function turmasListCard() {
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const st = x => !x.ativa ? ['idle', 'Fechada'] : hoje > x.inscricoes_ate ? ['wait', 'Inscrições encerradas'] : ['ok', 'Inscrições abertas'];
  return `<section class="card"><div class="row" style="margin:0;justify-content:space-between"><h2 style="margin:0">Turmas</h2><button type="button" class="btn red" id="novaT2"><i class="fas fa-plus"></i> Nova turma</button></div>
<p class="lead">"Inscrições abertas" aparece para os candidatos até o prazo. Para tirar uma turma da lista sem apagar nada, use "Fechar". Dá para excluir a turma enquanto ninguém estiver matriculado nela${isMaster() ? '; como administrador master, você pode excluir mesmo depois' : ''}.</p>
${G.turmas.length ? `<div class="scroll"><table><thead><tr><th>Turma</th><th>Local e forma</th><th>Curso</th><th>Inscrições até</th><th>Inscritos</th><th>Matriculados</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
${G.turmas.map(x => { const [k, l] = st(x), n = (G.contagem || {})[x.id] || 0, nm = (G.contMat || {})[x.id] || 0; return `<tr class="${x.id === G.turma.id ? 'sel' : ''}"><td><b>${esc(x.nome)}</b>${x.id === G.turma.id ? '<br><span class="note">em edição abaixo</span>' : ''}</td><td>${esc(x.local || 'A definir')}<br><span class="note">${esc(x.forma)}</span></td><td>${fmt(x.inicio)} a ${fmt(x.fim)}</td><td>${fmt(x.inscricoes_ate)}</td><td class="n">${n}</td><td class="n">${nm}</td><td>${pill(k === 'ok' ? 'apto' : k === 'wait' ? 'pendencia' : '', l)}</td>
<td><div class="row" style="margin:0;gap:6px;flex-wrap:nowrap"><button type="button" class="btn ghost sm" data-edt="${x.id}" title="Editar"><i class="fas fa-pen"></i> Editar</button><button type="button" class="btn ghost sm" data-tog="${x.id}">${x.ativa ? '<i class="fas fa-eye-slash"></i> Fechar' : '<i class="fas fa-eye"></i> Abrir'}</button>${nm && !isMaster() ? '' : `<button type="button" class="btn ghost sm" data-del="${x.id}" title="${nm ? 'Excluir (administrador master)' : 'Excluir'}"><i class="fas fa-trash"></i> Excluir</button>`}</div></td></tr>` }).join('')}
</tbody></table></div>` : '<p class="note">Nenhuma turma cadastrada.</p>'}</section>`
}
function turmaEdicaoCard() {
  const t = G.turma;
  return `<section class="card" id="editT"><div class="edhead"><h2>Turma em edição: ${esc(t.nome)}</h2><span class="note">Escolha outra turma na tabela acima ("Editar") ou no seletor do topo.</span></div>
<div class="duas"><div class="col">${turmaForm()}</div><div class="col">${instPainel()}</div></div>
${isMaster() ? `<div class="zona"><h3><i class="fas fa-triangle-exclamation"></i> Administrador master</h3><p class="note">Zerar apaga inscritos, alunos, agenda de entrevistas, relatórios e avaliação de reação desta turma, e mantém os dados da turma, as instituições, o teste, o QTS e os instrutores. Para excluir só uma pessoa, use a lixeira na tabela de inscritos ou de entrevistas.</p><button type="button" class="btn ghost xdel" id="zerarT"><i class="fas fa-eraser"></i> Zerar turma</button></div>` : ''}</section>`;
}
function turmaForm() {
  const t = G.turma;
  return `<h3>Dados da turma</h3><p class="note" style="margin:0 0 10px">O link desta página segue com o ofício às instituições.</p>
<form id="fT" class="grid"><label class="full">Nome<input type="text" id="tNome" value="${esc(t.nome)}"></label><label>Local<input type="text" id="tLocal" value="${esc(t.local || '')}" placeholder="Ex.: Brasília/DF"></label><label>Forma de execução<select id="tForma">${['Presencial', 'Presencial mediada por tecnologia'].map(f => `<option ${t.forma === f ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
<label>Início<input type="date" id="tIni" value="${esc(t.inicio)}"></label><label>Fim<input type="date" id="tFim" value="${esc(t.fim)}"></label>
<label>Vagas<input type="number" id="tVag" min="1" max="25" value="${esc(t.vagas)}"></label><label>Inscrições até<input type="date" id="tPra" value="${esc(t.inscricoes_ate)}"></label>
<label class="full">Observação para os candidatos <span class="note">(opcional, aparece na lista de turmas)</span><input type="text" id="tObs" value="${esc(t.observacao || '')}"></label>
<label class="checks full"><input type="checkbox" id="tAtiva" ${t.ativa ? 'checked' : ''}> Aparece na lista de turmas abertas</label>
<div class="full row" style="margin-top:4px"><button class="btn"><i class="fas fa-floppy-disk"></i> Salvar turma</button></div></form>`;
}
const normInst = v => v.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
function instPainel() {
  const L = [...G.inst].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const insc = nome => G.cands.filter(c => c.inst === nome).length;
  const outras = G.turmas.filter(x => x.id !== G.turma.id && (G.instTodas || []).some(i => i.turma_id === x.id));
  return `<h3>Instituições atendidas <span class="pill idle">${L.length}</span></h3>
<p class="note" style="margin:0 0 10px">Só estas aparecem na lista da inscrição. Use o nome como deve sair nas listas (ex.: "PMES – CIODES").</p>
${L.length > 8 ? '<input type="search" id="iBusca" placeholder="Buscar instituição" aria-label="Buscar instituição" style="margin:0 0 8px">' : ''}
${L.length ? `<div class="instlista"><table><thead><tr><th>Instituição</th><th class="n">Inscritos</th><th></th></tr></thead><tbody>
${L.map(i => { const n = insc(i.nome); return `<tr data-inst="${esc(normInst(i.nome))}"><td>${esc(i.nome)}</td><td class="n">${n || '<span class="note">–</span>'}</td><td class="n"><button type="button" class="btn ghost mini" data-rm="${i.id}" data-rmn="${esc(i.nome)}" data-rmc="${n}" aria-label="Remover ${esc(i.nome)}" title="Remover"><i class="fas fa-trash"></i> Remover</button></td></tr>` }).join('')}
</tbody></table></div>` : '<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> Nenhuma instituição ainda: sem elas, o candidato não consegue concluir a inscrição.</p>'}
<form id="fI" style="margin-top:12px"><label>Incluir instituições <span class="note">(uma por linha; dá para colar uma lista)</span><textarea id="novaInst" rows="3" style="min-height:76px" placeholder="Polícia Militar do Tocantins – COPOM&#10;Corpo de Bombeiros Militar de Goiás – COB"></textarea></label>
<div class="row" style="margin-top:8px"><button class="btn"><i class="fas fa-plus"></i> Incluir</button>${outras.length ? `<select id="iCopia" aria-label="Copiar instituições de outra turma" style="flex:1 1 200px;margin:0"><option value="">Copiar de outra turma…</option>${outras.map(x => `<option value="${x.id}">${esc(x.nome)} (${(G.instTodas || []).filter(i => i.turma_id === x.id).length})</option>`).join('')}</select>` : ''}</div></form>`;
}
function testeCard() {
  const t = G.turma, proprio = Object.keys(G.gabTurma || {}).length > 0;
  const fizeram = G.cands.filter(c => c.teste.a !== null).length;
  const audTxt = t.audio?.caminho ? `Áudio próprio desta turma: <b>${esc(t.audio.nome)}</b>, ${mmss(audSeg())}, enviado em ${esc(fmtDT(t.audio.enviado_em))}.`
    : G.audioPadrao ? `Usando o áudio padrão: <b>${esc(G.audioPadrao.nome)}</b>, ${mmss(audSeg())}.` : `Usando o áudio padrão do curso (chamado de incêndio em veículo, ${mmss(AUDIO_SEGUNDOS)}), que fica junto da página, em endereço público.`;
  return `<section class="card"><h2>Teste da ${esc(t.nome)}: áudio e gabarito da parte A</h2>
<p class="lead">Cada turma pode ter o próprio áudio e o próprio gabarito. Sem eles, a turma usa o padrão. As partes B (mapa) e C (planilha) são iguais em todas as turmas.</p>
${fizeram ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> ${fizeram} candidato(s) desta turma já enviaram a parte A. Trocar o áudio ou o gabarito agora vale só para quem enviar depois, e as correções já feitas podem ficar pendentes se a lista de elementos mudar.</p>` : ''}
<h3>Áudio</h3><p class="note">${audTxt} Áudio enviado por aqui fica em área privada: o candidato só consegue ouvir depois de iniciar o teste e antes de enviar a parte A. Ao trocar o áudio, atualize o gabarito abaixo para o novo chamado.</p>
<div class="row"><button type="button" class="btn ghost" id="ouvir"><i class="fas fa-play"></i> Ouvir o áudio desta turma</button>${t.audio?.caminho ? '<button type="button" class="btn ghost" id="audPadrao"><i class="fas fa-rotate-left"></i> Voltar ao áudio padrão</button>' : ''}</div>
<label style="max-width:460px;margin-top:10px">Enviar áudio desta turma (MP3, até 15 MB)<input type="file" id="audioFile" accept="audio/mpeg,.mp3"></label>
<h3 style="margin-top:18px">Gabarito da parte A <span class="pill ${proprio ? 'ok' : 'idle'}">${proprio ? 'Próprio desta turma' : 'Padrão'}</span></h3>
<form id="fGab"><div class="grid"><label>Natureza correta<select id="gNat">${NATS.map(n => `<option ${((G.gab.a_natureza || [])[0]) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
<p class="note" style="margin:10px 0 4px">Perguntas que devem ser marcadas:</p>${CHKS.map(([, l], i) => `<label class="checks"><input type="checkbox" data-gchk="${i}" ${(G.gab.a_checks || [])[i] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}
<p class="note" style="margin:10px 0 4px">Elementos da narrativa: a narrativa vale 30 pontos, divididos igualmente entre os elementos preenchidos (com ${(G.gab.a_elementos || []).length}, cada um vale ${Math.round(30 / Math.max(1, (G.gab.a_elementos || []).length) * 10) / 10}). Separe o que pode ser citado em separado, como cada vítima.</p>${Array.from({ length: 12 }, (_, i) => `<label>Elemento ${i + 1}<input type="text" data-gel="${i}" value="${esc((G.gab.a_elementos || [])[i] || '')}"></label>`).join('')}
<div class="row"><button class="btn">Salvar gabarito desta turma</button>${proprio ? '<button type="button" class="btn ghost" id="gabPadrao"><i class="fas fa-rotate-left"></i> Voltar ao gabarito padrão</button>' : ''}<span class="note">Vale para quem enviar a parte A depois de salvar.</span></div></form></section>`
}
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSem = d => DIAS[new Date(d + 'T12:00:00-03:00').getUTCDay()];
const addDias = (d, n) => { const x = new Date(d + 'T12:00:00-03:00'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) };
const segunda = d => { const w = new Date(d + 'T12:00:00-03:00').getUTCDay(); return addDias(d, w === 0 ? -6 : 1 - w) };
const minOf = iso => { const [h, m] = hourOf(iso).split(':').map(Number); return h * 60 + m };
const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const MES_N = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function agendaCard() {
  const aval = G.equipe.filter(p => (p.papeis || []).some(r => r === 'avaliador' || r === 'cis'));
  const nomeAval = id => { const p = aval.find(x => x.user_id === id); return p ? (p.nome || p.email).split(' ')[0] : '' };
  const optAval = (v, vazio) => `<option value="">${vazio}</option>${aval.map(p => `<option value="${p.user_id}" ${v === p.user_id ? 'selected' : ''}>${esc(p.nome || p.email)}</option>`).join('')}`;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  if (!G.semana) { const fut = G.horarios.map(h => dayKey(h.inicio)).filter(d => d >= hoje).sort()[0]; G.semana = segunda(fut || hoje) }
  const dias = [0, 1, 2, 3, 4, 5, 6].map(n => addDias(G.semana, n));
  const naSemana = G.horarios.filter(h => dias.includes(dayKey(h.inicio)));
  const temFds = naSemana.some(h => [5, 6].includes(dias.indexOf(dayKey(h.inicio))));
  const cols = temFds ? dias : dias.slice(0, 5);
  const mins = naSemana.map(h => minOf(h.inicio));
  const ini = mins.length ? Math.min(8 * 60, Math.floor(Math.min(...mins) / 30) * 30) : 8 * 60;
  const fim = mins.length ? Math.max(18 * 60, Math.ceil((Math.max(...mins) + 30) / 30) * 30) : 18 * 60;
  const linhas = []; for (let m = ini; m < fim; m += 30) linhas.push(m);
  const d0 = cols[0], d1 = cols[cols.length - 1];
  const titulo = `${+d0.slice(8)}${d0.slice(5, 7) !== d1.slice(5, 7) ? ' de ' + MES_N[+d0.slice(5, 7) - 1] : ''} a ${+d1.slice(8)} de ${MES_N[+d1.slice(5, 7) - 1]} de ${d1.slice(0, 4)}`;
  const livres = G.horarios.filter(h => !h.candidato_id).length;
  const sel = G.horarios.find(h => h.id === G.slotSel);
  const selWho = sel && G.cands.find(x => x.id === sel.candidato_id);
  return `<section class="card"><h2>Disponibilizar horários</h2><p class="lead">Escolha o dia, o período e o intervalo. Exemplo: das 09:00 às 13:00, de 30 em 30 minutos, gera 8 horários. Cada entrevista dura 20 minutos. Horário de Brasília.</p>
<form id="fS" class="grid"><label>Data<input type="date" id="sDia" required></label><label>Avaliador<select id="sAval">${optAval('', 'Definir depois')}</select></label><label>Das<input type="time" id="sIni" value="09:00" required></label><label>Às (fim do período)<input type="time" id="sFim" value="13:00" required></label><label>Intervalo<select id="sInt">${[20, 30, 40, 60].map(m => `<option value="${m}" ${m === 30 ? 'selected' : ''}>${m} minutos</option>`).join('')}</select></label>
<div class="full row"><button class="btn red"><i class="fas fa-calendar-plus"></i> Disponibilizar horários</button><span class="note" id="sPrev"></span></div></form></section>
<section class="card"><div class="cal-nav"><h2 style="margin:0">Agenda</h2><div class="row" style="margin:0;gap:6px"><button type="button" class="btn ghost sm" data-sem="-7" aria-label="Semana anterior"><i class="fas fa-chevron-left"></i> Anterior</button><button type="button" class="btn ghost sm" data-sem="0">Hoje</button><button type="button" class="btn ghost sm" data-sem="7" aria-label="Próxima semana">Próxima <i class="fas fa-chevron-right"></i></button></div></div>
<p class="lead" style="margin:6px 0 4px"><b>${titulo}</b> · ${naSemana.length} horários nesta semana · no total, ${G.horarios.length} horários (${livres} livres)</p>
<p class="note" style="margin:0 0 10px"><span class="leg livre"></span> Livre <span class="leg ocup"></span> Agendado · Clique num horário para mudar, trocar o avaliador ou remover.</p>
<div class="scroll"><div class="cal" style="grid-template-columns:56px repeat(${cols.length},minmax(110px,1fr))">
<div class="cal-h"></div>${cols.map(d => { const n = G.horarios.filter(h => dayKey(h.inicio) === d); return `<div class="cal-h ${d === hoje ? 'hoje' : ''}"><b>${diaSem(d).slice(0, 3)}</b> ${fmt(d).slice(0, 5)}${n.length ? `<br><span class="note">${n.filter(h => !h.candidato_id).length}/${n.length} livres</span>` : ''}</div>` }).join('')}
${linhas.map(m => `<div class="cal-t">${m % 60 === 0 ? hhmm(m) : ''}</div>${cols.map(d => { const hs = G.horarios.filter(h => dayKey(h.inicio) === d && minOf(h.inicio) >= m && minOf(h.inicio) < m + 30); return `<div class="cal-c ${m % 60 === 0 ? 'hr' : ''}">${hs.map(h => { const who = G.cands.find(x => x.id === h.candidato_id); return `<button type="button" class="ev ${who ? 'ocup' : 'livre'} ${h.id === G.slotSel ? 'on' : ''}" data-slot="${h.id}"><b>${hourOf(h.inicio)}</b> ${who ? esc(who.nome.split(' ')[0]) : 'Livre'}${h.avaliador_id ? `<small>${esc(nomeAval(h.avaliador_id))}</small>` : ''}</button>` }).join('')}</div>` }).join('')}`).join('')}
</div></div>
${sel ? `<div class="ed" id="edSlot"><h3 style="margin-top:0">${esc(diaSem(dayKey(sel.inicio)))}, ${fmt(dayKey(sel.inicio))} às ${hourOf(sel.inicio)} · ${selWho ? 'agendado: ' + esc(selWho.nome) : 'livre'}</h3>
<div class="grid"><label>Data<input type="date" id="eDia" value="${dayKey(sel.inicio)}"></label><label>Hora<input type="time" id="eHora" value="${hourOf(sel.inicio)}"></label><label class="full">Avaliador<select id="eAval">${optAval(sel.avaliador_id, 'Sem avaliador')}</select></label></div>
<div class="row"><button type="button" class="btn" id="eSalvar"><i class="fas fa-floppy-disk"></i> Salvar alteração</button>${selWho ? `<button type="button" class="btn ghost" id="eLiberar"><i class="fas fa-user-xmark"></i> Liberar (o candidato escolhe outro)</button>${isMaster() ? `<button type="button" class="btn ghost xdel" data-xcand="${selWho.id}"><i class="fas fa-trash"></i> Excluir candidato</button>` : ''}` : '<button type="button" class="btn ghost" id="eRemover"><i class="fas fa-trash"></i> Remover horário</button>'}<button type="button" class="btn ghost" id="eFechar">Fechar</button></div></div>` : ''}
${naSemana.length ? '' : '<p class="note" style="margin-top:10px">Nenhum horário nesta semana. Use "Anterior" e "Próxima" ou disponibilize horários acima.</p>'}</section>`
}
function novaTurmaCard() {
  return `<section class="card"><h2>Nova turma</h2><form id="fNT" class="grid"><label>Nome<input type="text" id="ntNome" placeholder="Ex.: Turma 02/2027" required></label><label>Local<input type="text" id="ntLocal" placeholder="Ex.: Brasília/DF"></label>
<label>Forma de execução<select id="ntForma"><option>Presencial</option><option>Presencial mediada por tecnologia</option></select></label><label>Vagas<input type="number" id="ntVag" min="1" max="25" value="25"></label>
<label>Início<input type="date" id="ntIni" required></label><label>Fim<input type="date" id="ntFim" required></label><label>Inscrições até<input type="date" id="ntPra" required></label>
<label class="checks" style="align-self:end"><input type="checkbox" id="ntAtiva" checked> Aparece na lista de turmas abertas</label>
<div class="full row"><button class="btn red">Criar turma</button><span class="note">Depois de criar, inclua as instituições e os horários da turma.</span></div></form></section>`
}
function bindNovaTurma() {
  const f = $('#fNT'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const row = { nome: $('#ntNome').value.trim(), local: $('#ntLocal').value.trim() || null, forma: $('#ntForma').value, vagas: Math.min(25, +$('#ntVag').value || 25), inicio: $('#ntIni').value, fim: $('#ntFim').value, inscricoes_ate: $('#ntPra').value, ativa: $('#ntAtiva').checked };
    try { const d = await run(async () => must(await sb.from('turmas').insert(row).select().single()), 'Turma criada. Agora inclua as instituições dela.'); G.novaAberta = false; G.aba = 'turma'; await escolher(d.id); $('#editT')?.scrollIntoView({ behavior: 'smooth' }) } catch (err) { }
  };
}
function bindEquipe(c) {
  const st = $('#selTurma'); if (st) st.onchange = () => { G.sel = null; escolher(st.value) };
  const nt = $('#novaT'); if (nt) nt.onclick = () => { G.aba = 'turma'; G.novaAberta = true; render(); $('#novaBox2')?.scrollIntoView({ behavior: 'smooth' }) };
  const nt2 = $('#novaT2'); if (nt2) nt2.onclick = () => { G.novaAberta = !G.novaAberta; $('#novaBox2').hidden = !G.novaAberta; if (G.novaAberta) $('#ntNome').focus() };
  $$('[data-edt]').forEach(b => b.onclick = async () => { await escolher(b.dataset.edt); $('#editT')?.scrollIntoView({ behavior: 'smooth' }) });
  $$('[data-tog]').forEach(b => b.onclick = async () => { const x = G.turmas.find(t => t.id === b.dataset.tog); try { await run(async () => must(await sb.from('turmas').update({ ativa: !x.ativa }).eq('id', x.id)), x.ativa ? 'Turma fechada: saiu da lista de turmas abertas.' : 'Turma aberta: aparece na lista.') } catch (e) { } await loadBase(); await loadEquipe(); render() });
  $$('[data-del]').forEach(b => b.onclick = async () => {
    const x = G.turmas.find(t => t.id === b.dataset.del), n = (G.contagem || {})[x.id] || 0, nm = (G.contMat || {})[x.id] || 0;
    const aviso = `Excluir a ${x.nome}? ${n ? `Os ${n} inscrito(s), com documentos, testes e entrevistas, ` : 'Os dados da turma, '}os horários, as instituições, o QTS e os instrutores serão apagados${nm ? `, inclusive os ${nm} aluno(s) MATRICULADO(S), com frequência, notas, conduta e recursos` : ''}. Não dá para desfazer.`;
    let motivo = null;
    if (nm) { motivo = prompt(aviso + '\n\nMotivo (fica na auditoria):', ''); if (motivo === null) return; if (!motivo.trim()) { toast('Informe o motivo para excluir.', 'err'); return } }
    else if (!confirm(aviso)) return;
    try { const arq = await run(async () => must(await sb.rpc('excluir_turma', { p_turma: x.id, p_motivo: motivo && motivo.trim() })), 'Turma excluída.'); await apagaArqs(arq) } catch (e) { return }
    if (G.turma?.id === x.id) G.turma = null; await loadBase(); await escolher(G.turma?.id || null) });
  $$('[data-xcand]').forEach(b => b.onclick = e => { e.stopPropagation(); excluirCand(b.dataset.xcand) });
  ($('#zerarT') || {}).onclick = async () => {
    const t = G.turma, n = (G.contagem || {})[t.id] || 0, nm = (G.contMat || {})[t.id] || 0;
    const motivo = prompt(`ZERAR a ${t.nome}?\n\nApaga ${n} inscrito(s)${nm ? ` e ${nm} aluno(s) matriculado(s)` : ''}, com documentos, testes, entrevistas, frequência, notas, conduta e recursos, além da agenda de entrevistas, dos relatórios e da avaliação de reação. Ficam os dados da turma, as instituições, o teste (áudio e gabarito), o QTS e os instrutores. Não dá para desfazer.\n\nPara confirmar, escreva o motivo (fica na auditoria):`, '');
    if (motivo === null) return; if (!motivo.trim()) { toast('Informe o motivo.', 'err'); return }
    if (!confirm(`Última confirmação: zerar a ${t.nome}?`)) return;
    try { const arq = await run(async () => must(await sb.rpc('zerar_turma', { p_turma: t.id, p_motivo: motivo.trim() })), 'Turma zerada.'); await apagaArqs(arq) } catch (e) { return }
    G.sel = null; G.slotSel = null; await loadBase(); await reload() };
  bindNovaTurma();
  $$('[data-nt]').forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const c = G.cands.find(x => x.id === b.dataset.nt);
    const motivo = prompt(`Liberar a ${tentDe(c.id).length + 2}ª tentativa do teste para ${c.nome}?\n\nAs respostas e notas atuais vão para o histórico, o teste recomeça do zero e a pré-qualificação volta para "Aguardando". Avise o candidato.\n\nMotivo (registro interno, ex.: recurso deferido, processo SEI nº ...):`, '');
    if (motivo === null) return;
    try { await run(async () => must(await sb.rpc('nova_tentativa', { p_cand: c.id, p_motivo: motivo.trim() || null })), 'Nova tentativa liberada. Avise o candidato.') } catch (err) { }
    await reload();
  });
  $$('tr[data-id]').forEach(tr => { tr.onclick = () => { G.sel = tr.dataset.id; render() }; tr.onkeydown = e => { if (e.key === 'Enter') tr.onclick() } });
  const upd = async (fn, msg) => { try { await run(fn, msg) } catch (e) { } await reload() };
  ($('#atu') || {}).onclick = () => reload().then(() => toast('Dados atualizados.'));
  if (isCis()) {
    bindUsuarios(); bindSelec(); bindQts(); bindInstr();
  }
  bindFreq(); bindNotas(); bindConduta(); bindRecursos(); bindEncerr(); bindRelForms();
  if (isCis()) {
    ($('#pub') || {}).onclick = () => upd(async () => must(await sb.from('turmas').update({ resultado_publicado: !G.turma.resultado_publicado }).eq('id', G.turma.id)), G.turma.resultado_publicado ? 'Publicação desfeita.' : 'Resultado publicado.');
    ($('#exp') || {}).onclick = exportar;
    ($('#fT') || {}).onsubmit = e => { e.preventDefault(); upd(async () => must(await sb.from('turmas').update({ nome: $('#tNome').value.trim(), local: $('#tLocal').value.trim() || null, observacao: $('#tObs').value.trim() || null, ativa: $('#tAtiva').checked, forma: $('#tForma').value, inicio: $('#tIni').value, fim: $('#tFim').value, vagas: Math.min(25, +$('#tVag').value || 25), inscricoes_ate: $('#tPra').value }).eq('id', G.turma.id)), 'Turma salva.').then(loadBase).then(render) };
    $$('[data-rm]').forEach(b => b.onclick = () => {
      const n = +b.dataset.rmc;
      if (!confirm(n ? `${b.dataset.rmn} tem ${n} inscrito(s) nesta turma. Remover tira a instituição só da lista de novas inscrições; as inscrições feitas continuam. Remover?` : `Remover ${b.dataset.rmn} da lista desta turma?`)) return;
      upd(async () => must(await sb.from('instituicoes').delete().eq('id', b.dataset.rm)), 'Instituição removida.').then(loadBase).then(render);
    });
    const ib = $('#iBusca'); if (ib) ib.oninput = () => { const q = normInst(ib.value); $$('tr[data-inst]').forEach(tr => tr.hidden = !!q && !tr.dataset.inst.includes(q)) };
    const incluiInst = async nomes => {
      const ja = new Set(G.inst.map(i => normInst(i.nome))), vistos = new Set();
      const novas = nomes.map(v => v.replace(/\s+/g, ' ').trim()).filter(v => v && !ja.has(normInst(v)) && !vistos.has(normInst(v)) && vistos.add(normInst(v)));
      if (!novas.length) { toast('Essas instituições já estão na lista.', true); return false }
      await upd(async () => must(await sb.from('instituicoes').insert(novas.map(nome => ({ turma_id: G.turma.id, nome })))), `${novas.length} instituição(ões) incluída(s).`);
      await loadBase(); render(); return true;
    };
    const ic = $('#iCopia'); if (ic) ic.onchange = async () => { const id = ic.value; if (!id) return; const nomes = (G.instTodas || []).filter(i => i.turma_id === id).map(i => i.nome); const x = G.turmas.find(t => t.id === id); if (!confirm(`Incluir nesta turma as ${nomes.length} instituições da ${x.nome}? As que já estão aqui não se repetem.`)) { ic.value = ''; return } await incluiInst(nomes) };
    ($('#fI') || {}).onsubmit = async e => { e.preventDefault(); const v = $('#novaInst').value; if (!v.trim()) return; await incluiInst(v.split(/\n|;/)) };
    $$('[data-rmslot]').forEach(b => b.onclick = () => upd(async () => must(await sb.from('horarios').delete().eq('id', b.dataset.rmslot).is('candidato_id', null)), 'Horário removido.'));
    const prev = () => { const a = $('#sIni')?.value, b = $('#sFim')?.value, iv = +($('#sInt')?.value || 30); if (!a || !b) return; const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }; const n = Math.max(0, Math.floor((toM(b) - toM(a)) / iv)); $('#sPrev').textContent = n ? `Vai gerar ${n} horário(s).` : 'Confira o período.' };
    ['#sIni', '#sFim', '#sInt'].forEach(k => { const el = $(k); if (el) el.oninput = el.onchange = prev }); prev();
    $$('[data-sem]').forEach(b => b.onclick = () => { const n = +b.dataset.sem; G.semana = n ? addDias(G.semana, n) : segunda(new Date().toLocaleDateString('en-CA', { timeZone: TZ })); G.slotSel = null; render() });
    $$('[data-slot]').forEach(b => b.onclick = () => { G.slotSel = b.dataset.slot; render(); $('#edSlot')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) });
    ($('#eFechar') || {}).onclick = () => { G.slotSel = null; render() };
    ($('#eSalvar') || {}).onclick = () => {
      const h = G.horarios.find(x => x.id === G.slotSel), d = $('#eDia').value, hr = $('#eHora').value; if (!d || !hr) return;
      const mudouHora = d !== dayKey(h.inicio) || hr !== hourOf(h.inicio);
      if (mudouHora && h.candidato_id && !confirm('Este horário já foi escolhido por um candidato. Mudar a data ou a hora? Avise o candidato.')) return;
      G.semana = segunda(d);
      upd(async () => must(await sb.from('horarios').update({ inicio: `${d}T${hr}:00-03:00`, avaliador_id: $('#eAval').value || null }).eq('id', h.id)), 'Horário atualizado.');
    };
    ($('#eLiberar') || {}).onclick = () => { if (!confirm('Liberar este horário? O candidato perde o agendamento e terá de escolher outro.')) return; upd(async () => must(await sb.from('horarios').update({ candidato_id: null }).eq('id', G.slotSel)), 'Horário liberado.') };
    ($('#eRemover') || {}).onclick = () => { const id = G.slotSel; G.slotSel = null; upd(async () => must(await sb.from('horarios').delete().eq('id', id).is('candidato_id', null)), 'Horário removido.') };
    $$('[data-aval]').forEach(s => s.onchange = () => upd(async () => must(await sb.from('horarios').update({ avaliador_id: s.value || null }).eq('id', s.dataset.aval)), 'Avaliador definido.'));
    ($('#fS') || {}).onsubmit = e => {
      e.preventDefault(); const d = $('#sDia').value, a = $('#sIni').value, b = $('#sFim').value, iv = +$('#sInt').value, av = $('#sAval').value || null; if (!d || !a || !b) return;
      const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }; const rows = [];
      if (toM(b) <= toM(a)) { toast('O fim do período tem de ser depois do início.', true); return }
      for (let t = toM(a); t + iv <= toM(b); t += iv) rows.push({ turma_id: G.turma.id, inicio: `${d}T${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:00-03:00`, avaliador_id: av });
      if (!rows.length) { toast('Confira a faixa de horário.', true); return }
      G.semana = segunda(d); G.slotSel = null;
      upd(async () => must(await sb.from('horarios').upsert(rows, { onConflict: 'turma_id,inicio', ignoreDuplicates: true })), `${rows.length} horário(s) disponibilizado(s). Veja na agenda abaixo.`);
    };
    ($('#ouvir') || {}).onclick = async () => { try { const src = await run(audioSrc); const a = new Audio(src); stopAll(); curAudio = a; await a.play(); toast('Tocando o áudio em uso.') } catch (e) { } };
    const ap = $('#audPadrao'); if (ap) ap.onclick = () => { if (!confirm(`A ${G.turma.nome} vai voltar a usar o áudio padrão. Confira também o gabarito.`)) return; upd(async () => must(await sb.from('turmas').update({ audio: null }).eq('id', G.turma.id)), 'Turma de volta ao áudio padrão.').then(loadBase).then(render) };
    const gp = $('#gabPadrao'); if (gp) gp.onclick = () => { if (!confirm(`A ${G.turma.nome} vai voltar a usar o gabarito padrão da parte A. Continuar?`)) return; upd(async () => must(await sb.from('gabarito_turma').delete().eq('turma_id', G.turma.id)), 'Turma de volta ao gabarito padrão.') };
    ($('#audioFile') || {}).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      if (!/\.mp3$/i.test(f.name) && f.type !== 'audio/mpeg') { toast('Envie um arquivo MP3.', true); return }
      if (f.size > 15 * 1024 * 1024) { toast('Arquivo maior que 15 MB.', true); return }
      const seg = await new Promise(r => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => { r(Math.round(a.duration)); URL.revokeObjectURL(a.src) }; a.onerror = () => r(null); a.src = URL.createObjectURL(f) });
      if (!seg) { toast('Não consegui ler a duração do MP3. Confira o arquivo.', true); return }
      const caminho = `parte-a-${Date.now()}.mp3`;
      await upd(async () => { must(await sb.storage.from('audios').upload(caminho, f, { contentType: 'audio/mpeg' })); must(await sb.from('turmas').update({ audio: { caminho, segundos: seg, nome: f.name, enviado_em: new Date().toISOString() } }).eq('id', G.turma.id)) }, `Áudio enviado (${mmss(seg)}). Agora confira o gabarito.`);
      await loadBase(); render();
    };
    ($('#fGab') || {}).onsubmit = e => {
      e.preventDefault();
      const el = Array.from({ length: 12 }, (_, i) => i).map(i => $(`[data-gel="${i}"]`).value.trim()).filter(Boolean);
      if (!el.length) { toast('Informe ao menos um elemento da narrativa.', true); return }
      const rows = [{ chave: 'a_natureza', valor: [$('#gNat').value] }, { chave: 'a_checks', valor: CHKS.map((_, i) => $(`[data-gchk="${i}"]`).checked ? 1 : 0) }, { chave: 'a_elementos', valor: el }];
      upd(async () => must(await sb.from('gabarito_turma').upsert(rows.map(r => ({ ...r, turma_id: G.turma.id })))), `Gabarito da parte A salvo para a ${G.turma.nome}.`);
    };
  }
  if (!c) return;
  if (isCis()) {
    $$('[data-open]').forEach(a => a.onclick = async e => { e.preventDefault(); try { const d = await run(async () => must(await sb.storage.from('documentos').createSignedUrl(a.dataset.open, 300))); window.open(d.signedUrl, '_blank', 'noopener') } catch (err) { } });
    $$('[data-conf]').forEach(x => x.onchange = () => upd(async () => must(await sb.from('conferencias').upsert({ candidato_id: c.id, requisito: x.dataset.conf, conferido: x.checked, por: G.user.id, em: new Date().toISOString() })), 'Conferência salva.'));
    const saveA = () => { const ok = (G.gab.a_elementos || []).map((_, i) => $(`[data-el="${i}"]`)?.checked ? 1 : 0); const ds = Math.max(0, +($('#aDesc')?.value) || 0); return upd(async () => must(await sb.from('testes').update({ a_elementos: ok, a_desconto: ds }).eq('candidato_id', c.id)), 'Correção salva.') };
    $$('[data-el]').forEach(x => x.onchange = saveA);
    const ad = $('#aDesc'); if (ad) ad.onchange = saveA;
    $$('[data-pre]').forEach(b => b.onclick = () => upd(async () => must(await sb.from('candidatos').update({ pre_status: b.dataset.pre, pre_motivo: $('#motivo').value.trim() || null }).eq('id', c.id)), 'Pré-qualificação salva.'));
    ($('#ntLib') || {}).onclick = () => { if (!confirm(`Liberar nova tentativa do teste para ${c.nome}? As respostas e notas atuais vão para o histórico e o teste recomeça do zero.`)) return; upd(async () => must(await sb.rpc('nova_tentativa', { p_cand: c.id, p_motivo: $('#ntMotivo').value.trim() || null })), 'Nova tentativa liberada. Avise o candidato.') };
    bindRecSel(c);
    ($('#motivo') || {}).onchange = e => upd(async () => must(await sb.from('candidatos').update({ pre_motivo: e.target.value.trim() || null }).eq('id', c.id)), 'Motivo salvo.');
  }
  const saveF = () => { const niveis = {}, just = {}; DIMS.forEach(d => { niveis[d.k] = $(`[data-dim="${d.k}"]`)?.value ?? ''; just[d.k] = $(`[data-j="${d.k}"]`)?.value.trim() ?? '' }); return upd(async () => must(await sb.from('entrevistas').upsert({ candidato_id: c.id, niveis, justificativas: just, atualizado_em: new Date().toISOString(), atualizado_por: G.user.id })), 'Ficha salva.') };
  $$('[data-dim]').forEach(s => s.onchange = saveF);
  $$('[data-j]').forEach(s => s.onchange = saveF);
}
/* usuários cadastrados (todas as contas da página) */
const uTipo = u => (u.papeis || []).length ? papeisTxt(u.papeis) : (u.inscricoes || []).length ? 'Candidato' : 'Sem inscrição';
const uTem = (u, t) => t === 'Candidato' || t === 'Sem inscrição' ? uTipo(u) === t : PAPEIS_EQ.some(r => PAPEL_NOME[r] === t && (u.papeis || []).includes(r));
const semAcento = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function usuariosFiltrados() {
  const f = G.uFiltro, q = semAcento(f.q.trim()), qd = f.q.replace(/\D/g, '');
  return G.usuarios.filter(u => (!f.tipo || uTem(u, f.tipo)) && (!f.pend || !u.confirmado_em) &&
    (!q || semAcento([u.nome, u.email, u.instituicao, ...(u.inscricoes || []).map(i => i.turma)].join(' ')).includes(q) || (qd.length >= 3 && String(u.cpf || '').includes(qd))));
}
function usuariosLinhas() {
  const L = usuariosFiltrados();
  $('#uConta') && ($('#uConta').textContent = `Mostrando ${L.length} de ${G.usuarios.length}`);
  return L.length ? L.map(u => `<tr><td><b>${esc(u.nome || '—')}</b><br><span class="note">${esc(u.email)}</span>${u.cpf ? `<br><span class="note">CPF ${esc(cpfFmt(u.cpf))}</span>` : ''}</td>
<td>${esc(uTipo(u))}${u.instituicao ? `<br><span class="note">${esc(u.instituicao)}</span>` : ''}</td>
<td>${(u.inscricoes || []).map(i => `<div class="uinsc"><button type="button" class="linkbtn" data-ir="${esc(i.turma_id)}" data-cand="${esc(i.candidato_id)}" title="Abrir na pré-qualificação">${esc(i.turma)}</button> ${pill(i.pre)}</div>`).join('') || '<span class="note">—</span>'}</td>
<td><span class="note">Criada</span> ${esc(fmtDT(u.criado_em))}<br><span class="note">Último acesso</span> ${u.ultimo_acesso ? esc(fmtDT(u.ultimo_acesso)) : '<span class="note">nunca entrou</span>'}</td>
<td>${u.confirmado_em ? pill('apto', 'Confirmado') : `${pill('pendencia', 'Não confirmado')}<br><button type="button" class="btn ghost mini" data-confirma="${esc(u.user_id)}" title="Use quando o link de confirmação venceu ou não chegou"><i class="fas fa-check"></i> Confirmar e-mail</button>`}</td>
<td><div class="upapeis" role="group" aria-label="Papéis de ${esc(u.nome || u.email)}">${PAPEIS_EQ.map(r => { const eu = u.user_id === G.user.id, trava = (r === 'cis' || r === 'master') && eu && (u.papeis || []).includes(r) || r === 'master' && !isMaster(); if (r === 'master' && !isMaster() && !(u.papeis || []).includes('master')) return ''; return `<label class="${trava ? 'trava' : ''}" ${trava ? `title="${r === 'master' && !eu ? 'Só o administrador master muda este papel' : 'Você não pode tirar o próprio papel'}"` : ''}><input type="checkbox" data-papel="${r}" data-uid="${esc(u.user_id)}" ${(u.papeis || []).includes(r) ? 'checked' : ''} ${trava ? 'disabled' : ''}> ${PAPEL_NOME[r]}</label>` }).join('')}</div></td></tr>`).join('')
    : '<tr><td colspan="6" class="note">Nenhum usuário com esses filtros.</td></tr>';
}
function usuariosCard() {
  const U = G.usuarios, f = G.uFiltro, n = t => U.filter(u => uTem(u, t)).length;
  return `<section class="card"><h2>Usuários e equipe</h2><p class="lead">Todas as contas criadas na página, de todas as turmas: ${U.length} no total · ${n('Candidato')} candidatos · ${n('Sem inscrição')} sem inscrição · ${U.filter(u => (u.papeis || []).length).length} da equipe · ${U.filter(u => !u.confirmado_em).length} com e-mail não confirmado. Clique no nome da turma para abrir a inscrição na pré-qualificação.</p>
<p class="note"><i class="fas fa-users-gear"></i> Na coluna <b>Papéis na equipe</b>, marque um ou mais papéis de cada pessoa: CIS/Sinesp, avaliador, coordenador e docente (a mesma pessoa pode acumular). Aluno não é papel: quem é matriculado numa turma vira aluno, e quem é da equipe vê a área do aluno pelo botão "Entrar como aluno". O avaliador só vê as entrevistas dos horários atribuídos a ele; coordenador e docente só veem as turmas em que forem designados na aba Instrutores. Para incluir alguém, peça que a pessoa crie a conta na página: ela aparece aqui.</p>
<div class="row" style="align-items:end"><label style="flex:2 1 260px">Buscar<input type="search" id="uBusca" value="${esc(f.q)}" placeholder="Nome, e-mail, CPF, instituição ou turma"></label>
<label style="flex:1 1 180px">Tipo<select id="uTipo">${['', 'Candidato', 'Sem inscrição', 'CIS/Sinesp', 'Avaliador', 'Coordenador', 'Docente'].map(t => `<option value="${t}" ${f.tipo === t ? 'selected' : ''}>${t || 'Todos'}</option>`).join('')}</select></label>
<label class="checks" style="flex:1 1 200px"><input type="checkbox" id="uPend" ${f.pend ? 'checked' : ''}> Só e-mail não confirmado</label>
<button type="button" class="btn ghost" id="uExp"><i class="fas fa-file-csv"></i> Exportar planilha</button></div>
${G.uErro ? `<p class="pill no">Não foi possível carregar os usuários: ${esc(G.uErro)}</p>` : ''}<p class="note" id="uConta"></p>
<div class="scroll"><table><thead><tr><th>Usuário</th><th>Tipo</th><th>Inscrições e pré-qualificação</th><th>Conta</th><th>E-mail</th><th>Papéis na equipe</th></tr></thead><tbody id="uBody"></tbody></table></div></section>`;
}
function bindUsuarios() {
  const body = $('#uBody'); if (!body) return;
  const pinta = () => {
    body.innerHTML = usuariosLinhas();
    $$('[data-ir]').forEach(b => b.onclick = async () => { G.aba = 'pre'; G.sel = b.dataset.cand; await escolher(b.dataset.ir) });
    $$('[data-confirma]').forEach(b => b.onclick = async () => {
      const u = G.usuarios.find(x => x.user_id === b.dataset.confirma); if (!u) return;
      if (!confirm(`Confirmar o e-mail ${u.email}? Faça isso só se tiver certeza de que o endereço é da pessoa (por exemplo, ela pediu pelo e-mail institucional ou pelo ofício). Depois ela entra com a senha que já criou.`)) return;
      b.disabled = true;
      try { const em = await run(async () => must(await sb.rpc('confirmar_email', { p_user: u.user_id })), `E-mail ${u.email} confirmado.`); u.confirmado_em = em || new Date().toISOString() } catch (e) { b.disabled = false; return }
      pinta() });
    $$('[data-papel]').forEach(cb => cb.onchange = async () => {
      const u = G.usuarios.find(x => x.user_id === cb.dataset.uid);
      const novos = PAPEIS_EQ.filter(r => r === cb.dataset.papel ? cb.checked : (u.papeis || []).includes(r) || r === 'cis' && cb.dataset.papel === 'master' && cb.checked), quem = u.nome || u.email;
      const aviso = !novos.length ? `Tirar ${quem} da equipe? A pessoa volta a ver só a área do candidato.`
        : !(u.papeis || []).length && (u.inscricoes || []).length ? `${quem} tem inscrição como candidato. Na equipe, passa a ver a área da equipe (e a do candidato pelo botão "Entrar como aluno"). Continuar?`
        : cb.checked && cb.dataset.papel === 'master' ? `Dar a ${quem} o papel de Administrador master? A pessoa poderá excluir turmas com alunos, excluir candidatos e alunos e zerar turmas (e ganha também o papel CIS/Sinesp).` : cb.checked ? `Dar a ${quem} o papel de ${PAPEL_NOME[cb.dataset.papel]}?` : `Tirar de ${quem} o papel de ${PAPEL_NOME[cb.dataset.papel]}?`;
      if (!confirm(aviso)) { cb.checked = !cb.checked; return }
      try { await run(async () => must(await sb.rpc('definir_perfil', { p_email: u.email, p_papeis: novos, p_nome: u.nome || null })), 'Papéis atualizados.') } catch (e) { cb.checked = !cb.checked; return }
      await loadEquipe(); render();
    });
  };
  $('#uBusca').oninput = e => { G.uFiltro.q = e.target.value; pinta() };
  $('#uTipo').onchange = e => { G.uFiltro.tipo = e.target.value; pinta() };
  $('#uPend').onchange = e => { G.uFiltro.pend = e.target.checked; pinta() };
  $('#uExp').onclick = () => {
    const cols = [['Nome', u => u.nome], ['E-mail', u => u.email], ['CPF', u => u.cpf ? cpfFmt(u.cpf) : ''], ['Tipo', uTipo], ['Instituição', u => u.instituicao],
      ['Inscrições', u => (u.inscricoes || []).map(i => `${i.turma} (${({ apto: 'Apto', inapto: 'Inapto', pendencia: 'Pendência' }[i.pre] || 'Aguardando')})`).join('; ')],
      ['Conta criada', u => fmtDT(u.criado_em)], ['Último acesso', u => fmtDT(u.ultimo_acesso)], ['E-mail confirmado', u => u.confirmado_em ? 'Sim' : 'Não']];
    const csv = [cols.map(c => c[0]).join(';'), ...usuariosFiltrados().map(u => cols.map(([, fn]) => '"' + String(fn(u) ?? '').replace(/"/g, '""') + '"').join(';'))].join('\r\n');
    download(`CISCAD_usuarios_${new Date().toLocaleDateString('en-CA', { timeZone: TZ })}.csv`, '\ufeff' + csv, 'text/csv');
  };
  pinta();
}
/* QTS da turma (editável; parte do QTS sugerido do PPC) */
const DIAS_SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function qtsCard() {
  const t = G.turma, dias = diasUteis(t.inicio, t.fim), Q = G.qtsEd.q, nD = dias.length;
  while (Q.dias.length < nD) Q.dias.push([]);
  const carga = cargaQts(Q, nD), total = Object.values(carga).reduce((a, b) => a + b, 0), prev = DISC.reduce((a, d) => a + d.h, 0);
  const cel = (k, n) => { const c = Q.dias[n]?.[k] || null; return `<td class="qc ${c?.d ? 'q' + c.d : ''} ${c?.a && c.a !== 'Aula' ? 'qa' : ''}"><select data-qd="${n}" data-qk="${k}" aria-label="Disciplina, dia ${n + 1}, ${Q.horarios[k].i}"><option value="">—</option>${DISC.map(d => `<option value="${d.c}" ${c?.d === d.c ? 'selected' : ''}>${esc(discNome(d.c))}</option>`).join('')}</select>${c?.d ? `<select data-qa="${n}" data-qk="${k}" aria-label="Atividade">${ATIV.map(a => `<option ${c.a === a ? 'selected' : ''}>${a}</option>`).join('')}</select>` : ''}</td>` };
  return `<section class="card"><h2>QTS da ${esc(t.nome)}</h2>
<p class="lead">Quadro de trabalho semanal. Começa pelo QTS sugerido do PPC e pode ser ajustado nesta turma, preservando a carga horária de cada componente. Cada linha de aula vale 1 hora-aula de 60 min. As colunas são os dias úteis da turma; as linhas de intervalo e almoço não contam horas.</p>
<p>${G.curso?.qts ? pill('apto', 'QTS próprio desta turma') : pill('', 'QTS sugerido do PPC, ainda não salvo nesta turma')} ${G.qtsEd.sujo ? '<span class="pill wait">Alterações não salvas</span>' : ''}</p>
${Q.dias.slice(nD).some(col => col.some(c => c?.d)) ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> O QTS tem aulas em ${Q.dias.length} dias, mas a turma tem ${nD} dia(s) úteis (${fmt(t.inicio)} a ${fmt(t.fim)}). As aulas depois do dia ${nD} não aparecem nem contam horas.</p>` : ''}
<div class="scroll"><table class="qts"><thead><tr><th>Horário</th>${dias.map((d, n) => `<th>Dia ${n + 1}<br><span class="note">${DIAS_SEM[new Date(d + 'T12:00:00Z').getUTCDay()]} ${fmt(d).slice(0, 5)}</span></th>`).join('')}<th></th></tr></thead><tbody>
${Q.horarios.map((h, k) => `<tr class="${h.p ? 'qp' : ''}"><td class="qh"><input type="text" inputmode="numeric" maxlength="5" value="${esc(h.i)}" data-hi="${k}" aria-label="Início (HH:MM)"> <input type="text" inputmode="numeric" maxlength="5" value="${esc(h.f)}" data-hf="${k}" aria-label="Fim (HH:MM)"></td>
${h.p ? `<td colspan="${nD}" class="qpl"><input type="text" value="${esc(h.p)}" data-hp="${k}" aria-label="Nome da pausa"></td>` : dias.map((_, n) => cel(k, n)).join('')}
<td class="qx"><button type="button" class="btn ghost mini" data-hdel="${k}" title="Remover esta linha" aria-label="Remover linha"><i class="fas fa-trash"></i></button></td></tr>`).join('')}
</tbody></table></div>
<div class="row"><button type="button" class="btn ghost" data-hadd="aula"><i class="fas fa-plus"></i> Linha de aula</button><button type="button" class="btn ghost" data-hadd="pausa"><i class="fas fa-mug-hot"></i> Intervalo ou almoço</button></div>
<h3>Carga horária no QTS</h3>
<div class="scroll"><table><thead><tr><th>Componente</th><th class="n">No QTS</th><th class="n">Previsto no PPC</th><th></th></tr></thead><tbody>
${DISC.map(d => `<tr><td>${esc(discNome(d.c))}</td><td class="n">${carga[d.c]} h</td><td class="n">${d.h} h</td><td>${carga[d.c] === d.h ? pill('apto', 'Confere') : pill(carga[d.c] < d.h ? 'pendencia' : 'inapto', carga[d.c] < d.h ? `Faltam ${d.h - carga[d.c]} h` : `Sobram ${carga[d.c] - d.h} h`)}</td></tr>`).join('')}
<tr><td><b>Total</b></td><td class="n"><b>${total} h</b></td><td class="n"><b>${prev} h</b></td><td>${total === prev ? pill('apto', 'Confere') : pill('pendencia', 'Diferente do PPC')}</td></tr></tbody></table></div>
<div class="row"><button type="button" class="btn red" id="qSalvar"><i class="fas fa-floppy-disk"></i> Salvar QTS desta turma</button>${G.qtsEd.sujo ? '<button type="button" class="btn ghost" id="qDesc">Descartar alterações</button>' : ''}<button type="button" class="btn ghost" id="qPadrao"><i class="fas fa-rotate-left"></i> Recomeçar do QTS sugerido</button><button type="button" class="btn ghost" id="qXlsx"><i class="fas fa-file-excel"></i> Baixar QTS (.xlsx)</button></div></section>`;
}
function bindQts() {
  if (!$('table.qts')) return;
  const Q = () => G.qtsEd.q, mudou = (rerender) => { G.qtsEd.sujo = true; if (rerender) render() };
  const ordenar = () => { const Qq = Q(), idx = Qq.horarios.map((h, k) => k).sort((a, b) => Qq.horarios[a].i.localeCompare(Qq.horarios[b].i)); Qq.horarios = idx.map(k => Qq.horarios[k]); Qq.dias = Qq.dias.map(col => idx.map(k => col[k] || null)) };
  $$('[data-qd]').forEach(sel => sel.onchange = () => { const n = +sel.dataset.qd, k = +sel.dataset.qk, col = Q().dias[n] = Q().dias[n] || []; col[k] = sel.value ? { d: sel.value, a: col[k]?.a || 'Aula' } : null; mudou(true) });
  $$('[data-qa]').forEach(sel => sel.onchange = () => { const c = Q().dias[+sel.dataset.qa][+sel.dataset.qk]; c.a = sel.value; mudou(true) });
  // horário digitado como 8, 8:00, 0800 ou 08h00 vira 08:00; inválido volta ao anterior
  const hora = v => { const d = String(v).replace(/\D/g, ''); if (!d) return null; const [h, m] = d.length <= 2 ? [+d, 0] : [+d.slice(0, d.length - 2), +d.slice(-2)]; return h < 24 && m < 60 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : null };
  $$('[data-hi]').forEach(inp => inp.onchange = () => { const v = hora(inp.value), H = Q().horarios[+inp.dataset.hi]; if (!v) { inp.value = H.i; toast('Horário inválido. Use HH:MM, por exemplo 08:00.', true); return } H.i = v; ordenar(); mudou(true) });
  $$('[data-hf]').forEach(inp => inp.onchange = () => { const v = hora(inp.value), H = Q().horarios[+inp.dataset.hf]; if (!v) { inp.value = H.f; toast('Horário inválido. Use HH:MM, por exemplo 09:00.', true); return } H.f = inp.value = v; mudou(false) });
  $$('[data-hp]').forEach(inp => inp.onchange = () => { Q().horarios[+inp.dataset.hp].p = inp.value.trim() || 'Intervalo'; mudou(false) });
  $$('[data-hdel]').forEach(b => b.onclick = () => { const k = +b.dataset.hdel, Qq = Q(); if (!Qq.horarios[k].p && Qq.dias.some(col => col[k]?.d) && !confirm('Esta linha tem aulas. Remover mesmo assim?')) return; Qq.horarios.splice(k, 1); Qq.dias.forEach(col => col.splice(k, 1)); mudou(true) });
  $$('[data-hadd]').forEach(b => b.onclick = () => { const Qq = Q(), ult = Qq.horarios[Qq.horarios.length - 1]?.f || '08:00'; const [h, m] = ult.split(':').map(Number), fim = `${String(Math.min(23, h + (b.dataset.hadd === 'aula' ? 1 : 0))).padStart(2, '0')}:${String(b.dataset.hadd === 'aula' ? m : Math.min(59, m + 15)).padStart(2, '0')}`; Qq.horarios.push(b.dataset.hadd === 'aula' ? { i: ult, f: fim } : { i: ult, f: fim, p: 'Intervalo' }); Qq.dias.forEach(col => col.push(null)); mudou(true) });
  $('#qSalvar').onclick = async () => { try { await run(async () => must(await sb.from('turma_curso').upsert({ turma_id: G.turma.id, qts: Q(), atualizado_em: new Date().toISOString() })), 'QTS salvo para a ' + G.turma.nome + '.'); G.qtsEd.sujo = false } catch (e) { return } await reload() };
  ($('#qDesc') || {}).onclick = () => { G.qtsEd = { turma: G.turma.id, sujo: false, q: JSON.parse(JSON.stringify(G.qts)) }; render() };
  $('#qPadrao').onclick = () => { if (!confirm('Trocar o quadro pelo QTS sugerido do PPC? As alterações só valem depois de salvar.')) return; G.qtsEd = { turma: G.turma.id, sujo: true, q: qtsPadrao() }; render() };
  $('#qXlsx').onclick = async () => {
    try {
      const ExcelJS = await carregaExcelJS(), t = G.turma, dias = diasUteis(t.inicio, t.fim), Qq = Q();
      const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('QTS', { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1 } });
      const B = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }, CZ = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } }, AM = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2CC' } };
      ws.columns = [{ width: 14 }, ...dias.map(() => ({ width: 30 }))];
      const tit = (r, v) => { ws.mergeCells(r, 1, r, dias.length + 1); const c = ws.getCell(r, 1); c.value = v; c.font = { bold: true, size: 12 }; c.alignment = { horizontal: 'center' } };
      tit(1, 'QUADRO DE TRABALHO SEMANAL (QTS)'); tit(2, `Curso de Implantação e Sustentação do Sinesp CAD (CISCAD) – ${t.nome}${t.local ? ' – ' + t.local : ''}`);
      const hr = ws.getRow(4); hr.values = ['Horário', ...dias.map((d, n) => `Dia ${n + 1} – ${DIAS_SEM[new Date(d + 'T12:00:00Z').getUTCDay()]} ${fmt(d)}`)];
      hr.eachCell(c => { c.font = { bold: true }; c.fill = CZ; c.border = B; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true } }); hr.height = 30;
      Qq.horarios.forEach((h, k) => {
        const r = ws.getRow(5 + k); r.height = h.p ? 18 : 34;
        r.getCell(1).value = `${h.i}–${h.f}`;
        if (h.p) { ws.mergeCells(5 + k, 2, 5 + k, dias.length + 1); r.getCell(2).value = h.p; r.getCell(2).fill = CZ }
        else dias.forEach((_, n) => { const c = Qq.dias[n]?.[k], cell = r.getCell(n + 2); cell.value = c?.d ? discNome(c.d) + (c.a && c.a !== 'Aula' ? `\n(${c.a.toLowerCase()})` : '') : ''; if (c?.a && c.a !== 'Aula') cell.fill = AM });
        for (let j = 1; j <= dias.length + 1; j++) { const cell = r.getCell(j); cell.border = B; cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; cell.font = { size: 10 } }
      });
      const nota = ws.getCell(6 + Qq.horarios.length, 1); nota.value = 'Hora-aula de 60 minutos. Células destacadas: práticas avaliativas, prática instrucional e provas.'; nota.font = { italic: true, size: 9 };
      download(`CISCAD_${t.nome.replace(/\W+/g, '_')}_QTS.xlsx`, new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    } catch (e) { toast(errMsg(e), true) }
  };
}
/* instrutores da turma: dois docentes por disciplina (PPC), monitor e coordenador */
function instrCard() {
  const D = G.docentes.disc || {}, carga = cargaQts(G.qts, diasUteis(G.turma.inicio, G.turma.fim).length);
  const comPapel = r => (G.equipe || []).filter(p => (p.papeis || []).includes(r)).sort((a, b) => (a.nome || a.email).localeCompare(b.nome || b.email, 'pt-BR'));
  const coords = comPapel('coordenador'), docs = comPapel('docente');
  let semConta = 0;
  const vaga = (key, f, x, contas, rot) => { const v = slot(x), achou = contas.find(p => p.user_id === v.user_id); if (v.nome && !achou) semConta++;
    return `<div class="vaga"><select data-iu="${key}" data-f="${f}" aria-label="${esc(rot)}"><option value="">${contas.length ? 'Escolha' : 'Ninguém com esse papel'}</option>${contas.map(p => `<option value="${p.user_id}" ${v.user_id === p.user_id ? 'selected' : ''}>${esc(p.nome || p.email)}</option>`).join('')}</select>
${v.nome && !achou ? `<span class="note aviso"><i class="fas fa-triangle-exclamation"></i> "${esc(v.nome)}" não está ligado a uma conta${v.user_id ? ' com esse papel' : ''}: escolha na lista</span>` : ''}
<input type="text" data-nome data-i="${key}" data-f="${f}" value="${esc(achou ? v.nome || achou.nome || '' : '')}" placeholder="Nome na lista de presença" aria-label="Nome de ${esc(rot)} na lista de presença" ${achou ? '' : 'disabled'}></div>` };
  const html = `<section class="card"><h2>Instrutores da ${esc(G.turma.nome)}</h2>
<p class="lead">Coordenador do curso e docentes de cada componente nesta turma, conforme o PPC (itens 8.2 e 11.1): a palestra de abertura é conduzida por um docente do curso, e cada disciplina tem dois docentes, um que conduz a aula e outro que acompanha a execução. O curso não prevê monitor.</p>
<p class="note"><i class="fas fa-key"></i> Escolha cada pessoa entre as contas da página que têm o papel <b>Coordenador</b> ou <b>Docente</b> (Configurações gerais › Usuários e equipe). É assim que a página sabe quem coordena esta turma e quem é docente de cada disciplina: o docente lança só as notas da disciplina em que está aqui, e os docentes da 07 lançam também a prova final. O nome ao lado é o que sai na lista de presença (ex.: "Maj BM Fulano de Tal").</p>
${coords.length && docs.length ? '' : `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> ${!coords.length ? 'Nenhuma conta tem o papel de Coordenador. ' : ''}${!docs.length ? 'Nenhuma conta tem o papel de Docente. ' : ''}Dê o papel em Configurações gerais › Usuários e equipe.</p>`}
<form id="fInstr"><div class="vagacoord"><b>Coordenador do curso</b>${vaga('coord', 'c', G.docentes.coordenador, coords, 'Coordenador do curso')}</div>
<div class="scroll" style="margin-top:12px"><table class="instr"><thead><tr><th>Componente</th><th class="n">Carga</th><th>Docente 1</th><th>Docente 2</th></tr></thead><tbody>
${DISC.map(d => { const x = D[d.c] || {}; return `<tr><td><b>${esc(discNome(d.c))}</b>${carga[d.c] ? '' : '<br><span class="note">não está no QTS</span>'}</td><td class="n">${carga[d.c]} h</td>
<td>${vaga(d.c, 'd1', x.d1, docs, d.doc === 1 ? 'Palestrante' : 'Docente 1 de ' + d.n)}</td>
<td>${d.doc === 1 ? '<span class="note">Um docente só</span>' : vaga(d.c, 'd2', x.d2, docs, 'Docente 2 de ' + d.n)}</td></tr>` }).join('')}
</tbody></table></div>
<div class="row"><button class="btn red"><i class="fas fa-floppy-disk"></i> Salvar instrutores</button></div></form></section>`;
  return semConta ? html.replace('<form id="fInstr">', `<p class="warnbox amber"><i class="fas fa-link-slash"></i> ${semConta} vaga(s) têm só o nome digitado, sem conta. Essas pessoas não acessam a página nem lançam notas: escolha cada uma na lista e salve.</p><form id="fInstr">`) : html;
}
function bindInstr() {
  const f = $('#fInstr'); if (!f) return;
  // escolhida a conta, o nome da lista vem do perfil (e pode ser ajustado)
  $$('[data-iu]').forEach(sel => sel.onchange = () => { const inp = $(`[data-i="${sel.dataset.iu}"][data-f="${sel.dataset.f}"]`), p = (G.equipe || []).find(x => x.user_id === sel.value);
    inp.disabled = !p; inp.value = p ? (p.nome || p.email) : ''; sel.parentNode.querySelector('.aviso')?.remove() });
  f.onsubmit = async e => {
    e.preventDefault();
    const val = (k, fld) => { const uid = $(`[data-iu="${k}"][data-f="${fld}"]`)?.value || ''; if (!uid) return null; const p = (G.equipe || []).find(x => x.user_id === uid); return { nome: nomeProprio($(`[data-i="${k}"][data-f="${fld}"]`).value) || p?.nome || p?.email || '', user_id: uid } };
    const disc = {}; DISC.forEach(d => ['d1', 'd2'].forEach(fld => { const v = val(d.c, fld); if (v) (disc[d.c] = disc[d.c] || {})[fld] = v }));
    for (const d of DISC) { const x = disc[d.c] || {}; if (x.d1 && x.d2 && x.d1.user_id === x.d2.user_id) return toast(`${discNome(d.c)}: os dois docentes são a mesma pessoa.`, true) }
    try { await run(async () => must(await sb.from('turma_curso').upsert({ turma_id: G.turma.id, docentes: { coordenador: val('coord', 'c') || '', disc }, atualizado_em: new Date().toISOString() })), 'Instrutores salvos.') } catch (err) { return }
    await reload();
  };
}
/* selecionados após as entrevistas (resultado final apto) */
const selecionados = () => G.cands.filter(c => finalRes(c) === 'apto').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const matDe = candId => G.mats.find(m => m.candidato_id === candId);
// alunos da turma: matrículas com os dados da inscrição, em ordem alfabética
const alunosTurma = () => G.mats.map(m => ({ m, c: G.cands.find(x => x.id === m.candidato_id) })).filter(x => x.c).sort((a, b) => a.c.nome.localeCompare(b.c.nome, 'pt-BR'));
const notasDe = mid => Object.fromEntries(G.notas.filter(n => n.matricula_id === mid).map(n => [n.componente, n.pontos == null ? null : +n.pontos]));
const freqDe = mid => G.freqs.filter(f => f.matricula_id === mid);
const podeFreq = () => isCis() || G.souCoord;
const podeNota = k => isCis() || G.souCoord || (k !== 'rec' && G.minhasDisc.includes(COMP.find(c => c.k === k)?.disc));
const fmtPts = v => v == null ? '–' : String(Math.round(v * 100) / 100).replace('.', ',');
// lista de presença: com matrículas, sai com os matriculados ativos; antes disso, com os selecionados
async function gerarListaPresenca(btn) {
  btn.disabled = true;
  try {
    const t = G.turma, ExcelJS = await carregaExcelJS();
    const alunos = G.mats.length ? alunosTurma().filter(x => x.m.situacao === 'ativa').map(x => x.c) : selecionados();
    const buf = await listaPresenca(ExcelJS, { curso: `Curso de Implantação e Sustentação do Sinesp CAD (CISCAD) – ${t.nome}`, abas: abasPresenca(G.qts, diasUteis(t.inicio, t.fim), G.docentes),
      alunos: alunos.map(c => ({ nome: c.nome, cargo: c.cargo, orgao: c.inst, uf: ufDe(c.mun), email: c.email })) });
    download(`CISCAD_${t.nome.replace(/\W+/g, '_')}_lista_de_presenca.xlsx`, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    toast('Lista de presença gerada.');
  } catch (e) { toast(errMsg(e), true) } finally { btn.disabled = false }
}
function selecCard() {
  const L = selecionados(), t = G.turma, semFicha = G.cands.filter(c => c.pre === 'apto' && !fichaRes(c)).length;
  return `<section class="card"><h2>Selecionados da ${esc(t.nome)}</h2>
<p class="lead">Candidatos aptos no resultado final (pré-qualificação e entrevista), em ordem alfabética: ${L.length} para ${t.vagas} vagas. ${t.resultado_publicado ? 'Resultado publicado.' : 'O resultado ainda não foi publicado para os candidatos.'}</p>
${semFicha ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> ${semFicha} candidato(s) aptos na pré-qualificação ainda estão sem a ficha da entrevista completa. A lista pode mudar.</p>` : ''}
${L.length > t.vagas ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> Há mais aptos (${L.length}) que vagas (${t.vagas}). A página não define quem fica com a vaga; decida antes de enviar a lista.</p>` : ''}
<div class="row"><button type="button" class="btn red" id="lpXlsx" ${L.length ? '' : 'disabled'}><i class="fas fa-file-excel"></i> Lista de presença (.xlsx, modelo Senasp)</button><button type="button" class="btn ghost" id="selCsv" ${L.length ? '' : 'disabled'}><i class="fas fa-file-csv"></i> Exportar lista de selecionados</button></div>
<p class="note">${G.mats.length ? 'Com matrículas feitas, a lista sai com os <b>alunos matriculados</b> (ativos). ' : 'Antes da matrícula, a lista sai com os selecionados. '}A lista de presença tem uma aba por dia e turno com aula no QTS (${fmt(t.inicio)} a ${fmt(t.fim)}), mais uma aba em branco. Data, turno, curso e alunos vêm preenchidos, e disciplinas, horários, docentes e coordenador vêm do <b>QTS</b> e da aba <b>Instrutores</b>. Como o PPC não prevê monitor, a lista não tem essa linha${G.curso?.qts ? '' : ' (esta turma ainda usa o QTS sugerido)'}.${DISC.some(d => !(slot(G.docentes.disc?.[d.c]?.d1).nome || '').trim()) ? ' Há disciplinas sem docente definido: a linha sai em branco.' : ''}</p>
${L.length ? `<h3>Matrícula</h3><p class="note" style="margin:0 0 8px">Matriculado, o selecionado vira aluno da turma: entra na frequência, nas notas e na lista de presença, e ganha a etapa "Curso" na área dele. ${L.some(c => !matDe(c.id)) ? `<button type="button" class="btn red mini" id="matTodos"><i class="fas fa-user-plus"></i> Matricular os ${L.filter(c => !matDe(c.id)).length} não matriculados</button>` : ''}</p>
<div class="scroll"><table><thead><tr><th>#</th><th>Nome completo</th><th>Cargo / Função</th><th>Órgão</th><th>UF</th><th>E-mail</th><th>Telefone</th><th>Papéis</th><th>Teste</th><th>Matrícula</th></tr></thead><tbody>
${L.map((c, i) => { const m = matDe(c.id), usada = m && (G.freqs.some(f => f.matricula_id === m.id) || G.notas.some(n => n.matricula_id === m.id)); return `<tr><td class="n">${i + 1}</td><td><b>${esc(c.nome)}</b></td><td>${esc(c.cargo)}</td><td>${esc(c.inst)}<br><span class="note">${esc(c.unidade)}</span></td><td>${esc(ufDe(c.mun))}</td><td>${esc(c.email)}</td><td>${esc(c.tel)}</td><td>${esc(c.papeis.join(', '))}</td><td class="n">${total(c) ?? '–'}</td>
<td>${m ? `${pill(m.situacao === 'ativa' ? 'apto' : 'inapto', m.situacao === 'ativa' ? 'Matriculado' : 'Desligado')}${isMaster() ? `<br><button type="button" class="linkbtn" data-desmat="${m.id}">desfazer${usada ? ' (master)' : ''}</button>` : ''}` : `<button type="button" class="btn ghost mini" data-mat="${c.id}"><i class="fas fa-user-plus"></i> Matricular</button>`}</td></tr>` }).join('')}
</tbody></table></div>` : '<p class="note">Nenhum candidato apto no resultado final ainda.</p>'}
${G.mats.some(m => !L.some(c => c.id === m.candidato_id)) ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> Há ${G.mats.filter(m => !L.some(c => c.id === m.candidato_id)).length} matrícula(s) de quem não está mais apto no resultado final. Confira em Notas.</p>` : ''}</section>`;
}
let excelJS = null;
async function carregaExcelJS() {
  if (window.ExcelJS) return window.ExcelJS;
  if (!excelJS) excelJS = new Promise((ok, erro) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'; sc.onload = () => ok(window.ExcelJS); sc.onerror = () => { excelJS = null; erro(new Error('Não foi possível carregar o gerador de planilhas. Verifique a internet e tente de novo.')) }; document.head.append(sc) });
  return excelJS;
}
function bindSelec() {
  const b = $('#lpXlsx'); if (!b) return;
  b.onclick = () => gerarListaPresenca(b);
  const matricular = async lista => { if (!lista.length) return; try { await run(async () => must(await sb.from('matriculas').insert(lista.map(c => ({ turma_id: G.turma.id, candidato_id: c.id, user_id: c.userId, por: G.user.id })))), `${lista.length} matrícula(s) feita(s).`) } catch (e) { return } await reload() };
  $$('[data-mat]').forEach(x => x.onclick = () => matricular([G.cands.find(c => c.id === x.dataset.mat)]));
  const mt = $('#matTodos'); if (mt) mt.onclick = () => { const l = selecionados().filter(c => !matDe(c.id)); if (confirm(`Matricular ${l.length} selecionado(s) na ${G.turma.nome}?`)) matricular(l) };
  $$('[data-desmat]').forEach(x => x.onclick = async () => { if (!confirm('Desfazer esta matrícula (administrador master)? A frequência, as notas, a conduta e os recursos dela são apagados; a pessoa continua na lista da seleção como apta. Não dá para desfazer.')) return; try { await run(async () => must(await sb.from('matriculas').delete().eq('id', x.dataset.desmat)), 'Matrícula desfeita.') } catch (e) { return } await reload() });
  $('#selCsv').onclick = () => {
    const cols = [['Nº', (c, i) => i + 1], ['Nome completo', c => c.nome], ['CPF', c => c.cpf], ['Cargo / Função', c => c.cargo], ['Matrícula', c => c.matricula], ['Órgão', c => c.inst], ['Unidade', c => c.unidade], ['Município', c => c.mun], ['UF', c => ufDe(c.mun)],
      ['E-mail', c => c.email], ['Telefone', c => c.tel], ['Papéis', c => c.papeis.join('; ')], ['Chefia que indicou', c => c.chefe], ['E-mail da chefia', c => c.chefeEmail], ['Nota do teste', c => total(c)]];
    const csv = [cols.map(c => c[0]).join(';'), ...selecionados().map((c, i) => cols.map(([, fn]) => '"' + String(fn(c, i) ?? '').replace(/"/g, '""') + '"').join(';'))].join('\r\n');
    download(`CISCAD_${G.turma.nome.replace(/\W+/g, '_')}_selecionados.csv`, '\ufeff' + csv, 'text/csv');
  };
}
async function exportar() {
  try {
    const rows = await run(async () => must(await sb.from('resumo_candidatos').select('*').eq('turma_id', G.turma.id).order('nome')));
    const cols = ['nome', 'cpf', 'email', 'telefone', 'instituicao', 'unidade', 'municipio', 'cargo', 'papeis', 'chefia', 'disponibilidade', 'parte_a', 'parte_b', 'parte_c', 'pre_status', 'pre_motivo', 'entrevista_em', 'entrevista_niveis', 'inscrito_em'];
    const csv = [cols.join(';'), ...rows.map(r => cols.map(k => { let v = r[k]; if (k === 'entrevista_em' || k === 'inscrito_em') v = fmtDT(v); if (v && typeof v === 'object') v = JSON.stringify(v); return '"' + String(v ?? '').replace(/"/g, '""') + '"' }).join(';'))].join('\r\n');
    download(`CISCAD_${G.turma.nome.replace(/\W+/g, '_')}_inscritos.csv`, '﻿' + csv, 'text/csv');
  } catch (e) { }
}

/* ======================= curso: frequência, notas e QTS (leitura) ======================= */
const diasTurma = () => diasUteis(G.turma.inicio, G.turma.fim);
const cursoEncerrado = () => new Date().toISOString().slice(0, 10) > G.turma.fim;
const freqReprova = r => r.reprovado && cursoEncerrado();
// opções de presença por turno: presente, falta em parte das horas-aula ou falta no turno inteiro
const FREQ_OPC = [['P', 'Presente', 'Presente o turno todo'], ['FP', 'Falta parcial', 'Perdeu só algumas horas-aula do turno (atraso acima de 15 min, saída antecipada ou ausência no meio)'], ['F', 'Falta no turno', 'Faltou o turno inteiro']];
const stDe = f => f.status === 'F' && f.horas && f.horas.length ? 'FP' : f.status || '';
const rotFalta = (t, f) => { const p = aulasPerdidas(t, f); return stDe(f) === 'FP' ? `Falta parcial: ${p.length} h (${p.map(a => a.i + '–' + a.f).join(', ')})` : 'Falta no turno' };
const rotTurno = t => `${DIAS_SEM[new Date(t.iso + 'T12:00:00Z').getUTCDay()]} ${fmt(t.iso)} · ${t.turno}`;
// QTS só para leitura (coordenador, docente e aluno)
function qtsTabela(qts, dias) {
  return `<div class="scroll"><table class="qts qtsler"><thead><tr><th>Horário</th>${dias.map((d, n) => `<th>Dia ${n + 1}<br><span class="note">${DIAS_SEM[new Date(d + 'T12:00:00Z').getUTCDay()]} ${fmt(d).slice(0, 5)}</span></th>`).join('')}</tr></thead><tbody>
${qts.horarios.map((h, k) => `<tr class="${h.p ? 'qp' : ''}"><td class="qh">${esc(h.i)}–${esc(h.f)}</td>${h.p ? `<td colspan="${dias.length}" class="qpl">${esc(h.p)}</td>` : dias.map((_, n) => { const c = qts.dias[n]?.[k]; return `<td class="qc ${c?.d ? 'q' + c.d : ''}">${c?.d ? `<span class="qn">${esc(c.d === 'P' ? 'Palestra' : c.d)}</span><b>${esc(c.d === 'P' ? 'Abertura: Ambientação e Ecossistema Sinesp' : DISC.find(d => d.c === c.d)?.n || c.d)}</b>${c.a && c.a !== 'Aula' ? `<span class="qa">${esc(c.a)}</span>` : ''}` : ''}</td>` }).join('')}</tr>`).join('')}
</tbody></table></div>`;
}
function qtsLeituraCard() {
  return `<section class="card"><h2>QTS da ${esc(G.turma.nome)}</h2><p class="lead">Quadro de trabalho semanal da turma. Só a CIS/Sinesp altera o QTS.</p>${qtsTabela(G.qts, diasTurma())}</section>`;
}
const semAlunos = () => `<p class="warnbox amber"><i class="fas fa-circle-info"></i> Ainda não há alunos matriculados nesta turma. ${isCis() ? 'Matricule os selecionados na aba "Selecionados e matrícula".' : 'A CIS/Sinesp faz a matrícula dos selecionados.'}</p>`;

function freqCard() {
  const turnos = turnosComAula(G.qts, diasTurma()), A = alunosTurma(), pode = podeFreq();
  if (!turnos.length) return `<section class="card"><h2>Frequência</h2><p class="note">O QTS desta turma não tem aulas nos dias da turma.</p></section>`;
  const hoje = new Date().toISOString().slice(0, 10);
  if (!G.freqTurno || !turnos.some(t => t.iso + t.turno === G.freqTurno)) { const t = turnos.find(t => t.iso >= hoje) || turnos[turnos.length - 1]; G.freqTurno = t.iso + t.turno }
  const t = turnos.find(x => x.iso + x.turno === G.freqTurno), h = Object.values(t.horas).reduce((a, b) => a + b, 0);
  const reg = mid => G.freqs.find(f => f.matricula_id === mid && f.data === t.iso && f.turno === t.turno) || {};
  const lancado = tt => A.length && A.every(x => G.freqs.some(f => f.matricula_id === x.m.id && f.data === tt.iso && f.turno === tt.turno && f.status));
  const res = A.map(x => ({ ...x, r: resumoFreq(G.qts, diasTurma(), freqDe(x.m.id)) }));
  return `<section class="card"><h2>Frequência da ${esc(G.turma.nome)}</h2>
<p class="lead">Presença por turno com aula no QTS (PPC 15.1 a 15.6): falta não justificada reprova; faltas justificadas somadas não podem passar de 10% da carga horária (${res[0]?.r.limTotal ?? Math.floor(Object.values(cargaQts(G.qts, diasTurma().length)).reduce((a, b) => a + b, 0) * 0.1)} h), nem de 50% de uma disciplina. ${pode ? 'O coordenador do curso lança a frequência; os docentes acompanham.' : 'Só o coordenador do curso e a CIS/Sinesp lançam a frequência; aqui você acompanha.'}</p>
${A.length ? '' : semAlunos()}
<div class="turnos" role="tablist" aria-label="Turnos com aula">${turnos.map(x => `<button type="button" data-ft="${x.iso + x.turno}" class="${x.iso + x.turno === G.freqTurno ? 'on' : ''} ${lancado(x) ? 'ok' : ''}" aria-pressed="${x.iso + x.turno === G.freqTurno}">${esc(rotTurno(x))}${lancado(x) ? ' <i class="fas fa-check"></i>' : ''}</button>`).join('')}</div>
<h3>${esc(rotTurno(t))} <span class="note">· ${h} h-a: ${Object.entries(t.horas).map(([d, n]) => `${esc(d === 'P' ? 'Palestra' : 'Disc. ' + d)} (${n} h)`).join(', ')}</span></h3>
${A.length ? `<form id="fFreq"><div class="scroll"><table class="freq"><thead><tr><th>Aluno</th><th>Presença</th><th>Falta justificada</th><th>Justificativa do aluno</th><th>Observação</th></tr></thead><tbody>
${A.map(({ m, c }) => { const f = reg(m.id), off = !pode || m.situacao !== 'ativa' ? 'disabled' : ''; return `<tr class="${m.situacao !== 'ativa' ? 'deslig' : ''}"><td><b>${esc(c.nome)}</b><br><span class="note">${esc(c.inst)}${m.situacao !== 'ativa' ? ' · desligado' : ''}</span></td>
<td class="pf"><div class="chips">${FREQ_OPC.map(([v, l, tt]) => `<label class="chip mini" title="${tt}"><input type="radio" name="st_${m.id}" value="${v}" data-stm="${m.id}" ${stDe(f) === v ? 'checked' : ''} ${off}><span>${l}</span></label>`).join('')}</div>
<div class="horas" data-hrs="${m.id}" ${stDe(f) === 'FP' ? '' : 'hidden'}><span class="note">Horas-aula perdidas:</span> ${t.aulas.map(a => `<label><input type="checkbox" data-hm="${m.id}" value="${a.i}" ${stDe(f) === 'FP' && f.horas.includes(a.i) ? 'checked' : ''} ${off}> ${esc(a.i)}–${esc(a.f)} <span class="note">${esc(a.d === 'P' ? 'Palestra' : 'Disc. ' + a.d)}</span></label>`).join('')}</div></td>
<td><label><input type="checkbox" data-fj="${m.id}" ${f.justificada ? 'checked' : ''} ${off}> justificada</label></td>
<td>${f.doc_caminho ? `<a href="#" data-fdoc="${esc(f.doc_caminho)}"><i class="fas fa-paperclip"></i> ${esc(f.doc_nome || 'documento')}</a><br><span class="note">${fmtDT(f.doc_em)}</span>` : '<span class="note">–</span>'}</td>
<td><input type="text" data-fo="${m.id}" value="${esc(f.obs || '')}" ${off} aria-label="Observação de ${esc(c.nome)}"></td></tr>` }).join('')}
</tbody></table></div>
${pode ? `<div class="row"><button type="button" class="btn ghost" id="fTodos"><i class="fas fa-user-check"></i> Marcar todos presentes</button><button class="btn red"><i class="fas fa-floppy-disk"></i> Salvar frequência do turno</button><span class="note">Quem ficar sem marcação não entra no cálculo.</span></div>` : ''}</form>
<h3>Situação de cada aluno</h3><div class="scroll"><table><thead><tr><th>Aluno</th><th class="n">Turnos lançados</th><th class="n">Faltas justificadas</th><th class="n">Faltas não justificadas</th><th>Situação</th></tr></thead><tbody>
${res.map(({ m, c, r }) => `<tr><td>${esc(c.nome)}</td><td class="n">${r.lancados} de ${r.turnos}</td><td class="n">${r.fJ} h</td><td class="n">${r.fN} h</td><td>${m.situacao !== 'ativa' ? pill('inapto', 'Desligado') : r.reprovado ? (cursoEncerrado() ? pill('inapto', 'Reprovado: ' + r.motivo) : pill('wait', 'Em risco: ' + r.motivo)) : pill('apto', 'Regular')}</td></tr>`).join('')}
</tbody></table></div>` : ''}</section>`;
}
function bindFreq() {
  $$('[data-ft]').forEach(b => b.onclick = () => { G.freqTurno = b.dataset.ft; render() });
  $$('[data-fdoc]').forEach(a => a.onclick = async e => { e.preventDefault(); try { const d = await run(async () => must(await sb.storage.from('documentos').createSignedUrl(a.dataset.fdoc, 300))); window.open(d.signedUrl, '_blank', 'noopener') } catch (err) { } });
  const f = $('#fFreq'); if (!f || !podeFreq()) return;
  $$('[data-stm]').forEach(r => r.onchange = () => { const box = $(`[data-hrs="${r.dataset.stm}"]`); if (box) box.hidden = r.value !== 'FP' });
  const tb = $('#fTodos'); if (tb) tb.onclick = () => $$('#fFreq input[type=radio][value=P]:not(:disabled)').forEach(r => { if (!f.querySelector(`input[name="${r.name}"]:checked`)) r.checked = true });
  f.onsubmit = async e => {
    e.preventDefault();
    const t = turnosComAula(G.qts, diasTurma()).find(x => x.iso + x.turno === G.freqTurno);
    const rows = [];
    for (const { m, c } of alunosTurma().filter(x => x.m.situacao === 'ativa')) {
      const st = f.querySelector(`input[name="st_${m.id}"]:checked`)?.value || null;
      let horas = null;
      if (st === 'FP') {
        horas = $$(`[data-hm="${m.id}"]:checked`).map(x => x.value);
        if (!horas.length) return toast(`${c.nome}: marque as horas-aula perdidas na falta parcial.`, true);
        if (horas.length === t.aulas.length) horas = null;   // todas as horas = falta no turno
      }
      const just = !!$(`[data-fj="${m.id}"]`)?.checked;
      if (just && !['F', 'FP'].includes(st)) return toast(`${c.nome}: só marque "justificada" em quem teve falta.`, true);
      rows.push({ matricula_id: m.id, data: t.iso, turno: t.turno, status: st === 'FP' ? 'F' : st, horas, justificada: just, obs: $(`[data-fo="${m.id}"]`)?.value.trim() || null, por: G.user.id, em: new Date().toISOString() });
    }
    try { await run(async () => must(await sb.from('frequencias').upsert(rows, { onConflict: 'matricula_id,data,turno' })), 'Frequência salva.') } catch (err) { return }
    await reload();
  };
}

function notasCard() {
  const A = alunosTurma(), edita = COMP.filter(c => podeNota(c.k));
  const linhas = A.map(x => { const n = notasDe(x.m.id), fr = resumoFreq(G.qts, diasTurma(), freqDe(x.m.id)); return { ...x, n, s: situacaoNotas(n, { desligada: x.m.situacao !== 'ativa', freqReprovado: freqReprova(fr) }), fr } });
  const cls = { aprov: 'apto', reprov: 'inapto', deslig: 'inapto', rec: 'wait', andamento: '' };
  return `<section class="card"><h2>Notas da ${esc(G.turma.nome)}</h2>
<p class="lead">Avaliação do PPC (12.2): práticas das disciplinas, prática instrucional (vídeo) e prova final, somando 100 pontos. Aprova quem tem 70 pontos ou mais e pelo menos 50% em cada componente; quem não chegar faz a recuperação (prova única de 100 pontos, aprova com 70, e a nota final fica 70).</p>
<p class="note"><i class="fas fa-pen"></i> ${isCis() ? 'Como CIS/Sinesp, você lança e corrige qualquer nota.' : G.souCoord ? 'Como coordenador, você lança todas as notas desta turma, inclusive a recuperação, e registra desligamentos.' : edita.length ? `Você lança as notas de: <b>${edita.map(c => esc(c.t)).join(', ')}</b>. As demais aparecem só para leitura.` : 'Você não está designado em nenhuma disciplina desta turma; as notas aparecem só para leitura.'}</p>
${A.length ? `<form id="fNotas"><div class="scroll"><table class="notas"><thead><tr><th>Aluno</th>${COMP.map(c => `<th class="n" title="${esc(c.n)}">${esc(c.t)}<br><span class="note">${c.k === 'rec' ? '0–100' : 'máx. ' + c.max}</span></th>`).join('')}<th class="n">Total</th><th>Situação</th>${G.souCoord ? '<th>Desligamento</th>' : ''}</tr></thead><tbody>
${linhas.map(({ m, c, n, s, fr }) => `<tr class="${m.situacao !== 'ativa' ? 'deslig' : ''}"><td><b>${esc(c.nome)}</b><br><span class="note">${esc(c.inst)}</span></td>
${COMP.map(k => { const v = n[k.k], baixo = v != null && k.k !== 'rec' && v < k.max * 0.5, recOff = k.k === 'rec' && !['rec', 'reprov'].includes(s.k) && v == null;
  return `<td class="n ${baixo ? 'baixo' : ''}">${podeNota(k.k) && m.situacao === 'ativa' && !recOff ? `<input type="text" inputmode="decimal" class="nota" data-nm="${m.id}" data-nc="${k.k}" data-max="${k.max}" value="${v == null ? '' : String(v).replace('.', ',')}" aria-label="${esc(k.t)} de ${esc(c.nome)}">` : fmtPts(v)}</td>` }).join('')}
<td class="n"><b>${s.total == null ? '–' : fmtPts(s.total)}</b>${s.final != null && s.final !== s.total ? `<br><span class="note">final ${fmtPts(s.final)}</span>` : ''}</td>
<td>${pill(cls[s.k] ?? '', s.t)}${s.abaixo?.length && s.k !== 'deslig' ? `<br><span class="note">abaixo de 50%: ${s.abaixo.map(x => esc(x.t)).join(', ')}</span>` : ''}${m.situacao !== 'ativa' && m.desligamento ? `<br><span class="note">${esc(m.desligamento)}</span>` : ''}${m.situacao === 'ativa' && fr.reprovado && !cursoEncerrado() ? `<br><span class="note"><i class="fas fa-triangle-exclamation"></i> frequência: ${esc(fr.motivo)}</span>` : ''}</td>
${G.souCoord ? `<td>${m.situacao === 'ativa' ? `<button type="button" class="btn ghost mini" data-desl="${m.id}"><i class="fas fa-user-slash"></i> Desligar</button>` : `<button type="button" class="linkbtn" data-relig="${m.id}">reativar</button>`}</td>` : ''}</tr>`).join('')}
</tbody></table></div>
<div class="row">${edita.length ? '<button class="btn red"><i class="fas fa-floppy-disk"></i> Salvar notas</button><span class="note">Use vírgula para decimais. Campo vazio apaga a nota.</span>' : ''}<button type="button" class="btn ghost" id="notasCsv"><i class="fas fa-file-csv"></i> Exportar notas</button></div></form>
<dialog id="dlgDesl" class="dlg"><form method="dialog" id="fDesl"><h3>Desligar aluno</h3><p class="note">Motivos do PPC (16.3). O aluno sai da frequência e da lista de presença, mas o histórico fica guardado.</p>
<label>Motivo<select id="dMot" required><option value="">Escolha</option>${MOTIVOS_DESLIG.map(x => `<option>${esc(x)}</option>`).join('')}</select></label><label>Detalhe (opcional)<input type="text" id="dDet"></label>
<div class="row"><button class="btn red" value="ok">Desligar</button><button class="btn ghost" value="cancel" formnovalidate>Cancelar</button></div></form></dialog>` : semAlunos()}</section>`;
}
function bindNotas() {
  const f = $('#fNotas'); if (!f) return;
  $('#notasCsv').onclick = () => {
    const cols = ['Aluno', 'Órgão', ...COMP.map(c => c.t), 'Total', 'Nota final', 'Situação'];
    const linhas = alunosTurma().map(({ m, c }) => { const n = notasDe(m.id), s = situacaoNotas(n, { desligada: m.situacao !== 'ativa', freqReprovado: freqReprova(resumoFreq(G.qts, diasTurma(), freqDe(m.id))) }); return [c.nome, c.inst, ...COMP.map(k => n[k.k] == null ? '' : String(n[k.k]).replace('.', ',')), s.total == null ? '' : String(s.total).replace('.', ','), s.final == null ? '' : String(s.final).replace('.', ','), s.t + (m.desligamento ? ' – ' + m.desligamento : '')] });
    download(`CISCAD_${G.turma.nome.replace(/\W+/g, '_')}_notas.csv`, '﻿' + [cols, ...linhas].map(l => l.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(';')).join('\r\n'), 'text/csv');
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const up = [], del = [];
    for (const inp of $$('[data-nm]')) {
      const raw = inp.value.trim().replace(',', '.'), atual = notasDe(inp.dataset.nm)[inp.dataset.nc] ?? null;
      if (raw === '') { if (atual != null) del.push(inp.dataset); continue }
      const v = +raw, max = +inp.dataset.max;
      if (!isFinite(v) || v < 0 || v > max) { inp.focus(); return toast(`Nota inválida: ${inp.getAttribute('aria-label')} vai de 0 a ${max}.`, true) }
      if (v !== atual) up.push({ matricula_id: inp.dataset.nm, componente: inp.dataset.nc, pontos: v, por: G.user.id, em: new Date().toISOString() });
    }
    if (!up.length && !del.length) return toast('Nenhuma nota alterada.');
    try {
      await run(async () => {
        if (up.length) must(await sb.from('notas').upsert(up, { onConflict: 'matricula_id,componente' }));
        for (const d of del) must(await sb.from('notas').delete().eq('matricula_id', d.nm).eq('componente', d.nc));
      }, `${up.length + del.length} nota(s) salva(s).`);
    } catch (err) { return }
    await reload();
  };
  const dlg = $('#dlgDesl');
  $$('[data-desl]').forEach(b => b.onclick = () => { dlg.dataset.mat = b.dataset.desl; $('#fDesl').reset(); dlg.showModal() });
  if (dlg) dlg.onclose = async () => {
    if (dlg.returnValue !== 'ok' || !$('#dMot').value) return;
    const motivo = $('#dMot').value + ($('#dDet').value.trim() ? ' – ' + $('#dDet').value.trim() : '');
    try { await run(async () => must(await sb.from('matriculas').update({ situacao: 'desligada', desligamento: motivo }).eq('id', dlg.dataset.mat)), 'Aluno desligado.') } catch (err) { return }
    await reload();
  };
  $$('[data-relig]').forEach(b => b.onclick = async () => { if (!confirm('Reativar a matrícula deste aluno?')) return; try { await run(async () => must(await sb.from('matriculas').update({ situacao: 'ativa', desligamento: null }).eq('id', b.dataset.relig)), 'Matrícula reativada.') } catch (err) { return } await reload() });
}

/* ======================= conduta e recursos (PPC 13 e 16) ======================= */
const condDe = mid => G.condutas.filter(k => k.matricula_id === mid);
const nomeAluno = mid => alunosTurma().find(x => x.m.id === mid)?.c.nome || '—';
const compNome = k => COMP.find(c => c.k === k)?.t || k;
const ST_REC = { pendente: ['', 'Pendente'], deferido: ['apto', 'Deferido'], parcial: ['wait', 'Deferido em parte'], indeferido: ['inapto', 'Indeferido'] };
// o que o recurso contesta, em texto
function alvoRec(r, conds) {
  if (r.tipo === 'nota') return `Nota: ${esc(compNome(r.alvo))}`;
  const k = (conds || []).find(x => x.id === r.alvo);
  return `Conduta ${esc(natNome(r.valor_anterior || k?.natureza))}${k ? `: <span class="note">${esc(k.descricao)}</span>` : ''}`;
}
const valRec = (r, v) => v == null || v === '' ? '–' : r.tipo === 'nota' ? fmtPts(+String(v).replace(',', '.')) : natNome(v);
const prazoRec = em => new Date(new Date(em).getTime() + 12 * 3600e3);

function condutaCard() {
  const A = alunosTurma(), ativos = A.filter(x => x.m.situacao === 'ativa');
  const agora = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return `<section class="card"><h2>Conduta da ${esc(G.turma.nome)}</h2>
<p class="lead">Pontos de conduta do PPC (16.1), que não se confundem com a nota: leve 10, média 25, grave 50. Conduta gravíssima, ou chegar a 100 pontos, leva ao desligamento imediato (16.3). Cada registro aparece na hora para o aluno, que dá ciência na página e pode recorrer ao coordenador em até 12 horas (PPC 13).</p>
${A.length ? `<form id="fCond" class="condform"><h3>Novo registro</h3>
<div class="grid"><label>Aluno<select id="kMat" required><option value="">Escolha</option>${ativos.map(({ m, c }) => `<option value="${m.id}">${esc(c.nome)}</option>`).join('')}</select></label>
<label>Data e hora do fato<input type="datetime-local" id="kQuando" value="${agora}" required></label>
<label>Natureza<select id="kNat" required><option value="">Escolha</option>${NATUREZAS.map(n => `<option value="${n.k}">${n.t}${n.p ? ` (${n.p} pontos)` : ' (desligamento imediato)'}</option>`).join('')}</select></label>
<label class="full">O que aconteceu<textarea id="kDesc" rows="2" required placeholder="Descreva o fato de forma objetiva: o que, quando e quem presenciou."></textarea></label></div>
<p class="note" id="kEx">Escolha a natureza para ver os exemplos do PPC. Conduta não prevista se enquadra por analogia (16.2).</p>
<div class="row"><button class="btn red"><i class="fas fa-floppy-disk"></i> Registrar</button></div></form>
<h3>Situação por aluno</h3><div class="scroll"><table><thead><tr><th>Aluno</th><th class="n">Registros</th><th class="n">Pontos</th><th>Situação</th></tr></thead><tbody>
${A.map(({ m, c }) => { const r = resumoConduta(condDe(m.id)); return `<tr class="${m.situacao !== 'ativa' ? 'deslig' : ''}"><td><b>${esc(c.nome)}</b></td><td class="n">${r.registros}</td><td class="n"><b>${r.pontos}</b> <span class="note">de 100</span><div class="cbar"><span style="width:${Math.min(100, r.pontos)}%"></span></div></td>
<td>${m.situacao !== 'ativa' ? pill('inapto', 'Desligado') + (m.desligamento ? `<br><span class="note">${esc(m.desligamento)}</span>` : '') : r.desligar ? `${pill('inapto', r.gravissima ? 'Conduta gravíssima' : '100 pontos ou mais')} <button type="button" class="btn red mini" data-kdesl="${m.id}"><i class="fas fa-user-slash"></i> Desligar (PPC 16.3)</button>` : r.pontos >= 50 ? pill('wait', 'Atenção') : pill('apto', 'Regular')}</td></tr>` }).join('')}
</tbody></table></div>
<h3>Registros</h3>${G.condutas.length ? `<div class="scroll"><table><thead><tr><th>Quando</th><th>Aluno</th><th>Natureza</th><th>O que aconteceu</th><th>Ciência do aluno</th><th>Recurso</th><th></th></tr></thead><tbody>
${[...G.condutas].reverse().map(k => { const rec = G.recursos.find(r => r.tipo === 'conduta' && r.alvo === k.id); return `<tr class="${k.anulada ? 'deslig' : ''}"><td>${esc(fmtDT(k.ocorrido_em))}</td><td>${esc(nomeAluno(k.matricula_id))}</td><td>${esc(natNome(k.natureza))}${k.pontos ? ` <span class="note">${k.pontos} pts</span>` : ''}${k.anulada ? `<br>${pill('', 'Anulada')}` : ''}</td><td>${esc(k.descricao)}${k.anulacao ? `<br><span class="note">${esc(k.anulacao)}</span>` : ''}</td>
<td>${k.ciencia_em ? esc(fmtDT(k.ciencia_em)) : '<span class="note">aguardando</span>'}</td><td>${rec ? pill(...ST_REC[rec.status]) : `<span class="note">${new Date() > prazoRec(k.em) ? 'prazo encerrado' : 'até ' + esc(fmtDT(prazoRec(k.em)))}</span>`}</td>
<td>${!k.ciencia_em && !rec ? `<button type="button" class="linkbtn" data-kdel="${k.id}">excluir</button>` : ''}</td></tr>` }).join('')}</tbody></table></div>` : '<p class="note">Nenhum registro de conduta nesta turma.</p>'}` : semAlunos()}</section>`;
}
function bindConduta() {
  const f = $('#fCond');
  $$('[data-kdesl]').forEach(b => b.onclick = async () => {
    const nome = nomeAluno(b.dataset.kdesl);
    if (!confirm(`Desligar ${nome} por conduta (PPC 16.3)? O aluno sai da frequência e da lista de presença; o histórico fica guardado.`)) return;
    try { await run(async () => must(await sb.from('matriculas').update({ situacao: 'desligada', desligamento: 'Conduta (100 pontos ou conduta gravíssima)' }).eq('id', b.dataset.kdesl)), 'Aluno desligado.') } catch (e) { return }
    await reload();
  });
  $$('[data-kdel]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este registro de conduta? Só é possível antes da ciência do aluno.')) return; try { await run(async () => must(await sb.from('condutas').delete().eq('id', b.dataset.kdel)), 'Registro excluído.') } catch (e) { return } await reload() });
  if (!f) return;
  $('#kNat').onchange = e => { const n = NATUREZAS.find(x => x.k === e.target.value); $('#kEx').innerHTML = n ? `<b>Exemplos de conduta ${esc(n.t.toLowerCase())}:</b> ${esc(n.ex)}.${n.p ? '' : ' <b>Leva ao desligamento imediato.</b>'}` : 'Escolha a natureza para ver os exemplos do PPC.' };
  f.onsubmit = async e => {
    e.preventDefault();
    const row = { matricula_id: $('#kMat').value, ocorrido_em: new Date($('#kQuando').value).toISOString(), natureza: $('#kNat').value, descricao: $('#kDesc').value.trim(), por: G.user.id };
    if (!row.descricao) return toast('Descreva o que aconteceu.', true);
    const antes = resumoConduta(condDe(row.matricula_id)), depois = resumoConduta([...condDe(row.matricula_id), row]);
    if (!confirm(`Registrar conduta ${natNome(row.natureza).toLowerCase()} para ${nomeAluno(row.matricula_id)}? O aluno vê o registro na hora.${depois.desligar && !antes.desligar ? '\n\nCom este registro, o aluno chega ao desligamento (PPC 16.3).' : ''}`)) return;
    try { await run(async () => must(await sb.from('condutas').insert(row)), 'Conduta registrada.') } catch (err) { return }
    await reload();
  };
}

function recursosCard() {
  const L = [...G.recursos].sort((a, b) => (a.status === 'pendente' ? 0 : 1) - (b.status === 'pendente' ? 0 : 1) || b.criado_em.localeCompare(a.criado_em));
  return `<section class="card"><h2>Recursos da ${esc(G.turma.nome)}</h2>
<p class="lead">Requerimentos dos alunos contra nota ou registro de conduta, dirigidos ao coordenador do curso em até 12 horas após o lançamento (PPC 13.1). O aluno abre o recurso pela página; a decisão fica registrada e aparece para ele. Deferido em nota: a nova nota substitui a anterior. Deferido em conduta: o registro é anulado; deferido em parte: a natureza muda.</p>
${L.length ? L.map(r => `<article class="rec ${r.status}"><div class="rechead"><div><b>${esc(nomeAluno(r.matricula_id))}</b> · ${alvoRec(r, G.condutas)}</div><div>${pill(...ST_REC[r.status])}</div></div>
<p class="note">Aberto em ${esc(fmtDT(r.criado_em))} · valor contestado: <b>${esc(valRec(r, r.valor_anterior))}</b>${r.doc_caminho ? ` · <a href="#" data-rdoc="${esc(r.doc_caminho)}"><i class="fas fa-paperclip"></i> ${esc(r.doc_nome || 'anexo')}</a>` : ''}</p>
<blockquote>${esc(r.texto)}</blockquote>
${r.status === 'pendente' ? `<form class="recdec" data-rid="${r.id}"><div class="grid"><label>Decisão<select name="st" required><option value="">Escolha</option><option value="deferido">Deferido</option><option value="parcial">Deferido em parte</option><option value="indeferido">Indeferido</option></select></label>
<label class="rnovo" hidden>${r.tipo === 'nota' ? `Nova nota (máx. ${COMP.find(c => c.k === r.alvo)?.max ?? 100})<input name="v" type="text" inputmode="decimal">` : `Nova natureza<select name="v"><option value="">Escolha</option>${NATUREZAS.filter(n => n.p && n.k !== r.valor_anterior).map(n => `<option value="${n.k}">${n.t} (${n.p} pontos)</option>`).join('')}</select>`}</label>
<label class="full">Fundamentação da decisão<textarea name="d" rows="2" required></textarea></label></div><div class="row"><button class="btn red mini"><i class="fas fa-gavel"></i> Registrar decisão</button></div></form>`
  : `<p class="note">Decidido em ${esc(fmtDT(r.decidido_em))}${r.valor_novo ? ` · novo valor: <b>${esc(valRec(r, r.valor_novo))}</b>` : ''}</p><blockquote class="dec">${esc(r.decisao || '')}</blockquote>`}</article>`).join('') : '<p class="note">Nenhum recurso nesta turma.</p>'}</section>`;
}
function bindRecursos() {
  $$('[data-rdoc]').forEach(a => a.onclick = async e => { e.preventDefault(); try { const d = await run(async () => must(await sb.storage.from('documentos').createSignedUrl(a.dataset.rdoc, 300))); window.open(d.signedUrl, '_blank', 'noopener') } catch (err) { } });
  $$('form.recdec').forEach(f => {
    const st = f.querySelector('[name=st]'), nv = f.querySelector('.rnovo');
    st.onchange = () => { const r = G.recursos.find(x => x.id === f.dataset.rid); nv.hidden = !(st.value === 'parcial' || st.value === 'deferido' && r.tipo === 'nota') };
    f.onsubmit = async e => {
      e.preventDefault();
      const r = G.recursos.find(x => x.id === f.dataset.rid), v = nv.hidden ? null : f.querySelector('[name=v]').value.trim();
      if (!nv.hidden && !v) return toast(r.tipo === 'nota' ? 'Informe a nova nota.' : 'Escolha a nova natureza.', true);
      if (!confirm(`Registrar a decisão "${ST_REC[st.value][1]}" no recurso de ${nomeAluno(r.matricula_id)}? Não dá para mudar depois.`)) return;
      try { await run(async () => must(await sb.rpc('decidir_recurso', { p_id: r.id, p_status: st.value, p_decisao: f.querySelector('[name=d]').value, p_valor: v })), 'Decisão registrada.') } catch (err) { return }
      await reload();
    };
  });
}

/* recursos do processo seletivo (R01, seção 5): registro da decisão pela CIS */
function recSelCard(c, modo) {
  const L = G.recSel.filter(r => r.candidato_id === c.id), etapa = modo === 'entrev' ? 'final' : 'pre';
  const atual = etapa === 'pre' ? c.pre : finalRes(c);
  return `<h3>Recursos do processo seletivo</h3>
${L.length ? `<div class="scroll"><table><thead><tr><th>Quando</th><th>Etapa</th><th>Decisão</th><th>Resultado</th><th>Justificativa</th><th>Referência</th></tr></thead><tbody>${L.map(r => `<tr><td>${esc(fmtDT(r.em))}</td><td>${r.etapa === 'pre' ? 'Pré-qualificação' : 'Resultado final'}</td><td>${pill(r.decisao === 'deferido' ? 'apto' : 'inapto', r.decisao === 'deferido' ? 'Deferido' : 'Indeferido')}</td>
<td>${r.decisao === 'deferido' ? `${pill(r.resultado_anterior || '', ({ apto: 'Apto', inapto: 'Inapto', pendencia: 'Pendência' })[r.resultado_anterior] || '–')} → ${pill(r.resultado_novo)}` : '<span class="note">mantido</span>'}</td><td>${esc(r.justificativa)}</td><td>${esc(r.referencia)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nenhum recurso registrado para este candidato.</p>'}
<details class="recsel"><summary>Registrar decisão de recurso (${etapa === 'pre' ? 'pré-qualificação' : 'resultado final'})</summary>
<p class="note">O candidato recorre por e-mail à CIS/Sinesp ou pelo SEI, no prazo do edital. Registre aqui a decisão: se mudar o resultado, a página guarda o anterior e mostra ao candidato que o resultado foi revisto após recurso, com a justificativa. Resultado atual: ${pill(atual)}.</p>
<form id="fRecSel" data-etapa="${etapa}"><div class="grid"><label>Decisão<select id="rsDec" required><option value="">Escolha</option><option value="deferido">Deferido (muda o resultado)</option><option value="indeferido">Indeferido (mantém)</option></select></label>
<label id="rsNovoL" hidden>Novo resultado<select id="rsNovo"><option value="apto">Apto</option><option value="inapto">Inapto</option></select></label>
<label>Referência do recurso<input type="text" id="rsRef" required placeholder="E-mail de 12/03 ou SEI nº 08020.000000/2027-00"></label>
<label class="full">Justificativa (aparece para o candidato)<textarea id="rsJust" rows="2" required></textarea></label></div>
<div class="row"><button class="btn red mini"><i class="fas fa-gavel"></i> Registrar decisão</button></div></form></details>`;
}
function bindRecSel(c) {
  const f = $('#fRecSel'); if (!f) return;
  $('#rsDec').onchange = e => { $('#rsNovoL').hidden = e.target.value !== 'deferido' };
  f.onsubmit = async e => {
    e.preventDefault();
    const etapa = f.dataset.etapa, dec = $('#rsDec').value, novo = dec === 'deferido' ? $('#rsNovo').value : null, ant = etapa === 'pre' ? c.pre || null : finalRes(c) || null;
    if (dec === 'deferido' && novo === ant) return toast('O novo resultado é igual ao atual. Se o recurso não muda o resultado, registre como indeferido.', true);
    if (!confirm(`Registrar o recurso de ${c.nome} como ${dec}?${novo ? ` O resultado ${etapa === 'pre' ? 'da pré-qualificação' : 'final'} passa a ${novo}.` : ''}`)) return;
    try {
      await run(async () => {
        must(await sb.from('recursos_selecao').insert({ candidato_id: c.id, etapa, decisao: dec, resultado_anterior: ant, resultado_novo: novo, justificativa: $('#rsJust').value.trim(), referencia: $('#rsRef').value.trim(), por: G.user.id }));
        if (novo && etapa === 'pre') must(await sb.from('candidatos').update({ pre_status: novo, pre_motivo: 'Revisto após recurso: ' + $('#rsJust').value.trim() }).eq('id', c.id));
      }, 'Decisão do recurso registrada.');
    } catch (err) { return }
    await reload();
  };
}

/* ======================= encerramento: relatórios, relação de discentes e avaliação de reação ======================= */
let docxLib = null;
const carregaDocx = () => docxLib || (docxLib = import('https://cdn.jsdelivr.net/npm/docx@9.16.2/+esm').catch(e => { docxLib = null; throw new Error('Não foi possível carregar o gerador de documentos. Verifique a internet e tente de novo.') }));
let brasaoBuf = null;
const carregaBrasao = async () => brasaoBuf || (brasaoBuf = await (await fetch('assets/brasao.png')).arrayBuffer());
const nomeArq = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '');
async function baixaDocx(doc, nome) { const D = await carregaDocx(); download(nome, await D.Packer.toBlob(doc)) }
const acaoNome = () => `${CURSO_NOME} – ${G.turma.nome}`;
const hojeExt = () => dataExtenso(new Date().toLocaleDateString('en-CA', { timeZone: TZ }));
const cidadeTurma = () => (G.turma.local || '').split('/')[0].trim() || 'Brasília';
// dias e carga de cada componente no QTS da turma
const diasDaDisc = c => diasTurma().filter((iso, n) => (G.qts.dias[n] || []).some(x => x && x.d === c));
const cargaDisc = c => cargaQts(G.qts, diasTurma().length)[c] || DISC.find(d => d.c === c)?.h || 0;
// vagas de docente ligadas a contas, por disciplina
const slotsDocentes = () => DISC.flatMap(d => ['d1', 'd2'].slice(0, d.doc).map(f => ({ c: d.c, f, ...slot(G.docentes.disc?.[d.c]?.[f]) }))).filter(x => x.user_id);
const meusSlots = () => slotsDocentes().filter(x => x.user_id === G.user?.id);
const relDe = (tipo, disc = '', autor) => G.relatorios.find(r => r.tipo === tipo && r.disc === disc && (!autor || r.autor === autor));
// situação final e resumo da turma
function situacoes() {
  const enc = cursoEncerrado();
  return alunosTurma().map(({ m, c }) => ({ m, c, sit: situacaoFinal(m, notasDe(m.id), resumoFreq(G.qts, diasTurma(), freqDe(m.id)), enc) }));
}
function resumoTurma(L) {
  const n = s => L.filter(x => x.sit === s).length;
  return { matriculados: L.length, aprovados: n('Aprovado'), reprovados: n('Reprovado'), ausentes: n('Ausente'), desistentes: n('Desistente'), desligados: n('Desligado'), concluintes: n('Aprovado'), andamento: n('Em andamento') + n('Em recuperação') };
}
const PILL_SIT = { Aprovado: 'apto', Reprovado: 'inapto', Desligado: 'inapto', Desistente: 'inapto', Ausente: 'inapto' };

// dados da turma para os textos sugeridos e o pedido para IA
function ctxRel() {
  const rs = resumoReacao(G.reacoes.map(x => x.respostas));
  return { acao: acaoNome(), periodo: periodoExtenso(diasTurma()), local: G.turma.local || '', dias: diasTurma(), qts: G.qts, docentes: G.docentes, slot,
    alunos: situacoes().map(({ m, c, sit }) => ({ nome: c.nome, sit, ativa: m.situacao === 'ativa', notas: notasDe(m.id), freq: resumoFreq(G.qts, diasTurma(), freqDe(m.id)) })),
    condutas: G.condutas, recursos: G.recursos, reacao: G.reacoes.length ? rs : null, nReacao: G.reacoes.length, cargaDisc, diasDaDisc };
}
// pessoa do relatório: o que a página não sabe sai para completar no Word
const pessoaRel = (nome, email) => ({ nome: nome || '[nome completo]', email: email || '[e-mail]', telefone: '[telefone]', escolaridade: '' });
// cada relatório: rascunho em Word, pedido para IA e, se quiser, o PDF assinado
const DOCS = {
  coord: { tipo: 'coordenador', disc: '', titulo: 'Relatório de atividade do(a) coordenador(a)' },
  final: { tipo: 'final', disc: '', titulo: 'Relatório final da coordenação' } };
const docInfo = id => id.startsWith('doc:') ? { tipo: 'docente', disc: id.split(':')[1], autor: id.split(':')[2], titulo: `Relatório de atividade docente – ${discCompleto(id.split(':')[1])}` } : DOCS[id];
const relDoId = id => { const i = docInfo(id); return relDe(i.tipo, i.disc, i.tipo === 'docente' ? i.autor : undefined) };
function docCard(id, sub, extra = '') {
  const i = docInfo(id), r = relDoId(id), a = r?.dados?.assinado, meu = i.tipo !== 'docente' || i.autor === G.user.id || isCis();
  return `<article class="doccard"><div class="dchead"><div><b>${esc(i.titulo)}</b>${sub ? `<br><span class="note">${sub}</span>` : ''}</div>
<div>${a ? pill('apto', 'PDF assinado enviado') : pill('', 'Sem PDF assinado')}</div></div>${extra}
<div class="row"><button type="button" class="btn red" data-rascunho="${id}"><i class="fas fa-file-word"></i> Baixar rascunho (.docx)</button>
<button type="button" class="btn ghost" data-ia="${id}"><i class="fas fa-wand-magic-sparkles"></i> Copiar pedido para IA</button>
${meu ? `<label class="btn ghost"><i class="fas fa-file-signature"></i> ${a ? 'Trocar' : 'Enviar'} PDF assinado<input type="file" accept=".pdf" hidden data-pdf="${id}"></label>` : ''}
${a ? `<a href="#" data-verpdf="${esc(a.caminho)}"><i class="fas fa-file-pdf"></i> ${esc(a.nome)}</a> <span class="note">${esc(fmtDT(a.em))}</span>` : ''}</div></article>`;
}
const AJUDA_DOCS = `<p class="note"><i class="fas fa-circle-info"></i> O <b>rascunho</b> sai no modelo do SEI, já redigido com os dados da página (QTS, frequência, notas, conduta, recursos e avaliação de reação). O que a página não sabe vem <mark>[entre colchetes, em amarelo]</mark> para você completar no Word. Se preferir, <b>copie o pedido para IA</b>: ele leva os dados e as perguntas do modelo; cole numa IA (por exemplo, o Claude), revise a resposta e cole no Word. Depois de assinar, enviar o PDF aqui é opcional, para deixar o documento guardado com a turma.</p>`;

function meuRelatorioCard() {
  const L = meusSlots(), vistos = new Set();
  return `<section class="card"><h2>Meu relatório de atividade docente – ${esc(G.turma.nome)}</h2>
<p class="lead">Um relatório por disciplina em que você é docente nesta turma, no modelo do processo SEI.</p>${AJUDA_DOCS}
${L.filter(x => !vistos.has(x.c) && vistos.add(x.c)).map(x => docCard(`doc:${x.c}:${G.user.id}`, `${cargaDisc(x.c)} h/a · ${esc(periodoExtenso(diasDaDisc(x.c)))}`)).join('') || '<p class="note">Você não está designado como docente em nenhuma disciplina desta turma.</p>'}</section>`;
}

function encerrCard() {
  const L = situacoes(), R = resumoTurma(L), semNasc = L.filter(x => !x.c.nasc).length, SD = slotsDocentes();
  const rs = resumoReacao(G.reacoes.map(r => r.respostas)), esc5 = REACAO.filter(q => q.tipo === 'escala');
  const fotos = relDe('final')?.dados?.fotos || [];
  return `<section class="card"><h2>Encerramento da ${esc(G.turma.nome)}</h2>
<p class="lead">Documentos de encerramento no modelo do processo SEI, montados com os dados da página: relação de discentes, avaliação de reação, relatórios de atividade (coordenador e docentes) e relatório final da coordenação.</p>
${cursoEncerrado() ? '' : `<p class="warnbox amber"><i class="fas fa-circle-info"></i> A turma termina em ${fmt(G.turma.fim)}. Até lá, as situações e os números abaixo são parciais.</p>`}
<h3>1. Situação final e relação de discentes</h3>
<p class="note">${R.matriculados} matriculado(s): ${R.aprovados} aprovado(s), ${R.reprovados} reprovado(s), ${R.ausentes} ausente(s), ${R.desistentes} desistente(s), ${R.desligados} desligado(s)${R.andamento ? `, ${R.andamento} ainda em andamento` : ''}.</p>
${semNasc ? `<p class="warnbox amber"><i class="fas fa-cake-candles"></i> ${semNasc} aluno(s) sem data de nascimento. Eles veem um aviso na própria área para completar; até lá, a coluna sai em branco.</p>` : ''}
${L.length ? `<div class="scroll"><table><thead><tr><th>Aluno</th><th>Órgão</th><th>Nascimento</th><th>Situação final</th></tr></thead><tbody>${L.map(({ c, sit }) => `<tr><td>${esc(c.nome)}</td><td>${esc(c.inst)}</td><td>${c.nasc ? fmt(c.nasc) : '<span class="note">falta</span>'}</td><td>${pill(PILL_SIT[sit] ?? '', sit)}</td></tr>`).join('')}</tbody></table></div>` : semAlunos()}
<div class="row"><button type="button" class="btn red" id="encRel" ${L.length ? '' : 'disabled'}><i class="fas fa-file-excel"></i> Relação de discentes (.xlsx)</button></div>
<h3>2. Avaliação de reação</h3>
<p class="note">Questionário sem identificação (PPC 12.3), no modelo da Senasp, sem a pergunta do nome. Abre para os alunos matriculados no último dia do curso (${fmt(G.turma.fim)}), na etapa Curso deles. <b>${G.reacoes.length} de ${G.mats.filter(m => m.situacao === 'ativa').length}</b> responderam.</p>
${G.reacoes.length ? `<div class="scroll"><table><thead><tr><th>Pergunta</th><th class="n">Média (1 a 5)</th></tr></thead><tbody>${esc5.map(q => `<tr><td>${esc(q.t)}</td><td class="n">${rs[q.k].media == null ? '–' : fmtPts(Math.round(rs[q.k].media * 100) / 100)}</td></tr>`).join('')}</tbody></table></div>` : ''}
<div class="row"><button type="button" class="btn ghost" id="encReac" ${G.reacoes.length ? '' : 'disabled'}><i class="fas fa-file-excel"></i> Resultado da avaliação de reação (.xlsx)</button></div>
<h3>3. Relatórios</h3>${AJUDA_DOCS}
${docCard('final', 'Capa, sumário, identificação, objetivos do PPC, corpo docente, discentes e quadro resumo saem completos; apresentação, atividades, aspectos e alterações vêm redigidos para revisar.', `
<div class="fotos">${fotos.map((f, i) => `<figure><img data-foto="${esc(f.caminho)}" alt=""><input type="text" data-leg="${i}" value="${esc(f.legenda || '')}" placeholder="Legenda" aria-label="Legenda da foto ${i + 1}"><button type="button" class="linkbtn" data-rmfoto="${i}">remover</button></figure>`).join('')}</div>
<label class="btn ghost mini"><i class="fas fa-image"></i> ${fotos.length ? 'Adicionar mais fotos' : 'Adicionar fotos ao mural (opcional)'}<input type="file" id="fotoUp" accept=".jpg,.jpeg,.png" multiple hidden></label>`)}
${docCard('coord', `Coordenador(a): ${esc(slot(G.docentes.coordenador).nome || 'não definido em Instrutores')}`)}
<h4>Docentes</h4>
${SD.length ? SD.map(x => docCard(`doc:${x.c}:${x.user_id}`, `${esc(x.nome || '')} · ${cargaDisc(x.c)} h/a`)).join('') : '<p class="note">Nenhum docente ligado a conta na aba Instrutores.</p>'}
</section>`;
}

const fotosFinal = () => relDe('final')?.dados?.fotos || [];
const salvarRel = (id, dados, msg) => { const i = docInfo(id); return run(async () => must(await sb.rpc('salvar_relatorio', { p_turma: G.turma.id, p_tipo: i.tipo, p_disc: i.disc, p_dados: dados, p_concluido: !!dados.assinado })), msg) };
async function rascunho(id) {
  const i = docInfo(id), ctx = ctxRel(), D = await carregaDocx(), brasao = await carregaBrasao(), data = hojeExt(), cidade = cidadeTurma();
  if (i.tipo === 'final') return docxFinal({ textos: sugFinal(ctx), fotos: fotosFinal(), cidadeUF: (G.turma.local || '').replace('/', ' – '), local: G.turma.local || '', cidade, data: new Date().toLocaleDateString('pt-BR', { timeZone: TZ }) });
  const coord = i.tipo === 'coordenador', sl = coord ? slot(G.docentes.coordenador) : slotsDocentes().find(x => x.c === i.disc && x.user_id === i.autor) || {};
  const doc = relAtividade(D, { tipo: i.tipo, brasao, acao: acaoNome(), disciplina: coord ? '' : discCompleto(i.disc), periodo: periodoExtenso(coord ? diasTurma() : diasDaDisc(i.disc)), local: G.turma.local || '',
    participantes: G.mats.length, carga: coord ? CARGA_TOTAL : cargaDisc(i.disc), pessoa: pessoaRel(sl.nome, sl.user_id === G.user.id ? G.user.email : ''),
    textos: coord ? sugCoord(ctx) : sugDocente(ctx, i.disc, sl.nome), cidade, data });
  await baixaDocx(doc, `CISCAD_${nomeArq(G.turma.nome)}_relatorio_${coord ? 'coordenador' : 'docente_' + i.disc + '_' + nomeArq(sl.nome || '')}.docx`);
}
function pedidoIA(id) {
  const i = docInfo(id), ctx = ctxRel();
  const sl = i.tipo === 'docente' ? slotsDocentes().find(x => x.c === i.disc && x.user_id === i.autor) || {} : {};
  return promptIA(i.tipo, ctx, { c: i.disc, autor: sl.nome || '' });
}
function bindDocs() {
  $$('[data-rascunho]').forEach(b => b.onclick = async () => { b.disabled = true; try { await rascunho(b.dataset.rascunho) } catch (e) { toast(errMsg(e), true) } finally { b.disabled = false } });
  $$('[data-ia]').forEach(b => b.onclick = async () => {
    const txt = pedidoIA(b.dataset.ia);
    try { await navigator.clipboard.writeText(txt); toast('Pedido copiado. Cole numa IA, revise a resposta e cole no rascunho do Word.') }
    catch (e) { const dlg = document.createElement('dialog'); dlg.className = 'dlg'; dlg.innerHTML = `<h3>Pedido para IA</h3><p class="note">Selecione tudo e copie (Ctrl+C).</p><textarea rows="14" style="width:100%">${esc(txt)}</textarea><div class="row"><button class="btn ghost">Fechar</button></div>`; document.body.append(dlg); dlg.querySelector('button').onclick = () => dlg.remove(); dlg.showModal(); dlg.querySelector('textarea').select() }
  });
  $$('[data-pdf]').forEach(inp => inp.onchange = async () => {
    const f = inp.files[0], id = inp.dataset.pdf; if (!f) return;
    if (f.size > 20 * 1024 * 1024) return toast('O PDF pode ter até 20 MB.', true);
    const r = relDoId(id), dados = { ...(r?.dados || {}) }, i = docInfo(id);
    try {
      await run(async () => {
        const path = `${G.user.id}/relatorios/${G.turma.id}/assinado_${i.tipo}${i.disc ? '_' + i.disc : ''}_${Date.now()}.pdf`;
        must(await sb.storage.from('documentos').upload(path, f, { contentType: 'application/pdf', upsert: false }));
        dados.assinado = { caminho: path, nome: f.name, em: new Date().toISOString() };
        must(await sb.rpc('salvar_relatorio', { p_turma: G.turma.id, p_tipo: i.tipo, p_disc: i.disc, p_dados: dados, p_concluido: true }));
      }, 'PDF assinado guardado.');
    } catch (e) { return }
    await reload();
  });
  $$('[data-verpdf]').forEach(a => a.onclick = async e => { e.preventDefault(); try { const d = await run(async () => must(await sb.storage.from('documentos').createSignedUrl(a.dataset.verpdf, 300))); window.open(d.signedUrl, '_blank', 'noopener') } catch (err) { } });
}
const bindRelForms = bindDocs;
async function docxFinal(dados) {
  const D = await carregaDocx(), L = situacoes(), R = resumoTurma(L), coord = slot(G.docentes.coordenador).nome || '[nome do(a) coordenador(a)]';
  const docentes = [[coord, 'Coordenação', `${CARGA_TOTAL} h/a`, 'Coordenador(a)'], ...DISC.flatMap(d => ['d1', 'd2'].slice(0, d.doc).map(f => slot(G.docentes.disc?.[d.c]?.[f])).filter(x => x.nome).map(x => [x.nome, discCompleto(d.c), `${cargaDisc(d.c)} h/a`, d.doc === 1 ? 'Palestrante' : 'Docente']))];
  const fotos = [];
  for (const f of dados.fotos || []) {
    try {
      const u = must(await sb.storage.from('documentos').createSignedUrl(f.caminho, 300)).signedUrl, buf = await (await fetch(u)).arrayBuffer();
      const bmp = await createImageBitmap(new Blob([buf])); fotos.push({ data: buf, w: bmp.width, h: bmp.height, legenda: f.legenda, tipo: /\.png$/i.test(f.caminho) ? 'png' : 'jpg' });
    } catch (e) { toast('Uma foto não pôde ser carregada e ficou de fora.', true) }
  }
  const dias = diasTurma();
  const doc = relFinal(D, { brasao: await carregaBrasao(), cursoTitulo: acaoNome(), coordenador: coord, cidadeUF: dados.cidadeUF, ano: G.turma.fim.slice(0, 4),
    ident: { nome: CURSO_NOME, demandante: 'CGSinesp/DGI/Senasp', publico: 'Profissionais do Sistema Único de Segurança Pública', carga: `${CARGA_TOTAL} h/a`, inicio: fmt(dias[0] || G.turma.inicio), fim: fmt(dias[dias.length - 1] || G.turma.fim),
      vagas: String(G.turma.vagas), participantes: `${R.matriculados} discentes`, local: dados.local, coordenador: coord },
    objGeral: OBJ_GERAL, objEspec: OBJ_ESPEC, textos: dados.textos, docentes,
    discentes: L.map(({ c, sit }) => [c.nome, c.cpf, c.cargo, c.inst, ufDe(c.mun), sit]).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR')), resumo: R, fotos, cidade: dados.cidade, data: dados.data });
  await baixaDocx(doc, `CISCAD_${nomeArq(G.turma.nome)}_relatorio_final.docx`);
}
function bindEncerr() {
  const b = $('#encRel'); if (!b) return;
  b.onclick = async () => {
    b.disabled = true;
    try {
      const ExcelJS = await carregaExcelJS(), L = situacoes().sort((x, y) => x.c.nome.localeCompare(y.c.nome, 'pt-BR'));
      const buf = await relacaoDiscentes(ExcelJS, { brasao: await carregaBrasao(), titulo: acaoNome(), local: G.turma.local || '', periodo: periodoExtenso(diasTurma()),
        linhas: L.map(({ c, sit }) => [c.cpf, c.nome, c.nasc ? new Date(c.nasc + 'T12:00:00Z') : null, c.cargo, c.inst, ufDe(c.mun), c.email, c.tel, sit]) });
      download(`CISCAD_${nomeArq(G.turma.nome)}_relacao_de_discentes.xlsx`, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    } catch (e) { toast(errMsg(e), true) } finally { b.disabled = false }
  };
  const br = $('#encReac'); if (br) br.onclick = async () => {
    br.disabled = true;
    try {
      const ExcelJS = await carregaExcelJS(), resps = G.reacoes.map(r => ({ ...r.respostas, _data: fmt(r.data) }));
      const buf = await planilhaReacao(ExcelJS, { titulo: `Avaliação de reação – ${acaoNome()}`, perguntas: REACAO, disciplinas: DISC_REACAO.map(d => ({ c: d.c, nome: discCompleto(d.c) })), respostas: resps, resumo: resumoReacao(resps) });
      download(`CISCAD_${nomeArq(G.turma.nome)}_avaliacao_de_reacao.xlsx`, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    } catch (e) { toast(errMsg(e), true) } finally { br.disabled = false }
  };
  // mural de fotos do relatório final
  $$('img[data-foto]').forEach(async img => { try { img.src = must(await sb.storage.from('documentos').createSignedUrl(img.dataset.foto, 600)).signedUrl } catch (e) { } });
  const dadosFinal = () => ({ ...(relDe('final')?.dados || {}), fotos: fotosFinal().map((f, i) => ({ ...f, legenda: $(`[data-leg="${i}"]`)?.value.trim() ?? f.legenda })) });
  $$('[data-leg]').forEach(inp => inp.onchange = async () => { try { await salvarRel('final', dadosFinal(), 'Legenda salva.') } catch (e) { } });
  const up = $('#fotoUp'); if (up) up.onchange = async e => {
    const arqs = [...e.target.files]; if (!arqs.length) return;
    if (arqs.some(a => a.size > 8 * 1024 * 1024)) return toast('Cada foto pode ter até 8 MB.', true);
    const dados = dadosFinal();
    try {
      await run(async () => {
        for (const a of arqs) { const path = `${G.user.id}/relatorios/${G.turma.id}/${Date.now()}_${a.name.replace(/[^\w.\-]+/g, '_')}`; must(await sb.storage.from('documentos').upload(path, a, { contentType: a.type || undefined, upsert: false })); dados.fotos.push({ caminho: path, legenda: a.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') }) }
        must(await sb.rpc('salvar_relatorio', { p_turma: G.turma.id, p_tipo: 'final', p_disc: '', p_dados: dados, p_concluido: !!dados.assinado }));
      }, `${arqs.length} foto(s) adicionada(s).`);
    } catch (err) { return }
    await reload();
  };
  $$('[data-rmfoto]').forEach(x => x.onclick = async () => { const dados = dadosFinal(); dados.fotos.splice(+x.dataset.rmfoto, 1); try { await salvarRel('final', dados, 'Foto removida.') } catch (err) { return } await reload() });
}

/* avaliação de reação do aluno (anônima) */
function reacaoAluno() {
  if (!G.minhaMat || G.minhaMat.situacao !== 'ativa') return '';
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  if (G.reacaoFeita) return `<section class="card"><h2>Avaliação de reação</h2><p class="note"><i class="fas fa-check"></i> Você já respondeu. Obrigado!</p></section>`;
  if (hoje < G.turma.fim) return `<section class="card"><h2>Avaliação de reação</h2><p class="note">Abre no último dia do curso (${fmt(G.turma.fim)}). As respostas não são identificadas.</p></section>`;
  const opc = (q) => `<div class="chips" role="radiogroup">${q.op.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<label class="chip"><input type="radio" name="rq_${q.k}" value="${esc(v)}" required><span>${esc(l)}</span></label>` }).join('')}</div>`;
  return `<section class="card"><h2>Avaliação de reação</h2><p class="lead">Questionário sem identificação (PPC 12.3): sua resposta não fica ligada ao seu nome nem à sua conta. Responda uma vez só.</p>
<form id="fReac">${REACAO.map((q, i) => `<fieldset class="rq"><legend>${i + 1}. ${esc(q.t)}</legend>${q.tipo === 'texto' ? `<input type="text" name="rq_${q.k}" maxlength="${q.k === 'palavra' ? 40 : 120}" required>` : q.tipo === 'longo' ? `<textarea name="rq_${q.k}" rows="3" required></textarea>`
  : q.tipo === 'matriz' ? `<table class="rmat"><thead><tr><th></th>${['5', '4', '3', '2', '1'].map(n => `<th>${n}</th>`).join('')}</tr></thead><tbody>${DISC_REACAO.map(d => `<tr><td>${esc(discCompleto(d.c))}</td>${['5', '4', '3', '2', '1'].map(n => `<td><input type="radio" name="rq_${q.k}_${d.c}" value="${n}" required aria-label="${esc(d.n)}: ${n}"></td>`).join('')}</tr>`).join('')}</tbody></table><p class="note">5 = muito bom … 1 = muito ruim</p>` : opc(q)}</fieldset>`).join('')}
<div class="row"><button class="btn red"><i class="fas fa-paper-plane"></i> Enviar avaliação</button></div></form></section>`;
}
function bindReacao() {
  const f = $('#fReac'); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const val = n => f.querySelector(`[name="${n}"]:checked`)?.value ?? f.querySelector(`[name="${n}"]:not([type=radio])`)?.value.trim();
    const resp = {};
    REACAO.forEach(q => { resp[q.k] = q.tipo === 'matriz' ? Object.fromEntries(DISC_REACAO.map(d => [d.c, val(`rq_${q.k}_${d.c}`)])) : val('rq_' + q.k) });
    if (!confirm('Enviar a avaliação de reação? Não dá para mudar depois.')) return;
    try { await run(async () => must(await sb.rpc('enviar_reacao', { p_turma: G.turma.id, p_resp: resp })), 'Avaliação enviada. Obrigado!') } catch (err) { return }
    await reload();
  };
}

/* etapa "Curso" do aluno matriculado */
function cursoAluno() {
  const M = G.minhaMat, dias = diasTurma(), fr = resumoFreq(G.qts, dias, G.minhasFreqs), notas = Object.fromEntries(G.minhasNotas.map(n => [n.componente, n.pontos == null ? null : +n.pontos]));
  const s = situacaoNotas(notas, { desligada: M.situacao !== 'ativa', freqReprovado: freqReprova(fr) });
  const turnos = turnosComAula(G.qts, dias), hoje = new Date().toISOString().slice(0, 10);
  const reg = t => G.minhasFreqs.find(f => f.data === t.iso && f.turno === t.turno) || {};
  return `<section class="card"><h2>Curso: ${esc(G.turma.nome)}</h2>
<p class="lead">Você está matriculado no CISCAD, de ${fmt(G.turma.inicio)} a ${fmt(G.turma.fim)}. Aqui ficam o quadro de aulas, a sua frequência e as suas notas.</p>
${M.situacao === 'ativa' && fr.reprovado && !cursoEncerrado() ? `<p class="warnbox amber"><i class="fas fa-triangle-exclamation"></i> Atenção à frequência: ${esc(fr.motivo)}. Se a falta tiver justificativa, envie o documento abaixo; a coordenação decide.</p>` : ''}
${M.situacao !== 'ativa' ? `<p class="warnbox"><i class="fas fa-user-slash"></i> Matrícula encerrada (desligamento)${M.desligamento ? ': ' + esc(M.desligamento) : ''}.</p>` : ''}
<div class="placar"><div><span>Situação</span><b>${esc(s.t)}</b></div><div><span>Pontos</span><b>${s.total == null ? '–' : fmtPts(s.total)} <small>de 100</small></b></div><div><span>Faltas</span><b>${fr.horasFalta} h <small>limite ${fr.limTotal} h</small></b></div></div>
<h3>Quadro de aulas (QTS)</h3>${qtsTabela(G.qts, dias)}
<h3>Frequência</h3><p class="note">Atraso acima de 15 minutos, saída antecipada ou ausência contam falta nas horas-aula perdidas (PPC 15.3). Faltou? Envie o documento que justifica a falta (atestado, ofício etc.) no turno correspondente. Quem decide se a falta é justificada é a coordenação do curso. Falta não justificada reprova (PPC 15.3).</p>
<div class="scroll"><table><thead><tr><th>Turno</th><th>Presença</th><th>Justificativa</th></tr></thead><tbody>
${turnos.map(t => { const f = reg(t); return `<tr><td>${esc(rotTurno(t))}</td><td>${f.status === 'P' ? pill('apto', 'Presente') : f.status === 'F' ? pill(f.justificada ? 'wait' : 'inapto', rotFalta(t, f) + (f.justificada ? ' · justificada' : '')) : `<span class="note">${t.iso > hoje ? 'Ainda não ocorreu' : 'Não lançada'}</span>`}${f.obs ? `<br><span class="note">${esc(f.obs)}</span>` : ''}</td>
<td>${f.doc_nome ? `<span class="note"><i class="fas fa-paperclip"></i> ${esc(f.doc_nome)} · ${fmtDT(f.doc_em)}</span> ` : ''}${M.situacao === 'ativa' && t.iso <= hoje && f.status !== 'P' ? `<label class="btn ghost mini"><i class="fas fa-upload"></i> ${f.doc_nome ? 'Trocar' : 'Enviar'} documento<input type="file" hidden data-jus="${t.iso}|${t.turno}" accept=".pdf,.jpg,.jpeg,.png"></label>` : ''}</td></tr>` }).join('')}
</tbody></table></div>
<h3>Notas</h3><div class="scroll"><table><thead><tr><th>Componente</th><th class="n">Pontos</th><th class="n">Máximo</th></tr></thead><tbody>
${COMP.filter(c => c.k !== 'rec' || notas.rec != null || s.k === 'rec').map(c => `<tr><td>${esc(c.t)} <span class="note">· ${esc(c.n)}</span></td><td class="n ${notas[c.k] != null && c.k !== 'rec' && notas[c.k] < c.max * 0.5 ? 'baixo' : ''}">${fmtPts(notas[c.k])}</td><td class="n">${c.max}</td></tr>`).join('')}
</tbody></table></div>
${condutaAluno()}${recursosAluno()}</section>${reacaoAluno()}`;
}
function condutaAluno() {
  const L = G.minhasCond || [], r = resumoConduta(L);
  return `<h3>Conduta</h3><p class="note">Pontos de conduta (PPC 16), que não se confundem com a nota: leve 10, média 25, grave 50. Conduta gravíssima ou 100 pontos levam ao desligamento. Você tem <b>${r.pontos} ponto(s)</b>.</p>
${L.length ? `<div class="scroll"><table><thead><tr><th>Quando</th><th>Natureza</th><th>O que aconteceu</th><th>Ciência</th></tr></thead><tbody>${[...L].reverse().map(k => `<tr class="${k.anulada ? 'deslig' : ''}"><td>${esc(fmtDT(k.ocorrido_em))}</td><td>${esc(natNome(k.natureza))}${k.pontos ? ` <span class="note">${k.pontos} pts</span>` : ''}${k.anulada ? `<br>${pill('', 'Anulada em recurso')}` : ''}</td><td>${esc(k.descricao)}</td>
<td>${k.ciencia_em ? `<span class="note">ciente em ${esc(fmtDT(k.ciencia_em))}</span>` : `<button type="button" class="btn ghost mini" data-cien="${k.id}"><i class="fas fa-check"></i> Dar ciência</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">Nenhum registro de conduta.</p>'}`;
}
// itens que ainda podem ser contestados: nota ou conduta lançada há menos de 12 horas, sem recurso pendente
function alvosRecurso() {
  const agora = new Date(), pend = (t, a) => (G.meusRec || []).some(r => r.tipo === t && r.alvo === a && r.status === 'pendente');
  const notas = (G.minhasNotas || []).filter(n => n.pontos != null && agora <= prazoRec(n.em) && !pend('nota', n.componente)).map(n => ({ v: 'nota|' + n.componente, t: `Nota: ${compNome(n.componente)} (${fmtPts(+n.pontos)})`, ate: prazoRec(n.em) }));
  const conds = (G.minhasCond || []).filter(k => !k.anulada && agora <= prazoRec(k.em) && !pend('conduta', k.id)).map(k => ({ v: 'conduta|' + k.id, t: `Conduta ${natNome(k.natureza).toLowerCase()} de ${fmtDT(k.ocorrido_em)}`, ate: prazoRec(k.em) }));
  return [...notas, ...conds];
}
function recursosAluno() {
  const L = G.meusRec || [], alvos = alvosRecurso();
  return `<h3>Recursos</h3><p class="note">Você pode recorrer de uma nota ou de um registro de conduta por requerimento ao coordenador do curso, em até 12 horas depois que ele aparece aqui (PPC 13.1).</p>
${alvos.length ? `<form id="fRec" class="recform"><div class="grid"><label class="full">Recorrer de<select id="rAlvo" required><option value="">Escolha</option>${alvos.map(a => `<option value="${esc(a.v)}">${esc(a.t)} · prazo até ${esc(fmtDT(a.ate))}</option>`).join('')}</select></label>
<label class="full">Fundamentos do recurso<textarea id="rTexto" rows="3" required placeholder="Explique o que você contesta e por quê. Cite a tarefa, o critério ou o fato."></textarea></label>
<label class="full">Anexo (opcional: PDF, JPG ou PNG de até 10 MB)<input type="file" id="rArq" accept=".pdf,.jpg,.jpeg,.png"></label></div>
<div class="row"><button class="btn red"><i class="fas fa-paper-plane"></i> Enviar recurso</button></div></form>` : '<p class="note">Nenhuma nota ou registro de conduta dentro do prazo de recurso agora.</p>'}
${L.length ? `<div class="scroll"><table><thead><tr><th>Aberto em</th><th>Sobre</th><th>Situação</th><th>Decisão</th></tr></thead><tbody>${L.map(r => `<tr><td>${esc(fmtDT(r.criado_em))}</td><td>${alvoRec(r, G.minhasCond)}<br><span class="note">${esc(r.texto)}</span></td><td>${pill(...ST_REC[r.status])}</td>
<td>${r.status === 'pendente' ? '<span class="note">aguardando o coordenador</span>' : `${esc(r.decisao || '')}${r.valor_novo ? `<br><span class="note">novo valor: ${esc(valRec(r, r.valor_novo))}</span>` : ''}`}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}
function bindCursoAluno() {
  bindReacao();
  $$('[data-cien]').forEach(b => b.onclick = async () => { try { await run(async () => must(await sb.rpc('dar_ciencia', { p_id: b.dataset.cien })), 'Ciência registrada.') } catch (e) { return } await reload() });
  const fr = $('#fRec');
  if (fr) fr.onsubmit = async e => {
    e.preventDefault();
    const [tipo, alvo] = $('#rAlvo').value.split('|'), f = $('#rArq').files[0];
    if (f && f.size > 10 * 1024 * 1024) return toast('Arquivo acima de 10 MB.', true);
    if (!confirm('Enviar o recurso ao coordenador do curso? Depois de enviado, não dá para editar.')) return;
    try {
      await run(async () => {
        let path = null;
        if (f) { path = `${G.user.id}/recursos/${Date.now()}_${f.name.replace(/[^\w.\-]+/g, '_')}`; must(await sb.storage.from('documentos').upload(path, f, { contentType: f.type || undefined, upsert: false })) }
        must(await sb.rpc('abrir_recurso', { p_mat: G.minhaMat.id, p_tipo: tipo, p_alvo: alvo, p_texto: $('#rTexto').value, p_caminho: path, p_nome: f ? f.name : null }));
      }, 'Recurso enviado ao coordenador.');
    } catch (err) { return }
    await reload();
  };
  $$('[data-jus]').forEach(inp => inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 10 * 1024 * 1024) return toast('Arquivo acima de 10 MB.', true);
    const [data, turno] = inp.dataset.jus.split('|'), path = `${G.user.id}/justificativas/${data}_${turno === 'Manhã' ? 'manha' : 'tarde'}_${Date.now()}_${f.name.replace(/[^\w.\-]+/g, '_')}`;
    try { await run(async () => { must(await sb.storage.from('documentos').upload(path, f, { contentType: f.type || undefined, upsert: false })); must(await sb.rpc('justificar_falta', { p_mat: G.minhaMat.id, p_data: data, p_turno: turno, p_caminho: path, p_nome: f.name })) }, 'Documento enviado. A coordenação vai analisar.') } catch (err) { return }
    await reload();
  });
}

/* ======================= roteamento ======================= */
function render() {
  head();
  if (G.recovery) return authView();
  if (G.user && staff()) {
    if (!G.turma && ehEquipeCurso()) { $('#app').innerHTML = '<section class="card"><h2>Nenhuma turma ainda</h2><p class="lead">Você ainda não foi designado como coordenador ou docente de nenhuma turma. A CIS/Sinesp faz isso na aba Instrutores da turma.</p></section>'; return }
    if (!G.turma) { $('#app').innerHTML = '<section class="card"><h2>Nenhuma turma cadastrada</h2></section>' + novaTurmaCard(); bindNovaTurma(); return }
    return equipeView()
  }
  if (!G.user && G.loginAsk) return authView();
  if (!G.turma) return turmasView();
  if (!G.user) return authView();
  cand();
}
// link de confirmação ou de troca de senha vencido/inválido: o Supabase volta com #error=...&error_code=otp_expired
(() => {
  const h = new URLSearchParams((location.hash || '').replace(/^#/, '') + '&' + (location.search || '').replace(/^\?/, ''));
  const code = h.get('error_code') || h.get('error');
  if (!code) return;
  G.reenvio = /expired|otp/i.test(code + ' ' + (h.get('error_description') || ''))
    ? 'O link que você abriu venceu ou já foi usado. Se a sua conta ainda não foi confirmada, peça um novo e-mail abaixo; se já foi, é só entrar com a sua senha.'
    : 'Não foi possível usar o link do e-mail. Tente entrar com a sua senha; se a conta ainda não estiver confirmada, peça um novo e-mail abaixo.';
  G.authTab = 'entrar'; G.loginAsk = true;
  try { history.replaceState(null, '', location.pathname) } catch (e) { }
})();
async function start() {
  try {
    const { data } = await sb.auth.getSession(); G.user = data.session?.user || null;
    await loadPerfil(); await loadBase();
    if (G.pend && G.user && !staff()) { G.turma = G.turmas.find(t => t.id === G.pend) || G.turma; G.pend = null; await loadBase() }
    if (G.user && G.turma && !G.recovery) { if (staff()) await loadEquipe(); else await loadCand() }
  } catch (e) { console.error(e); toast('Não foi possível carregar os dados: ' + errMsg(e), true) }
  render();
}
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') { G.recovery = true; G.user = session?.user || null; render(); return }
  if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { const was = G.user?.id; G.user = session?.user || null; if (was !== G.user?.id) setTimeout(start, 0) }
});
$('#sair').onclick = async () => { stopAll(); await sb.auth.signOut(); G.user = null; G.perfil = null; G.me = null; G.step = 0; G.turma = null; try { localStorage.removeItem(TKEY) } catch (e) { } await start() };
async function trocarModo(aluno) {
  stopAll(); G.asAluno = aluno; G.turma = null; G.me = null; G.step = 0; G.sel = null;
  try { localStorage.setItem(MKEY, aluno ? 'aluno' : 'equipe'); localStorage.removeItem(TKEY) } catch (e) { }
  await start(); window.scrollTo(0, 0);
}
async function escolher(id) {
  stopAll(); G.step = 0; G.me = null;
  try { id ? localStorage.setItem(TKEY, id) : localStorage.removeItem(TKEY) } catch (e) { }
  G.turma = id ? G.turmas.find(t => t.id === id) : null;
  if (!G.user && id) { G.pend = id }
  try { await loadBase(); if (G.user && G.turma) { if (staff()) await loadEquipe(); else await loadCand() } } catch (e) { toast(errMsg(e), true) }
  if (G.me && G.me.inscrito) G.step = G.minhaMat ? 5 : 1;
  render(); window.scrollTo(0, 0);
}
/* lista de turmas abertas (antes da inscrição) */
function turmasView() {
  stopAll();
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  const list = G.turmas;
  $('#app').innerHTML = `<section class="card"><h2>Turmas abertas</h2><p class="lead">O CISCAD forma a equipe local que vai implantar e sustentar o Sinesp CAD na sua instituição. Escolha a turma para a qual você foi indicado.</p>
${list.length ? `<div class="turmas">${list.map(t => { const inscrito = G.minhas.includes(t.id), aberta = t.ativa && hoje <= t.inscricoes_ate; return `<article class="turma"><div><h3>${esc(t.nome)}</h3>
<p class="note"><i class="fas fa-location-dot"></i> ${esc(t.local || 'Local a definir')} · <i class="fas fa-chalkboard-user"></i> ${esc(t.forma)}</p>
<p><i class="fas fa-calendar-days"></i> ${fmt(t.inicio)} a ${fmt(t.fim)} · <i class="fas fa-users"></i> ${t.vagas} vagas</p>
<p class="note">${aberta ? `Inscrições até ${fmt(t.inscricoes_ate)}` : `Inscrições encerradas em ${fmt(t.inscricoes_ate)}`}</p>${t.observacao ? `<p class="note">${esc(t.observacao)}</p>` : ''}</div>
<div class="row">${inscrito ? `<span class="pill ok">Você está inscrito</span><button class="btn" data-turma="${t.id}">Acompanhar</button>` : aberta ? `<button class="btn red" data-turma="${t.id}"><i class="fas fa-pen-to-square"></i> Inscrever-se</button>` : '<span class="pill idle">Encerrada</span>'}</div></article>` }).join('')}</div>` : '<p class="pill idle">Nenhuma turma aberta no momento. Volte mais tarde.</p>'}
${G.user ? '' : '<div class="row" style="margin-top:14px"><span class="note">Já tem conta ou é da equipe da CIS/Sinesp?</span><button type="button" class="btn ghost" id="loginBtn"><i class="fas fa-right-to-bracket"></i> Entrar</button></div>'}</section>`;
  $$('[data-turma]').forEach(b => b.onclick = () => escolher(b.dataset.turma));
  const lb = $('#loginBtn'); if (lb) lb.onclick = () => { G.loginAsk = true; G.authTab = 'entrar'; render() };
}
start();
