// Documentos de encerramento do CISCAD, nos modelos usados no processo SEI:
// relatório de atividade (coordenador e docente), relatório final da coordenação,
// relação de discentes e resultado da avaliação de reação.
// Recebe a biblioteca docx (D) e a ExcelJS por parâmetro, para rodar no navegador e no Node.

const FONTE = 'Arial';
const MJSP = 'MINISTÉRIO DA JUSTIÇA E SEGURANÇA PÚBLICA', SENASP = 'SECRETARIA NACIONAL DE SEGURANÇA PÚBLICA';
const DGI = 'DIRETORIA DE GESTÃO E INTEGRAÇÃO DE INFORMAÇÕES', CGS = 'COORDENAÇÃO-GERAL DO SINESP';
export const ESCOLARIDADES = ['Ens. Médio', 'Graduação', 'Especialização', 'Mestrado', 'Doutorado'];

// textos de várias linhas viram parágrafos; linhas iniciadas por "-" ou "–" ficam como itens
const linhas = t => String(t || '').replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean);

function kit(D) {
  const { Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ImageRun, VerticalAlign } = D;
  const run = (text, o = {}) => new TextRun({ text, font: FONTE, size: o.size || 22, bold: o.bold, italics: o.italics, allCaps: o.caps, highlight: o.marca ? 'yellow' : undefined });
  // o que está [entre colchetes] é para o relator completar: sai destacado em amarelo
  const runs = (text, o = {}) => String(text ?? '').split(/(\[[^\]]+\])/).filter(x => x !== '').map(x => run(x, { ...o, marca: /^\[.*\]$/.test(x) }));
  const par = (text, o = {}) => new Paragraph({ alignment: o.align || AlignmentType.JUSTIFIED, spacing: { after: o.after ?? 120, before: o.before ?? 0, line: o.line ?? 276 },
    indent: o.indent ? { firstLine: 709 } : undefined, keepNext: o.keepNext, children: Array.isArray(text) ? text : runs(text, o) });
  const centro = (text, o = {}) => par(text, { ...o, align: AlignmentType.CENTER });
  const vazio = (n = 1) => Array.from({ length: n }, () => new Paragraph({ children: [] }));
  const borda = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
  const bordas = { top: borda, bottom: borda, left: borda, right: borda };
  const cel = (conteudo, o = {}) => new TableCell({ borders: bordas, columnSpan: o.span, shading: o.fundo ? { fill: o.fundo } : undefined, verticalAlign: VerticalAlign.CENTER,
    width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: (Array.isArray(conteudo) ? conteudo : [conteudo]).map(c => typeof c === 'string' || c == null ? par(c ?? '', { size: o.size || 20, bold: o.bold, after: 0, align: o.align || AlignmentType.LEFT }) : c) });
  const tabela = rows => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows });
  const linha = cells => new TableRow({ children: cells, cantSplit: true });
  const brasao = (img, tam = 70) => img ? new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: img, transformation: { width: tam, height: tam } })] }) : null;
  const texto = (t, o = {}) => { const L = linhas(t); return L.length ? L.map(x => par(x, { size: o.size || 22, indent: o.indent && !/^[-–•]/.test(x), after: o.after ?? 100 })) : [par(o.vazio ?? '', { size: o.size || 22 })] };
  return { run, par, centro, vazio, cel, tabela, linha, brasao, texto, AlignmentType };
}

/* ===================== relatório de atividade (coordenador ou docente) ===================== */
// d: { tipo: 'coordenador'|'docente', brasao, acao, disciplina, periodo, local, participantes, carga,
//      pessoa: {nome, email, telefone, escolaridade}, textos: {k: texto}, cidade, data }
export const PERG_COORD = [
  ['atividades', '3.1 Descreva as atividades realizadas durante o período de coordenação.'],
  ['documentos', '3.2 Você teve acesso, conheceu e compartilhou com os demais envolvidos os documentos pedagógicos do curso?'],
  ['dificuldades', '3.3 Você enfrentou dificuldades relacionadas com a atuação de algum participante da ação educacional, esteja ele na condição de docente, discente, monitor(a) e palestrante?'],
  ['supervisor', '3.4 Como avalia sua relação e as ações desenvolvidas com/pelo(a) Supervisor(a) de curso?'],
  ['alteracoes', '3.5 Houve alguma alteração (ocorrências) registrada ao longo do curso?'],
  ['positivos', '3.6 Descreva os pontos positivos do curso.'],
  ['criticos', '3.7 Descreva os pontos críticos do curso.'],
  ['sugestoes', '3.8 Registre sugestões para melhoria/outras informações que julgar pertinente.']];
