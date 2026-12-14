// Gestão do curso: disciplinas, QTS sugerido do PPC e preparação da lista de presença.
// Sem dependência da página, para poder ser testado no Node.

// Componentes curriculares conforme a malha do PPC v3.11 (item 8.2): carga em horas-aula de 60 min,
// número de docentes (palestra: 1 docente do curso; disciplinas: 2) e sem monitor (item 11.1).
// n = nome curto (QTS); nc = nome completo do PPC (lista de presença). A palestra não é disciplina (8.3).
export const DISC = [
  // na lista de presença a palestra sai com o rótulo "Palestra:" e o nome dela (lista)
  { c: 'P', n: 'Palestra de abertura', nc: 'Palestra de abertura – Ambientação e Ecossistema Sinesp', lista: 'Ambientação e Ecossistema Sinesp', rotulo: 'Palestra', h: 1, doc: 1 },
  { c: '01', n: 'Sinesp Segurança', nc: '01 – Sinesp Segurança: Gestão de Acessos e Segurança da Informação', h: 4, doc: 2 },
  { c: '02', n: 'CAD Configurações', nc: '02 – CAD Configurações', h: 7, doc: 2 },
  { c: '03', n: 'CAD Equipes', nc: '03 – CAD Equipes', h: 4, doc: 2 },
  { c: '04', n: 'CAD Ocorrências: Atendimento e Despacho', nc: '04 – CAD Ocorrências: Atendimento e Despacho', h: 10, doc: 2 },
  { c: '05', n: 'Supervisão Operacional e Análise de Dados', nc: '05 – Supervisão Operacional e Análise de Dados', h: 4, doc: 2 },
  { c: '06', n: 'Sinesp+ e Sinesp SOS', nc: '06 – Sinesp+ e Sinesp SOS', h: 6, doc: 2 },
  { c: '07', n: 'Papel da Equipe Local', nc: '07 – O Papel da Equipe Local na Implantação e Sustentação', h: 4, doc: 2 }];
export const ATIV = ['Aula', 'Prática avaliativa', 'Prática instrucional', 'Prova final', 'Prova de recuperação'];
export const discNome = c => { const d = DISC.find(x => x.c === c); return d ? (d.c === 'P' ? d.n : `${d.c} ${d.n}`) : c };
export const discCompleto = c => DISC.find(x => x.c === c)?.nc || discNome(c);

// QTS sugerido (anexo do PPC): 5 dias, hora-aula de 60 min
export function qtsPadrao() {
  const H = [['08:00', '09:00'], ['09:00', '10:00'], ['10:00', '10:15', 'Intervalo'], ['10:15', '11:15'], ['11:15', '12:15'], ['12:15', '14:00', 'Almoço'],
    ['14:00', '15:00'], ['15:00', '16:00'], ['16:00', '16:15', 'Intervalo'], ['16:15', '17:15'], ['17:15', '18:15']];
  const A = 'Aula', PA = 'Prática avaliativa';
  const s = (d, a = A) => ({ d, a });
  const dias = [
    [s('P'), s('01'), null, s('01'), s('01'), null, s('02'), s('02'), null, s('02'), s('02')],
    [s('02'), s('02'), null, s('01', PA), s('02', PA), null, s('03'), s('03'), null, s('03'), s('03', PA)],
    [s('04'), s('04'), null, s('04'), s('04'), null, s('04'), s('04'), null, s('04'), s('04')],
    [s('04', PA), s('04', PA), null, s('05'), s('05'), null, s('05'), s('05'), null, s('06'), s('06')],
    [s('06'), s('06'), null, s('06'), s('06', PA), null, s('07'), s('07'), null, s('07', 'Prática instrucional'), s('07', 'Prova final')]];
  return { horarios: H.map(([i, f, p]) => p ? { i, f, p } : { i, f }), dias };
}

// horas-aula de cada componente no QTS (uma linha de aula = 1 h/a), só nos dias que a turma tem
export function cargaQts(qts, nDias) {
  const tot = Object.fromEntries(DISC.map(d => [d.c, 0]));
  (qts.dias || []).slice(0, nDias ?? Infinity).forEach(col => (col || []).forEach((c, k) => { if (c && c.d && !qts.horarios[k]?.p) tot[c.d] = (tot[c.d] || 0) + 1 }));
  return tot;
}

