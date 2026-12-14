// Textos sugeridos para os relatórios de encerramento, montados com os dados da página.
// Servem de rascunho: o relator revisa no Word. O que a página não sabe fica entre colchetes, [assim],
// e sai destacado em amarelo no .docx. Também monta o pedido para colar numa IA.
import { DISC, COMP, discCompleto, periodoExtenso, natNome, REACAO } from './curso.js';

const fmtN = v => String(Math.round(v * 10) / 10).replace('.', ',');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const lista = arr => arr.length <= 1 ? (arr[0] || '') : `${arr.slice(0, -1).join(', ')} e ${arr[arr.length - 1]}`;
const ddmm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const corta = (t, n = 220) => (t = String(t).replace(/\s+/g, ' ').trim()).length > n ? t.slice(0, n - 1) + '…' : t;

// ctx: { acao, periodo, local, dias[], qts, docentes{coordenador, disc}, slot(), alunos[{nome, sit, freq(resumoFreq), notas{comp:pts}, ativa}],
//        condutas[], recursos[], reacao (resumoReacao), nReacao, cargaDisc(c), diasDaDisc(c), cursoEncerrado }

// atividades de uma disciplina no QTS, dia a dia
function agendaDisc(ctx, c) {
  return ctx.dias.map((iso, n) => {
    const cels = (ctx.qts.dias[n] || []).map((x, k) => ({ x, h: ctx.qts.horarios[k] })).filter(({ x, h }) => x && x.d === c && !h.p);
    if (!cels.length) return null;
    const ativ = [...new Set(cels.map(({ x }) => x.a && x.a !== 'Aula' ? x.a.toLowerCase() : 'aula'))];
    return `${ddmm(iso)} (${cels.length} h/a: ${lista(ativ)})`;
  }).filter(Boolean);
}
// faltas nas horas de uma disciplina
function faltasDisc(ctx, c) {
  let h = 0, alunos = 0;
  ctx.alunos.forEach(a => { const x = a.freq?.porDisc?.[c] || 0; if (x) { h += x; alunos++ } });
  return { h, alunos };
}
// nota de um componente na turma
function notaComp(ctx, k) {
  const comp = COMP.find(x => x.k === k), vs = ctx.alunos.filter(a => a.ativa).map(a => a.notas[k]).filter(v => v != null);
  if (!comp || !vs.length) return null;
  const media = vs.reduce((s, v) => s + v, 0) / vs.length, abaixo = vs.filter(v => v < comp.max * 0.5).length;
  return { comp, n: vs.length, media, abaixo };
}
const mediaReacao = (ctx, q, c) => { const x = ctx.reacao?.[q]?.[c]; return x && x.media != null ? x : null };