export const PERG_DOC = [
  ['atividades', '3.1 Descreva as atividades realizadas de acordo com o planejamento.'],
  ['participacao', '3.2 Como você avalia a participação dos discentes nas atividades da disciplina?'],
  ['dificuldades', '3.3 Você enfrentou dificuldades relacionadas com a atuação do monitor(a), coordenador(a) e o supervisor da ação educacional? Em caso positivo, por gentileza, descreva:'],
  ['infra', '3.4 Houve dificuldades com relação à infraestrutura da ação educacional (instalações, equipamentos, recursos didático-pedagógicos e transportes/apoio local)? Em caso positivo, por gentileza, descreva:'],
  ['alteracoes', '3.5 Houve alguma alteração (ocorrências) registrada ao longo da disciplina?'],
  ['positivos', '3.6 Descreva os pontos positivos do curso.'],
  ['criticos', '3.7 Descreva os pontos críticos do curso.'],
  ['sugestoes', '3.8 Registre sugestões para melhoria/outras informações que julgar pertinente.']];

export function relAtividade(D, d) {
  const K = kit(D), { AlignmentType } = K, coord = d.tipo === 'coordenador';
  const P = coord ? PERG_COORD : PERG_DOC, pes = d.pessoa || {}, t = d.textos || {};
  const titulo = (txt) => K.linha([K.cel(txt, { span: 5, bold: true, size: 22 })]);
  const lin2 = (a, b, o = {}) => K.linha([K.cel(a, { w: 30 }), K.cel(b, { span: 4 })]);
  const esc = ESCOLARIDADES.map(e => `(${pes.escolaridade === e ? 'X' : ' '}) ${e}`);
  const rows = [
    titulo('1. DADOS DA CAPACITAÇÃO'),
    lin2('Ação Educacional', d.acao),
    ...(coord ? [] : [lin2('Disciplina', d.disciplina)]),
    lin2('Período', d.periodo), lin2('Local', d.local),
    K.linha([K.cel('N.º de participantes', { w: 30 }), K.cel(String(d.participantes ?? ''), { span: 2 }), K.cel(`Carga horária: ${d.carga} h/a`, { span: 2 })]),
    titulo(coord ? '2. DADOS DO COORDENADOR' : '2. DADOS DO DOCENTE'),
    lin2('Nome Completo:', pes.nome), lin2('E-mail:', pes.email), lin2('Telefone/Celular:', pes.telefone),
    K.linha([K.cel('Escolaridade:', { w: 30 }), K.cel([K.par(esc.join('     '), { size: 18, after: 0, align: AlignmentType.LEFT })], { span: 4 })]),
    titulo('3. RELATOS'),
    ...P.map(([k, q]) => K.linha([K.cel([K.par(q, { size: 20, after: 80 }), ...K.texto(t[k], { size: 20, after: 80 })], { span: 5 })]))];
  const children = [K.brasao(d.brasao), K.centro(MJSP, { size: 22, after: 0 }), K.centro(SENASP, { size: 22, after: 240 }),
    K.centro(coord ? 'RELATÓRIO DE ATIVIDADE DO(A) COORDENADOR(A)' : 'RELATÓRIO DE ATIVIDADE DOCENTE', { bold: true, size: 22, after: 200 }),
    K.tabela(rows), ...K.vazio(1),
    K.par(`${d.cidade || 'Local'}, ${d.data || ''}.`, { align: AlignmentType.LEFT, before: 120 }), ...K.vazio(2),
    K.centro('________________________________________________', { after: 0 }),
    K.centro(coord ? 'Assinatura do(a) Coordenador(a) ou Assinatura Eletrônica Gov.br' : 'Assinatura do Docente ou Assinatura Eletrônica Gov.br', { size: 20 })].filter(Boolean);
  return new D.Document({ creator: 'CISCAD', title: coord ? 'Relatório de atividade do coordenador' : 'Relatório de atividade docente',
    sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }] });
}