const hm = t => String(t || '').replace(':', 'h') + 'min';
// Abas da lista de presença: uma por dia e turno com aula. Turno da manhã: aulas que começam antes das 12h.
// dias = datas ISO dos dias de aula da turma (o dia N do QTS é a N-ésima data)
export function abasPresenca(qts, dias, docentes = {}) {
  const fmtD = iso => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}` };
  const D = docentes.disc || {}, out = [];
  dias.forEach((iso, n) => {
    const col = (qts.dias || [])[n] || [];
    for (const turno of ['Manhã', 'Tarde']) {
      const slots = qts.horarios.map((h, k) => ({ h, c: col[k] })).filter(x => !x.h.p && x.c && x.c.d && ((x.h.i < '12:00') === (turno === 'Manhã')));
      if (!slots.length) continue;
      const ordem = [...new Set(slots.map(x => x.c.d))];
      const disc = ordem.map(c => {
        const ss = slots.filter(x => x.c.d === c), ativ = [...new Set(ss.map(x => x.c.a).filter(a => a && a !== 'Aula'))];
        const d = D[c] || {};
        // blocos seguidos de aula da disciplina (intervalos no meio não quebram o bloco)
        const blocos = []; ss.forEach(x => { const ult = blocos[blocos.length - 1]; if (ult && slots.indexOf(x) === ult.fimIdx + 1) { ult.f = x.h.f; ult.fimIdx++ } else blocos.push({ i: x.h.i, f: x.h.f, fimIdx: slots.indexOf(x) }) });
        const nDoc = DISC.find(x => x.c === c)?.doc ?? 2;   // palestra: 1 docente; disciplinas: 2
        const dd = DISC.find(x => x.c === c);
        // rótulo com o número da disciplina no PPC ("Disciplina 01"); a palestra tem rótulo próprio
        return { rotulo: dd?.rotulo || `Disciplina ${c}`, nome: (dd?.lista || discCompleto(c).replace(/^\d+\s*–\s*/, '')) + (ativ.length ? ` (com ${ativ.join(', ').toLowerCase()})` : ''), hor: blocos.map(x => `${hm(x.i)} às ${hm(x.f)}`).join(' e '),
          doc: [d.d1, d.d2].slice(0, nDoc).map(x => (slot(x).nome || '').trim()).filter(Boolean).join(' e ') };
      });
      // o modelo tem duas linhas de disciplina; a partir da terceira, junta na segunda
      const d2 = disc.length > 2 ? { rotulo: disc.slice(1).map(x => x.rotulo).join(' / '), nome: disc.slice(1).map(x => x.nome).join(' / '), hor: disc.slice(1).map(x => x.hor).join(' / '), doc: disc.slice(1).map(x => x.doc).filter(Boolean).join(' / ') } : disc[1];
      // o PPC não prevê monitor: a lista não tem essa linha
      out.push({ data: fmtD(iso), turno, d1: disc[0], d2: d2 || null, coord: (slot(docentes.coordenador).nome || '').trim() });
    }
  });
  return out;
}

// ---------------------------------------------------------------------
// Avaliação e frequência (PPC v3.11, itens 12.2 e 15)
// ---------------------------------------------------------------------
// componentes de nota: práticas avaliativas (12.2.2), prática instrucional, prova final e recuperação
export const COMP = [
  { k: '01', t: 'Prática 01', n: 'Sinesp Segurança', max: 7, disc: '01' },
  { k: '02', t: 'Prática 02', n: 'CAD Configurações', max: 14, disc: '02' },
  { k: '03', t: 'Prática 03', n: 'CAD Equipes', max: 10, disc: '03' },
  { k: '04', t: 'Prática 04', n: 'CAD Ocorrências', max: 21, disc: '04' },
  { k: '06', t: 'Prática 06', n: 'Sinesp+ e Sinesp SOS', max: 7, disc: '06' },
  { k: '07', t: 'Prática instrucional', n: 'Vídeo (07)', max: 11, disc: '07' },
  { k: 'prova', t: 'Prova final', n: '10 questões', max: 30, disc: '07' },
  { k: 'rec', t: 'Recuperação', n: 'Prova única', max: 100, disc: null }];
export const COMP_CURSO = COMP.filter(c => c.k !== 'rec');   // somam os 100 pontos
export const MOTIVOS_DESLIG = ['A pedido do discente', 'Conduta (100 pontos ou conduta gravíssima)', 'Restrições médicas', 'Interesse da administração pública'];

// slot de instrutor: aceita o formato antigo (texto) e o novo ({nome, user_id})
export const slot = x => typeof x === 'string' ? { nome: x } : (x || {});

// horas-aula de cada disciplina num turno (dia n do QTS, 0 = primeiro dia)
export function horasTurno(qts, n, turno) {
  const col = (qts.dias || [])[n] || [], out = {};
  qts.horarios.forEach((h, k) => { const c = col[k]; if (!h.p && c && c.d && ((h.i < '12:00') === (turno === 'Manhã'))) out[c.d] = (out[c.d] || 0) + 1 });
  return out;
}
// horas-aula de um turno, uma a uma: [{i, f, d}] (início, fim, disciplina)
export function aulasTurno(qts, n, turno) {
  const col = (qts.dias || [])[n] || [];
  return qts.horarios.map((h, k) => ({ h, c: col[k] })).filter(({ h, c }) => !h.p && c && c.d && ((h.i < '12:00') === (turno === 'Manhã'))).map(({ h, c }) => ({ i: h.i, f: h.f, d: c.d }));
}
// turnos com aula: [{n, iso, turno, horas: {disc: h}, aulas: [{i, f, d}]}]
export function turnosComAula(qts, dias) {
  const out = [];
  dias.forEach((iso, n) => ['Manhã', 'Tarde'].forEach(turno => { const horas = horasTurno(qts, n, turno); if (Object.keys(horas).length) out.push({ n, iso, turno, horas, aulas: aulasTurno(qts, n, turno) }) }));
  return out;
}
// horas-aula perdidas num registro de frequência: falta no turno inteiro, ou só nas horas marcadas (falta parcial)
export function aulasPerdidas(t, f) {
  if (!f || f.status !== 'F') return [];
  return f.horas && f.horas.length ? t.aulas.filter(a => f.horas.includes(a.i)) : t.aulas;
}
// resumo da frequência de um aluno (PPC 15.1 a 15.3 e 15.6)
// freqs: [{data, turno, status, justificada}]
export function resumoFreq(qts, dias, freqs) {
  const turnos = turnosComAula(qts, dias), carga = cargaQts(qts, dias.length), total = Object.values(carga).reduce((a, b) => a + b, 0);
  let fJ = 0, fN = 0, lancados = 0; const porDisc = {};
  for (const t of turnos) {
    const f = freqs.find(x => x.data === t.iso && x.turno === t.turno);
    if (!f || !f.status) continue;
    lancados++;
    const perd = aulasPerdidas(t, f);   // presente não perde horas
    if (!perd.length) continue;
    if (f.justificada) fJ += perd.length; else fN += perd.length;
    for (const a of perd) porDisc[a.d] = (porDisc[a.d] || 0) + 1;
  }
  const limTotal = Math.floor(total * 0.10);
  const excedeDisc = Object.entries(porDisc).filter(([d, h]) => d !== 'P' && carga[d] && h > carga[d] * 0.5).map(([d]) => d);   // a palestra não é disciplina (8.3)
  const reprovado = fN > 0 || fJ + fN > limTotal || excedeDisc.length > 0;
  const motivo = fN > 0 ? 'falta não justificada' : fJ > limTotal ? `faltas justificadas acima de 10% (${limTotal} h)` : excedeDisc.length ? `mais de 50% de faltas em ${excedeDisc.join(', ')}` : '';
  return { turnos: turnos.length, lancados, fJ, fN, horasFalta: fJ + fN, limTotal, porDisc, excedeDisc, reprovado, motivo, total };
}
// situação de notas (PPC 12.2.6 e 12.2.7). notas: {comp: pontos}
export function situacaoNotas(notas, { desligada = false, freqReprovado = false } = {}) {
  if (desligada) return { k: 'deslig', t: 'Desligado', total: null, final: null };
  const val = k => notas[k] == null || notas[k] === '' ? null : +notas[k];
  const faltam = COMP_CURSO.filter(c => val(c.k) == null);
  const total = COMP_CURSO.reduce((a, c) => a + (val(c.k) || 0), 0);
  const abaixo = COMP_CURSO.filter(c => val(c.k) != null && val(c.k) < c.max * 0.5);
  if (freqReprovado) return { k: 'reprov', t: 'Reprovado por frequência', total, final: null, abaixo };
  if (faltam.length) return { k: 'andamento', t: `Em andamento (faltam ${faltam.length} nota${faltam.length > 1 ? 's' : ''})`, total, final: null, abaixo, faltam };
  if (total >= 70 && !abaixo.length) return { k: 'aprov', t: 'Aprovado', total, final: Math.round(total * 100) / 100, abaixo };
  const rec = val('rec');
  if (rec == null) return { k: 'rec', t: 'Em recuperação', total, final: null, abaixo };
  return rec >= 70 ? { k: 'aprov', t: 'Aprovado na recuperação', total, final: 70, abaixo, rec } : { k: 'reprov', t: 'Reprovado', total, final: null, abaixo, rec };
}

// conduta (PPC 16.1 e 16.3)
export const NATUREZAS = [
  { k: 'leve', t: 'Leve', p: 10, ex: 'Atraso de até 15 minutos; câmera fechada sem justificativa; realização de atividade alheia ao curso durante o encontro' },
  { k: 'media', t: 'Média', p: 25, ex: 'Ausentar-se do encontro sem comunicar a equipe de instrução; descumprir orientação da coordenação ou da equipe de instrução' },
  { k: 'grave', t: 'Grave', p: 50, ex: 'Desrespeito à coordenação, à equipe de instrução ou a colega' },
  { k: 'gravissima', t: 'Gravíssima', p: null, ex: 'Manifestação racista, misógina, homofóbica ou discriminatória de qualquer natureza; assédio; agressão; fraude ou uso de meio ilícito em atividade avaliativa' }];
export const natNome = k => (NATUREZAS.find(n => n.k === k) || {}).t || k;
// resumo da conduta de um aluno: pontos dos registros não anulados; 100 pontos ou gravíssima levam ao desligamento
export function resumoConduta(regs) {
  const val = (regs || []).filter(r => !r.anulada);
  const pontos = val.reduce((a, r) => a + (NATUREZAS.find(n => n.k === r.natureza)?.p || 0), 0);
  const gravissima = val.some(r => r.natureza === 'gravissima');
  return { pontos, gravissima, desligar: gravissima || pontos >= 100, registros: val.length };
}

// ---------------------------------------------------------------------------
// Encerramento: situação final, objetivos do PPC, avaliação de reação
// ---------------------------------------------------------------------------
export const CURSO_NOME = 'Curso de Implantação e Sustentação do Sinesp CAD (CISCAD)';
export const CARGA_TOTAL = 40;
// PPC v3.11, itens 3.1 e 3.2
export const OBJ_GERAL = 'Capacitar profissionais de segurança pública para integrar as equipes locais de implantação e sustentação do Sinesp CAD em suas instituições, tornando-os aptos a configurar, operar, ensinar e sustentar a solução e a atuar como referência técnica junto à Senasp e às unidades locais.';
export const OBJ_ESPEC = [
  'preparar gestores operacionais para traduzir as regras de funcionamento da central em configurações do sistema;',
  'capacitar administradores funcionais para configurar e manter a estrutura da central e exercer a função de Gestor de Sistema Organizacional (GSO), designando e mantendo vinculadores e vinculando usuários aos sistemas do Sinesp, como o Sinesp CAD, o Sinesp+ e o Sinesp SOS;',
  'formar facilitadores locais para conduzir, de forma padronizada, o treinamento de atendentes, despachantes e supervisores;',
  'estruturar o suporte local (Nível 2), qualificando o diagnóstico e o escalonamento de demandas aos demais níveis de suporte;',
  'preparar pontos focais institucionais para atuar como referência técnica do Sinesp CAD junto à Senasp e às unidades locais ou aos municípios geridos;',
  'promover a segurança da informação e a proteção de dados pessoais no uso da solução;',
  'capacitar os participantes a consultar painéis e extrair dados básicos;',
  'apresentar, em caráter informativo, as possibilidades de integração do Sinesp CAD;',
  'reduzir a dependência das instituições em relação à Senasp nas atividades rotineiras de implantação e sustentação;',
  'preparar a base de profissionais que poderão, posteriormente, ingressar no CMCAD.'];

// situação final do discente, para a relação de discentes e o relatório final
// m: matrícula; notas: {comp: pontos}; freq: resumoFreq; encerrado: a turma já terminou
export function situacaoFinal(m, notas, freq, encerrado) {
  if (m.situacao !== 'ativa') return /^A pedido/i.test(m.desligamento || '') ? 'Desistente' : 'Desligado';
  if (freq && freq.lancados > 0 && freq.lancados === freq.turnos && freq.horasFalta >= freq.total) return 'Ausente';
  const s = situacaoNotas(notas, { freqReprovado: !!(freq && freq.reprovado && encerrado) });
  return s.k === 'aprov' ? 'Aprovado' : s.k === 'reprov' ? 'Reprovado' : s.k === 'rec' ? 'Em recuperação' : 'Em andamento';
}

// período por extenso a partir de datas ISO: "12 de novembro de 2026", "04 a 05 de novembro de 2026", "07, 09, 10 e 11 de novembro de 2026"
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function periodoExtenso(isos) {
  const L = [...new Set(isos)].sort(); if (!L.length) return '';
  const p = s => { const [y, m, d] = s.split('-'); return { y, m: +m, d } };
  const a = p(L[0]), b = p(L[L.length - 1]);
  if (L.length === 1) return `${a.d} de ${MESES[a.m - 1]} de ${a.y}`;
  // seguidos: nenhum dia útil faltando entre o primeiro e o último
  let seguidos = true;
  for (let t = Date.parse(L[0] + 'T12:00:00Z'); t <= Date.parse(L[L.length - 1] + 'T12:00:00Z'); t += 864e5) { const d = new Date(t), iso = d.toISOString().slice(0, 10); if (d.getUTCDay() % 6 && !L.includes(iso)) { seguidos = false; break } }
  if (a.m === b.m && a.y === b.y) {
    if (seguidos) return `${a.d} a ${b.d} de ${MESES[a.m - 1]} de ${a.y}`;
    const ds = L.map(x => p(x).d); return `${ds.slice(0, -1).join(', ')} e ${ds[ds.length - 1]} de ${MESES[a.m - 1]} de ${a.y}`;
  }
  return `${a.d} de ${MESES[a.m - 1]}${a.y !== b.y ? ' de ' + a.y : ''} a ${b.d} de ${MESES[b.m - 1]} de ${b.y}`;
}
export const dataExtenso = iso => periodoExtenso([iso]);

// avaliação de reação (modelo Senasp usado no CMCAD; sem o nome, porque o PPC 12.3.1 pede questionário sem identificação)
const ESC5 = (f) => [['5', `5- Muito ${f}`], ['4', `4- ${f[0].toUpperCase() + f.slice(1)}`], ['3', '3- Regular'], ['2', '2- Ruim'], ['1', '1- Muito ruim']];
export const REACAO = [
  { k: 'inst', t: 'Instituição', tipo: 'opcao', op: ['Corpo de Bombeiros Militar', 'Guarda Municipal', 'Perícia Criminal', 'Polícia Civil', 'Polícia Federal', 'Polícia Militar', 'Polícia Penal Estadual', 'Polícia Penal Federal', 'Polícia Rodoviária Federal', 'Outra'] },
  { k: 'cargo', t: 'Cargo/posto/graduação', tipo: 'texto' },
  { k: 'escol', t: 'Escolaridade', tipo: 'opcao', op: ['Ensino fundamental completo', 'Ensino médio completo', 'Ensino superior completo', 'Especialização', 'Mestrado', 'Doutorado', 'Outra'] },
  { k: 'sexo', t: 'Sexo', tipo: 'opcao', op: ['Feminino', 'Masculino'] },
  { k: 'etnia', t: 'Etnia', tipo: 'opcao', op: ['Amarela', 'Branca', 'Indígena', 'Parda', 'Preta'] },
  { k: 'estrutura', t: 'Como você avalia a estrutura física do curso? (sala de aula, laboratório, biblioteca, sala de convivência etc.)', tipo: 'escala', op: ESC5('boa') },
  { k: 'coord', t: 'Como você avalia a coordenação do curso?', tipo: 'escala', op: ESC5('boa') },
  { k: 'logistica', t: 'Como você avalia o apoio logístico prestado?', tipo: 'escala', op: ESC5('bom') },
  { k: 'carga', t: 'Avalie a adequação da carga horária ao desenvolvimento do curso.', tipo: 'escala', op: ESC5('boa') },
  { k: 'conteudos', t: 'Como você avalia os conteúdos desenvolvidos, considerando a contribuição para sua atuação profissional?', tipo: 'escala', op: ESC5('bom') },
  { k: 'metodologia', t: 'Avalie a metodologia utilizada, considerando a contribuição para seu processo de construção de aprendizagem.', tipo: 'escala', op: ESC5('boa') },
  { k: 'recursos', t: 'Como você avalia os recursos didáticos utilizados (slides, apostilas, textos, referências e outros) para auxiliar na sua aprendizagem?', tipo: 'escala', op: ESC5('bom') },
  { k: 'dominio', t: 'Avalie o domínio dos conteúdos trabalhados pelos docentes das disciplinas abaixo.', tipo: 'matriz' },
  { k: 'relacao', t: 'Avalie a relação entre docentes e discentes nas disciplinas abaixo, considerando o favorecimento para o processo de ensino e aprendizagem.', tipo: 'matriz' },
  { k: 'forma', t: 'Avalie a forma como os conteúdos foram desenvolvidos pelos docentes nas disciplinas abaixo, considerando a viabilização da compreensão e aprendizagem.', tipo: 'matriz' },
  { k: 'docentes', t: 'Em relação à atuação dos docentes, alguma situação a registrar?', tipo: 'longo' },
  { k: 'palavra', t: 'Expresse em uma palavra sua percepção e/ou experiência no curso.', tipo: 'texto' },
  { k: 'positivos', t: 'Registre os pontos positivos do curso.', tipo: 'longo' },
  { k: 'aprimorar', t: 'Registre os pontos a serem aprimorados no curso.', tipo: 'longo' }];
export const DISC_REACAO = DISC.filter(d => d.c !== 'P');   // a palestra não é disciplina (PPC 8.3)

// consolida as respostas: contagem por opção, média das escalas e listas de texto
export function resumoReacao(resps) {
  const out = {};
  for (const q of REACAO) {
    if (q.tipo === 'opcao' || q.tipo === 'escala') {
      const cont = Object.fromEntries(q.op.map(o => [Array.isArray(o) ? o[0] : o, 0]));
      resps.forEach(r => { const v = r[q.k]; if (v != null && v in cont) cont[v]++ });
      const n = Object.values(cont).reduce((a, b) => a + b, 0);
      out[q.k] = { cont, n, media: q.tipo === 'escala' && n ? Object.entries(cont).reduce((a, [k, c]) => a + +k * c, 0) / n : null };
    } else if (q.tipo === 'matriz') {
      out[q.k] = Object.fromEntries(DISC_REACAO.map(d => { const vs = resps.map(r => r[q.k]?.[d.c]).filter(v => v); return [d.c, { n: vs.length, media: vs.length ? vs.reduce((a, b) => a + +b, 0) / vs.length : null, cont: Object.fromEntries(['5', '4', '3', '2', '1'].map(k => [k, vs.filter(v => String(v) === k).length])) }] }));
    } else out[q.k] = resps.map(r => (r[q.k] || '').trim()).filter(Boolean);
  }
  return out;
}