/* ---------------- relatório de atividade docente ---------------- */
export function sugDocente(ctx, c, autorNome) {
  const d = DISC.find(x => x.c === c), outros = ['d1', 'd2'].map(f => ctx.slot(ctx.docentes.disc?.[c]?.[f]).nome).filter(n => n && n !== autorNome);
  const ag = agendaDisc(ctx, c), fal = faltasDisc(ctx, c), nAl = ctx.alunos.filter(a => a.ativa).length;
  const comps = COMP.filter(k => k.disc === c).map(k => notaComp(ctx, k.k)).filter(Boolean);
  const praticas = comps.map(x => `${x.comp.t.toLowerCase()} (${x.comp.max} pontos): média da turma de ${fmtN(x.media)} pontos, com ${x.n} nota(s) lançada(s)${x.abaixo ? ` e ${x.abaixo} discente(s) abaixo de 50%` : ''}`);
  const r = ['dominio', 'relacao', 'forma'].map(q => mediaReacao(ctx, q, c));
  const atividades = [
    `A ${c === 'P' ? 'palestra' : 'disciplina'} ${discCompleto(c)} foi ministrada de forma presencial, ${ag.length > 1 ? 'nos dias' : 'no dia'} ${lista(ag)}, com carga horária de ${ctx.cargaDisc(c)} h/a, conforme o Quadro de Trabalho Semanal (QTS) e o plano de disciplina${outros.length ? `, em conjunto com ${lista(outros)}, alternando a condução da aula e o acompanhamento da execução dos discentes no Ambiente de Treinamento` : ''}.`,
    `[Descreva aqui, por blocos, os conteúdos e as atividades realizadas: demonstrações, prática guiada, estudos de caso e laboratórios, com o tempo de cada bloco.]`,
    ...(praticas.length ? [`Avaliação: ${lista(praticas)}.`] : c === '05' ? ['Na disciplina 05, a prática foi feita durante a aula, sem atribuição de nota (PPC 9.7).'] : [])];
  const participacao = [`${nAl} discente(s) matriculado(s) participaram da disciplina. ${fal.h ? `Foram registradas ${fal.h} hora(s)-aula de falta nas aulas da disciplina, de ${fal.alunos} discente(s).` : 'Não houve faltas registradas nas aulas da disciplina.'} [Avalie o engajamento e a participação da turma.]`];
  const rotR = ['no domínio dos conteúdos pelos docentes', 'na relação entre docentes e discentes', 'na forma de desenvolver os conteúdos'];
  const medR = r.map((x, i) => x ? `${fmtN(x.media)} ${rotR[i]}` : null).filter(Boolean);
  const positivos = medR.length ? [`Na avaliação de reação (${ctx.nReacao} resposta(s)), a disciplina obteve média ${lista(medR)}, numa escala de 1 a 5.`, '[Complete com os pontos positivos que você observou.]'] : ['[Descreva os pontos positivos do curso.]'];
  const baixos = r.map((x, i) => x && x.media < 4 ? ['domínio dos conteúdos', 'relação docente-discentes', 'forma de desenvolver os conteúdos'][i] : null).filter(Boolean);
  return {
    atividades: atividades.join('\n'), participacao: participacao.join('\n'),
    dificuldades: 'Não houve dificuldades. [Confirme ou descreva.]', infra: 'Não houve dificuldades. [Confirme ou descreva.]',
    alteracoes: 'Sem alterações em relação ao QTS. [Confirme ou descreva.]', positivos: positivos.join('\n'),
    criticos: baixos.length ? `Na avaliação de reação, a disciplina ficou abaixo de 4 em ${lista(baixos)}. [Comente.]` : 'Não identifiquei pontos críticos. [Confirme ou descreva.]',
    sugestoes: '[Registre sugestões, se houver.]' };
}

/* ---------------- números do curso, para o coordenador e o relatório final ---------------- */
function numeros(ctx) {
  const n = s => ctx.alunos.filter(a => a.sit === s).length, mat = ctx.alunos.length;
  const cond = ctx.condutas.filter(k => !k.anulada), porNat = ['leve', 'media', 'grave', 'gravissima'].map(k => [k, cond.filter(x => x.natureza === k).length]).filter(([, q]) => q);
  const rec = ctx.recursos, recDef = rec.filter(r => ['deferido', 'parcial'].includes(r.status)).length;
  const fJ = ctx.alunos.reduce((s, a) => s + (a.freq?.fJ || 0), 0), fN = ctx.alunos.reduce((s, a) => s + (a.freq?.fN || 0), 0);
  return { mat, apr: n('Aprovado'), rep: n('Reprovado'), aus: n('Ausente'), des: n('Desistente'), desl: n('Desligado'), and: n('Em andamento') + n('Em recuperação'), cond, porNat, rec, recDef, fJ, fN };
}
const situacaoTxt = N => N.apr === N.mat ? `Todos os ${N.mat} discentes foram aprovados, sem reprovações, ausências ou desistências`
  : `Dos ${N.mat} discentes, ${N.apr} foram aprovados${N.rep ? `, ${N.rep} reprovados` : ''}${N.aus ? `, ${N.aus} ausentes` : ''}${N.des ? `, ${N.des} desistentes` : ''}${N.desl ? `, ${N.desl} desligados` : ''}${N.and ? ` e ${N.and} ainda sem resultado final` : ''}`;