/* ===================== relatório final da coordenação ===================== */
// d: { brasao, cursoTitulo, coordenador, cidadeUF, ano, ident: {...}, objGeral, objEspec[], textos{}, docentes[[nome, disciplina, carga, atividade]],
//      discentes[[nome, cpf, cargo, orgao, uf, situacao]], resumo{matriculados, aprovados, reprovados, ausentes, desistentes, desligados, concluintes},
//      fotos[{data(ArrayBuffer), w, h, legenda, tipo}], cidade, data }
export function relFinal(D, d) {
  const K = kit(D), { AlignmentType, HeadingLevel, PageBreak, TableOfContents, Footer, PageNumber, Paragraph, TextRun, ImageRun } = { ...K, ...D };
  const t = d.textos || {};
  const h1 = (txt) => new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 }, keepNext: true, children: [K.run(txt, { bold: true, size: 24 })] });
  const h2 = (txt) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 160, after: 100 }, keepNext: true, children: [K.run(txt, { size: 24 })] });
  const corpo = (txt, vazio) => K.texto(txt, { size: 24, indent: true, after: 120, vazio });
  const quebra = () => new Paragraph({ children: [new PageBreak()] });

  const capa = [...K.vazio(2), K.brasao(d.brasao, 70), ...[MJSP, SENASP, DGI, CGS].map(x => K.centro(x, { bold: true, size: 24, after: 0 })), ...K.vazio(8),
    K.centro(d.cursoTitulo.toUpperCase(), { bold: true, size: 24, after: 240 }), K.centro('RELATÓRIO FINAL', { bold: true, size: 24 }), ...K.vazio(6),
    K.centro((d.coordenador || '').toUpperCase(), { bold: true, size: 24 }), ...K.vazio(10),
    K.centro((d.cidadeUF || '').toUpperCase(), { bold: true, size: 24, after: 0 }), K.centro(String(d.ano || ''), { bold: true, size: 24 }), quebra()].filter(Boolean);

  const sumario = [K.centro('SUMÁRIO', { bold: true, size: 22, after: 240 }), new TableOfContents('Sumário', { hyperlink: true, headingStyleRange: '1-2' }),
    K.par('Para atualizar o sumário no Word: clique com o botão direito sobre ele e escolha "Atualizar campo".', { size: 16, italics: true }), quebra()];

  const I = d.ident || {};
  const ident = K.tabela([
    ['Nome da Ação Educacional:', I.nome], ['Instituição Demandante:', I.demandante], ['Público:', I.publico], ['Carga horária:', I.carga],
    ['Data de início:', I.inicio], ['Data de finalização:', I.fim], ['Quantidade de vagas ofertadas:', I.vagas], ['Número de participantes:', I.participantes],
    ['Local:', I.local], ['Nome do Coordenador de Curso:', I.coordenador]].map(([a, b]) => K.linha([K.cel(a, { bold: true, w: 38 }), K.cel(b || '')])));

  const cab = (cols) => K.linha(cols.map(c => K.cel(c, { bold: true, fundo: 'D9D9D9', size: 18 })));
  const tDoc = K.tabela([cab(['Nome', 'Disciplina', 'Carga Horária', 'Atividade']), ...d.docentes.map(r => K.linha(r.map((v, i) => K.cel(String(v ?? ''), { size: 18, align: i === 2 ? AlignmentType.CENTER : undefined }))))]);
  const tDis = K.tabela([cab(['Nome', 'CPF', 'Cargo/Função', 'Órgão', 'UF', 'Situação']), ...d.discentes.map(r => K.linha(r.map(v => K.cel(String(v ?? ''), { size: 18 }))))]);
  const R = d.resumo || {};
  const tRes = K.tabela([cab(['Descrição', 'Turma', 'Total']), ...[
    ['a) Quantidade de discentes matriculados.', R.matriculados], ['b) Quantidade de discentes aprovados.', R.aprovados], ['c) Quantidade de discentes reprovados.', R.reprovados],
    ['d) Quantidade de discentes ausentes.', R.ausentes], ['e) Quantidade de discentes desistentes.', R.desistentes], ['f) Quantidade de discentes desligados (PPC 16.3).', R.desligados],
    ['g) Número de concluintes.', R.concluintes]].map(([a, v]) => K.linha([K.cel(a, { size: 20, w: 64 }), K.cel(String(v ?? 0), { size: 20, w: 18, align: AlignmentType.CENTER }), K.cel(String(v ?? 0), { size: 20, w: 18, align: AlignmentType.CENTER })]))]);

  const fotos = [];
  (d.fotos || []).forEach((f, i) => {
    const larg = 400, alt = Math.round(larg * (f.h / f.w || 0.75));
    fotos.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 200 }, children: [new ImageRun({ type: f.tipo || 'jpg', data: f.data, transformation: { width: larg, height: Math.min(alt, 520) } })] }));
    fotos.push(K.centro(`Figura ${i + 1} - ${f.legenda || ''}`, { size: 20, after: 200 }));
  });

  const corpoDoc = [
    h1('1 APRESENTAÇÃO'), ...corpo(t.apresentacao),
    h1('2 CARACTERÍSTICAS E DESENVOLVIMENTO DO CURSO'), h2('2.1 IDENTIFICAÇÃO DA CAPACITAÇÃO'), ident,
    h2('2.2 OBJETIVO DO CURSO'), K.par(`O ${d.cursoTitulo} teve como objetivo geral ${d.objGeral.charAt(0).toLowerCase() + d.objGeral.slice(1)}`, { size: 24, indent: true }),
    K.par('Como objetivos específicos, o curso buscou:', { size: 24, indent: true }), ...d.objEspec.map(o => K.par('– ' + o, { size: 24, indent: true, after: 60 })),
    h2('2.3 ESTRUTURA FÍSICA E RECURSOS'), ...corpo(t.estrutura),
    h1('3 IDENTIFICAÇÃO DOS PROFISSIONAIS RESPONSÁVEIS PELA AÇÃO EDUCACIONAL'), h2('3.1 DADOS DO CORPO DOCENTE'), tDoc, h2('3.2 DADOS DOS DISCENTES'), tDis,
    h1('4 ESTATÍSTICAS'), h2('4.1 QUADRO RESUMO'), tRes,
    h1('5 ATIVIDADES DESENVOLVIDAS'), h2('5.1 CORPO DOCENTE'), ...corpo(t.ativDocente), h2('5.2 CORPO DISCENTE'), ...corpo(t.ativDiscente),
    h1('6 ASPECTOS RELEVANTES APONTADOS PELA COORDENAÇÃO'), h2('6.1 ASPECTOS FORTES'), ...corpo(t.fortes), h2('6.2 ASPECTOS FRACOS'), ...corpo(t.fracos),
    h1('7 ALTERAÇÕES'), ...corpo(t.alteracoes),
    h1('8 MURAL DE FOTOGRAFIAS'), K.par(`Este mural reúne registros fotográficos das atividades realizadas durante o ${d.cursoTitulo}.`, { size: 24, indent: true }),
    ...(fotos.length ? fotos : [K.par('(Sem fotografias anexadas.)', { size: 22, italics: true })]),
    h1('9 CONSIDERAÇÕES FINAIS'), ...corpo(t.consideracoes),
    K.par(`${d.cidade || ''}, ${d.data || ''}.`, { size: 24, align: AlignmentType.RIGHT, before: 240 }), ...K.vazio(2),
    K.centro('_____________________________', { after: 0 }), K.centro((d.coordenador || '').toUpperCase(), { bold: true, size: 22, after: 0 }), K.centro('Assinatura Eletrônica Gov.br', { size: 22 })];

  const rodape = new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONTE, size: 20 })] })] });
  const margem = { top: 1701, bottom: 1134, left: 1701, right: 1134 };   // ABNT: 3 cm acima e à esquerda, 2 cm abaixo e à direita
  return new D.Document({ creator: 'CISCAD', title: 'Relatório final', features: { updateFields: true },
    styles: { paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONTE, size: 24, bold: true, color: '000000' } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONTE, size: 24, color: '000000' } }] },
    sections: [{ properties: { page: { margin: margem } }, children: [...capa, ...sumario] },
      { properties: { page: { margin: margem } }, footers: { default: rodape }, children: corpoDoc }] });
}

/* ===================== relação de discentes (.xlsx) ===================== */
// d: { brasao (ArrayBuffer), titulo, local, periodo, linhas: [[cpf, nome, nascimento(Date|null), cargo, instituicao, uf, email, telefone, situacao]] }
export async function relacaoDiscentes(ExcelJS, d) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Relação de discentes', { pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 } } });
  ws.columns = [5.1, 14, 42.3, 19.4, 26.3, 22.6, 4.5, 39, 15.1, 11].map(width => ({ width }));
  if (d.brasao) { const id = wb.addImage({ buffer: d.brasao, extension: 'png' }); ws.addImage(id, { tl: { col: 4.6, row: 0.05 }, ext: { width: 66, height: 66 } }) }
  for (let r = 1; r <= 5; r++) ws.getRow(r).height = 15;
  const cab = [MJSP, SENASP, 'DIRETORIA DE GESTÃO E INTEGRAÇÃO DE INFORMAÇÕES', d.titulo.toUpperCase(), 'RELAÇÃO DE DISCENTES'];
  cab.forEach((txt, i) => { const r = 6 + i; ws.mergeCells(r, 1, r, 10); const c = ws.getCell(r, 1); c.value = txt; c.font = { name: 'Calibri', size: 12, bold: true }; c.alignment = { horizontal: 'center' }; ws.getRow(r).height = 15.75 });
  [['Local: ' + d.local, 11], ['Período: ' + d.periodo, 12]].forEach(([txt, r]) => { ws.mergeCells(r, 1, r, 10); const c = ws.getCell(r, 1); c.value = txt; c.font = { name: 'Calibri', size: 12 }; c.alignment = { horizontal: 'left' } });
  const fino = { style: 'thin', color: { argb: 'FF808080' } }, bordas = { top: fino, left: fino, bottom: fino, right: fino };
  const h = ws.getRow(13); ['Ord', 'CPF', 'Nome', 'Data de Nascimento', 'Cargo', 'Instituição', 'UF', 'E-mail', 'Telefone', 'Situação'].forEach((v, i) => {
    const c = h.getCell(i + 1); c.value = v; c.font = { name: 'Calibri', size: 11, bold: true }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } }; c.border = bordas });
  d.linhas.forEach((l, i) => {
    const row = ws.getRow(14 + i); [i + 1, ...l].forEach((v, j) => { const c = row.getCell(j + 1); c.value = v ?? ''; c.font = { name: 'Calibri', size: 11 }; c.border = bordas; c.alignment = { vertical: 'middle', horizontal: [0, 1, 3, 6, 9].includes(j) ? 'center' : 'left', wrapText: j === 2 || j === 4 || j === 5 } });
    const n = row.getCell(4); if (n.value instanceof Date) n.numFmt = 'dd/mm/yyyy';
  });
  ws.views = [{ state: 'frozen', ySplit: 13 }];
  return wb.xlsx.writeBuffer();
}