const natPl = (k, q) => { const n = natNome(k).toLowerCase(); return q > 1 ? n + 's' : n };
const condTxt = N => N.cond.length ? `Foram registradas ${N.cond.length} ocorrência(s) de conduta (${lista(N.porNat.map(([k, q]) => `${q} ${natPl(k, q)}`))})` : 'Não houve registros de conduta';
const recTxt = N => N.rec.length ? `os discentes apresentaram ${N.rec.length} recurso(s), ${N.recDef} deferido(s) total ou parcialmente` : 'não houve recursos';
const escalas = ctx => REACAO.filter(q => q.tipo === 'escala').map(q => ({ q, m: ctx.reacao?.[q.k]?.media })).filter(x => x.m != null);
const rotEsc = { estrutura: 'estrutura física', coord: 'coordenação', logistica: 'apoio logístico', carga: 'carga horária', conteudos: 'conteúdos', metodologia: 'metodologia', recursos: 'recursos didáticos' };
const comentarios = (ctx, k, n = 6) => (ctx.reacao?.[k] || []).filter(t => t.length > 3 && !/^(n[aã]o|nada|nenhum|sem)\b/i.test(t)).slice(0, n).map(t => `“${corta(t)}”`);

export function sugCoord(ctx) {
  const N = numeros(ctx), E = escalas(ctx), altas = E.filter(x => x.m >= 4.5).map(x => rotEsc[x.q.k]), baixas = E.filter(x => x.m < 4).map(x => `${rotEsc[x.q.k]} (média ${fmtN(x.m)})`);
  const discs = DISC.filter(d => d.c !== 'P').map(d => discCompleto(d.c));
  const pos = comentarios(ctx, 'positivos'), apr = comentarios(ctx, 'aprimorar');
  return {
    atividades: [`Durante o período de coordenação, acompanhei a execução do curso de ${ctx.periodo}, em ${ctx.local}, conforme o Quadro de Trabalho Semanal (QTS) e o Projeto Pedagógico do Curso (PPC), com carga horária total de 40 h/a: a palestra de abertura e as disciplinas ${lista(discs)}.`,
      `Fiz o controle de frequência por turno e hora-aula (${N.fJ + N.fN ? `${N.fJ + N.fN} hora(s)-aula de falta registradas, ${N.fJ} justificada(s)` : 'sem faltas registradas'}), o acompanhamento das notas e o controle de conduta. ${condTxt(N)}, e ${recTxt(N)}. ${situacaoTxt(N)}.`,
      ctx.nReacao ? `Ao término do curso, apliquei a avaliação de reação, respondida por ${ctx.nReacao} dos ${N.mat} participantes, cujos resultados fundamentam os itens 3.6 a 3.8 deste relatório.` : '[A avaliação de reação ainda não teve respostas.]'].join('\n'),
    documentos: 'Sim. Tive acesso ao Projeto Pedagógico do Curso (PPC) e ao Quadro de Trabalho Semanal (QTS), conheci o conteúdo de ambos e os compartilhei com os demais envolvidos na ação educacional.',
    dificuldades: N.cond.length || N.desl ? `${condTxt(N)}${N.desl ? `, com ${N.desl} desligamento(s)` : ''}. [Descreva o contexto, se necessário.]` : 'Não houve dificuldades relacionadas à atuação de docentes, discentes ou palestrante. [Confirme.]',
    supervisor: '[Avalie a relação e as ações desenvolvidas com/pelo(a) Supervisor(a) de curso.]',
    alteracoes: `${N.desl || N.des ? `Houve ${N.des + N.desl} desligamento(s) de discentes. ` : ''}[Registre ajustes de horário ou de local, se houve; não houve alteração da carga horária global.]`,
    positivos: [altas.length ? `Na avaliação de reação, os participantes avaliaram com média de 4,5 ou mais (escala de 1 a 5): ${lista(altas)}.` : '', pos.length ? `Entre os comentários, destacam-se: ${pos.join('; ')}.` : '', '[Complete com os pontos positivos que você observou.]'].filter(Boolean).join('\n'),
    criticos: [baixas.length ? `Na avaliação de reação, ficaram abaixo de 4: ${lista(baixas)}.` : '', apr.length ? `Os participantes apontaram como pontos a aprimorar: ${apr.join('; ')}.` : '', '[Complete com os pontos críticos que você observou.]'].filter(Boolean).join('\n'),
    sugestoes: '[Registre as recomendações para as próximas edições, considerando os pontos críticos e a avaliação de reação.]' };
}