/* ===================== avaliação de reação: planilha com resumo e respostas ===================== */
export async function planilhaReacao(ExcelJS, { titulo, perguntas, disciplinas, respostas, resumo }) {
  const wb = new ExcelJS.Workbook(), R = wb.addWorksheet('Resumo'), A = wb.addWorksheet('Respostas');
  R.columns = [{ width: 70 }, { width: 28 }, { width: 12 }, { width: 12 }];
  R.addRow([titulo]).font = { bold: true, size: 13 }; R.addRow([`Respostas: ${respostas.length}`]); R.addRow([]);
  const neg = r => { r.font = { bold: true }; return r };
  perguntas.forEach((q, i) => {
    neg(R.addRow([`${i + 1}. ${q.t}`]));
    const s = resumo[q.k];
    if (q.tipo === 'opcao' || q.tipo === 'escala') {
      q.op.forEach(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; R.addRow(['', l, s.cont[k] || 0, s.n ? (s.cont[k] || 0) / s.n : 0]).getCell(4).numFmt = '0%' });
      if (s.media != null) R.addRow(['', 'Média (1 a 5)', Math.round(s.media * 100) / 100]);
    } else if (q.tipo === 'matriz') {
      R.addRow(['', 'Disciplina', 'Média', 'Respostas']).font = { italic: true };
      disciplinas.forEach(dd => { const x = s[dd.c]; R.addRow(['', dd.nome, x.media == null ? '' : Math.round(x.media * 100) / 100, x.n]) });
    } else s.forEach((txt, j) => { const r = R.addRow(['', `${j + 1}. ${txt}`]); r.getCell(2).alignment = { wrapText: true } });
    R.addRow([]);
  });
  const cols = []; perguntas.forEach(q => { if (q.tipo === 'matriz') disciplinas.forEach(dd => cols.push([q, dd])); else cols.push([q]) });
  A.addRow(['Nº', 'Data', ...cols.map(([q, dd]) => dd ? `${q.t.slice(0, 40)}… – ${dd.c}` : q.t)]).font = { bold: true };
  respostas.forEach((r, i) => A.addRow([i + 1, r._data || '', ...cols.map(([q, dd]) => { const v = dd ? r[q.k]?.[dd.c] : r[q.k]; const op = q.op?.find(o => Array.isArray(o) && o[0] === v); return op ? +v : v ?? '' })]));
  A.columns.forEach((c, i) => { c.width = i < 2 ? 10 : 22 });
  return wb.xlsx.writeBuffer();
}