export function sugFinal(ctx, coordTextos) {
  const N = numeros(ctx), C = coordTextos || sugCoord(ctx), est = ctx.reacao?.estrutura?.media;
  return {
    apresentacao: `O ${ctx.acao} foi realizado de ${ctx.periodo}, em ${ctx.local}, com carga horária de 40 h/a e ${N.mat} participantes. Este relatório final tem por objetivo fornecer dados sucintos sobre a ação educacional, que foi executada conforme o Quadro de Trabalho Semanal (QTS) e o Projeto Pedagógico do Curso (PPC), com aulas seguindo a metodologia ativa prevista no PPC e avaliação dos discentes conforme os critérios nele estabelecidos. ${situacaoTxt(N)}${ctx.nReacao ? `, e a avaliação de reação, respondida por ${ctx.nReacao} participantes, fundamenta os aspectos apontados nos itens 6.1 e 6.2` : ''}.`,
    estrutura: `O curso foi realizado em ${ctx.local}. ${est != null ? `Na avaliação de reação, a estrutura física teve média ${fmtN(est)} (escala de 1 a 5). ` : ''}[Descreva a sala, os computadores e o acesso ao Ambiente de Treinamento, e registre ressalvas, se houver.]`,
    ativDocente: C.atividades,
    ativDiscente: `As aulas seguiram a metodologia ativa prevista no PPC, com demonstração, prática guiada e práticas avaliativas no Ambiente de Treinamento, e a avaliação dos discentes ocorreu conforme os critérios nele estabelecidos. ${situacaoTxt(N)}. ${condTxt(N)}.`,
    fortes: C.positivos, fracos: C.criticos, alteracoes: C.alteracoes,
    consideracoes: '[Com base na experiência da coordenação e na avaliação de reação, registre as recomendações para as próximas edições.]' };
}

/* ---------------- pedido para uma IA ---------------- */
export function promptIA(tipo, ctx, extra = {}) {
  const N = numeros(ctx), E = escalas(ctx), r = ctx.reacao || {};
  const linhas = [];
  linhas.push(`Você vai redigir o ${tipo === 'docente' ? 'RELATÓRIO DE ATIVIDADE DOCENTE' : tipo === 'coordenador' ? 'RELATÓRIO DE ATIVIDADE DO(A) COORDENADOR(A)' : 'RELATÓRIO FINAL DA COORDENAÇÃO'} de uma ação educacional da Senasp/MJSP, para o processo SEI.`,
    'Escreva em português, em linguagem formal, objetiva e na primeira pessoa (do relator), sem inventar fatos: use só os dados abaixo e, onde faltar informação, deixe [entre colchetes] o que o relator precisa completar.',
    'Responda com o texto de cada item, na ordem e com a numeração do modelo.', '',
    `AÇÃO EDUCACIONAL: ${ctx.acao}`, `PERÍODO: ${ctx.periodo}`, `LOCAL: ${ctx.local}`, 'CARGA HORÁRIA TOTAL: 40 h/a', '');
  if (tipo === 'docente') {
    const c = extra.c, d = DISC.find(x => x.c === c);
    linhas.push(`DISCIPLINA: ${discCompleto(c)} (${ctx.cargaDisc(c)} h/a)`, `DOCENTE (relator): ${extra.autor}`, `AGENDA NO QTS: ${lista(agendaDisc(ctx, c))}`);
    const comps = COMP.filter(k => k.disc === c).map(k => notaComp(ctx, k.k)).filter(Boolean);
    comps.forEach(x => linhas.push(`AVALIAÇÃO – ${x.comp.t} (${x.comp.max} pontos): média ${fmtN(x.media)}, ${x.n} notas, ${x.abaixo} abaixo de 50%`));
    const fal = faltasDisc(ctx, c); linhas.push(`FALTAS NA DISCIPLINA: ${fal.h} h/a de ${fal.alunos} discente(s)`);
    ['dominio', 'relacao', 'forma'].forEach(q => { const x = mediaReacao(ctx, q, c); if (x) linhas.push(`AVALIAÇÃO DE REAÇÃO – ${REACAO.find(z => z.k === q).t}: média ${fmtN(x.media)} (${x.n} respostas)`) });
    linhas.push('', 'MODELO (responda cada item):', '3.1 Descreva as atividades realizadas de acordo com o planejamento. (Organize por blocos; o relator vai complementar com o plano de disciplina.)', '3.2 Como você avalia a participação dos discentes nas atividades da disciplina?', '3.3 Você enfrentou dificuldades relacionadas com a atuação do monitor(a), coordenador(a) e o supervisor da ação educacional?', '3.4 Houve dificuldades com relação à infraestrutura da ação educacional?', '3.5 Houve alguma alteração (ocorrências) registrada ao longo da disciplina?', '3.6 Descreva os pontos positivos do curso.', '3.7 Descreva os pontos críticos do curso.', '3.8 Registre sugestões para melhoria/outras informações que julgar pertinente.');
  } else {
    linhas.push(`DISCIPLINAS: ${lista(DISC.map(d => discCompleto(d.c)))}`,
      `DISCENTES: ${N.mat} matriculados; ${N.apr} aprovados; ${N.rep} reprovados; ${N.aus} ausentes; ${N.des} desistentes; ${N.desl} desligados${N.and ? `; ${N.and} sem resultado final` : ''}`,
      `FREQUÊNCIA: ${N.fJ + N.fN} h/a de falta registradas, ${N.fJ} justificadas`, `CONDUTA: ${condTxt(N)}`, `RECURSOS: ${recTxt(N)}`,
      `AVALIAÇÃO DE REAÇÃO: ${ctx.nReacao} resposta(s)`, ...E.map(x => `  – ${x.q.t}: média ${fmtN(x.m)}`));
    DISC.filter(d => d.c !== 'P').forEach(d => { const x = ['dominio', 'relacao', 'forma'].map(q => mediaReacao(ctx, q, d.c)); if (x.some(Boolean)) linhas.push(`  – ${discCompleto(d.c)}: domínio ${x[0] ? fmtN(x[0].media) : '–'}, relação ${x[1] ? fmtN(x[1].media) : '–'}, forma ${x[2] ? fmtN(x[2].media) : '–'}`) });
    [['positivos', 'COMENTÁRIOS – PONTOS POSITIVOS'], ['aprimorar', 'COMENTÁRIOS – PONTOS A APRIMORAR'], ['docentes', 'COMENTÁRIOS – ATUAÇÃO DOS DOCENTES'], ['palavra', 'PALAVRAS QUE RESUMEM O CURSO']].forEach(([k, t]) => { if ((r[k] || []).length) linhas.push('', t + ':', ...r[k].map(x => '- ' + corta(x, 400))) });
    if (extra.relatosDocentes?.length) linhas.push('', 'RELATOS DOS DOCENTES (resumo do que registraram):', ...extra.relatosDocentes.map(x => `- ${x}`));
    linhas.push('', 'MODELO (responda cada item):');
    if (tipo === 'coordenador') linhas.push('3.1 Descreva as atividades realizadas durante o período de coordenação.', '3.2 Você teve acesso, conheceu e compartilhou com os demais envolvidos os documentos pedagógicos do curso?', '3.3 Você enfrentou dificuldades relacionadas com a atuação de algum participante da ação educacional?', '3.4 Como avalia sua relação e as ações desenvolvidas com/pelo(a) Supervisor(a) de curso?', '3.5 Houve alguma alteração (ocorrências) registrada ao longo do curso?', '3.6 Descreva os pontos positivos do curso.', '3.7 Descreva os pontos críticos do curso.', '3.8 Registre sugestões para melhoria/outras informações que julgar pertinente.');
    else linhas.push('1 APRESENTAÇÃO', '2.3 ESTRUTURA FÍSICA E RECURSOS', '5.1 ATIVIDADES DESENVOLVIDAS – CORPO DOCENTE', '5.2 ATIVIDADES DESENVOLVIDAS – CORPO DISCENTE', '6.1 ASPECTOS FORTES', '6.2 ASPECTOS FRACOS', '7 ALTERAÇÕES', '9 CONSIDERAÇÕES FINAIS', '(Os itens 2.1, 2.2, 3, 4 e 8 já saem preenchidos pela página.)');
  }
  return linhas.join('\n');
}
