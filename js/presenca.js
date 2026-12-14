// Lista de presença do CISCAD no modelo da Senasp/DGI (uma aba por dia e turno).
// Recebe a biblioteca ExcelJS (no navegador, carregada sob demanda) para poder
// ser testada fora da página.
//
// dados = {
//   curso: 'Curso de Implantação e Sustentação do Sinesp CAD (CISCAD) – Turma 01/2027',
//   abas: [{ data: '18/01/2027', turno: 'Manhã', d1: { rotulo, nome, hor, doc }, d2: {...} | null, coord }],
//         (rotulo 'Palestra' troca "Disciplina N:" por "Palestra:"; o curso não tem monitor, então não há essa linha)
//         (montadas por abasPresenca, em curso.js, a partir do QTS e dos instrutores)
//   alunos: [{ nome, cargo, orgao, uf, email }],
// }
export async function listaPresenca(ExcelJS, dados) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'CIS/Sinesp – CISCAD';
  wb.created = new Date();
  const abas = dados.abas.map(a => ({ ...a, nome: `${a.data.slice(0, 5).replace('/', '-')} ${a.turno}` }));
  abas.push({ nome: 'Em branco', data: '', turno: '' });
  for (const a of abas) folha(wb, a, dados);
  return wb.xlsx.writeBuffer();
}

const CINZA = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
const CINZA_CLARO = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDEDED' } };
const FINO = { style: 'thin', color: { argb: 'FF000000' } };
const BORDA = { top: FINO, left: FINO, bottom: FINO, right: FINO };
const COLS = [
  { k: 'qtd', t: 'Qtd', w: 5 },
  { k: 'nome', t: 'Nome completo', w: 38 },
  { k: 'cargo', t: 'Cargo / Função', w: 24 },
  { k: 'orgao', t: 'Órgão', w: 22 },
  { k: 'uf', t: 'UF', w: 5 },
  { k: 'email', t: 'E-mail', w: 34 },
  { k: 'ass', t: 'Assinatura', w: 42 }];

function folha(wb, aba, dados) {
  const ws = wb.addWorksheet(aba.nome, {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } },
    views: [{ showGridLines: false }] });
  ws.columns = COLS.map(c => ({ key: c.k, width: c.w }));
  const fonte = (cell, o = {}) => { cell.font = { name: 'Calibri', size: 10, ...o } };
  const linha = (r, h) => { ws.getRow(r).height = h };

  // cabeçalho institucional
  const tit = ['MINISTÉRIO DA JUSTIÇA E SEGURANÇA PÚBLICA', 'SECRETARIA NACIONAL DE SEGURANÇA PÚBLICA', 'DIRETORIA DE GESTÃO E INTEGRAÇÃO DE INFORMAÇÕES'];
  tit.forEach((t, i) => { const r = i + 1; ws.mergeCells(r, 1, r, 7); const c = ws.getCell(r, 1); c.value = t; c.alignment = { horizontal: 'center', vertical: 'middle' }; fonte(c, { bold: true, size: 11 }); linha(r, 16) });
  ws.mergeCells(4, 1, 4, 7);
  const lp = ws.getCell(4, 1); lp.value = 'LISTA DE PRESENÇA'; lp.alignment = { horizontal: 'center', vertical: 'middle' }; fonte(lp, { bold: true, size: 11 }); lp.fill = CINZA_CLARO; lp.border = BORDA; linha(4, 18);

  // bloco de dados (como no modelo): "Rótulo: valor" à esquerda (A:E); à direita, rótulo em F e valor em G
  const bloco = [
    ['Data:', aba.data, 'Turno:', aba.turno, true],
    ['Curso:', dados.curso, null],
    [(aba.d1?.rotulo || 'Disciplina 1') + ':', aba.d1?.nome || '', 'Horário:', aba.d1?.hor || ''],
    ['Docente:', aba.d1?.doc || '', 'Assinatura:', ''],
    [(aba.d2?.rotulo || 'Disciplina 2') + ':', aba.d2?.nome || '', 'Horário:', aba.d2?.hor || ''],
    ['Docente:', aba.d2?.doc || '', 'Assinatura:', ''],
    ['Coordenador:', aba.coord || '', 'Assinatura:', '']];
  const est = c => { c.fill = CINZA; c.border = BORDA; c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 } };
  const rico = (l, v) => v ? { richText: [{ text: l + ' ', font: { name: 'Calibri', size: 10, bold: true } }, { text: v, font: { name: 'Calibri', size: 10, bold: true } }] } : { richText: [{ text: l, font: { name: 'Calibri', size: 10, bold: true } }] };
  bloco.forEach(([l1, v1, l2, v2, juntaDireita], i) => {
    const r = 5 + i; linha(r, 18);
    if (l2 === null) { ws.mergeCells(r, 1, r, 7); const c = ws.getCell(r, 1); c.value = rico(l1, v1); est(c); return }
    ws.mergeCells(r, 1, r, 5); const c1 = ws.getCell(r, 1); c1.value = rico(l1, v1); est(c1);
    if (juntaDireita) { ws.mergeCells(r, 6, r, 7); const c = ws.getCell(r, 6); c.value = rico(l2, v2); est(c) }
    else { const c = ws.getCell(r, 6); c.value = rico(l2); est(c); const d = ws.getCell(r, 7); d.value = v2; est(d); fonte(d) }
  });

  // tabela
  const hr = 5 + bloco.length; linha(hr, 20);
  COLS.forEach((col, i) => { const c = ws.getCell(hr, i + 1); c.value = col.t; c.fill = CINZA; c.border = BORDA; c.alignment = { horizontal: 'center', vertical: 'middle' }; fonte(c, { bold: true }) });
  const n = Math.max(25, dados.alunos.length);
  for (let i = 0; i < n; i++) {
    const r = hr + 1 + i, a = dados.alunos[i] || {};
    linha(r, 21);
    const vals = [i + 1, a.nome || '', a.cargo || '', a.orgao || '', a.uf || '', a.email || '', ''];
    vals.forEach((v, j) => {
      const c = ws.getCell(r, j + 1); c.value = v; c.border = BORDA;
      c.alignment = { vertical: 'middle', horizontal: [0, 4].includes(j) ? 'center' : j === 2 || j === 3 || j === 5 ? 'center' : 'left', shrinkToFit: true, indent: j === 1 ? 1 : 0 };
      fonte(c, { size: 10 });
    });
  }
  ws.pageSetup.printArea = `A1:G${hr + n}`;
  ws.pageSetup.printTitlesRow = `${hr}:${hr}`;
  ws.headerFooter.oddFooter = '&L&8CISCAD – Lista de presença';
}

// UF a partir de "Município/UF" ou "Município – UF"
export const ufDe = m => (String(m || '').match(/([A-Za-z]{2})\s*$/) || [])[1]?.toUpperCase() || '';

// dias úteis (segunda a sexta) entre início e fim, inclusive, em ISO
export function diasUteis(ini, fim) {
  const out = []; let d = new Date(ini + 'T12:00:00Z'); const f = new Date(fim + 'T12:00:00Z');
  while (d <= f && out.length < 60) { const w = d.getUTCDay(); if (w && w < 6) out.push(d.toISOString().slice(0, 10)); d = new Date(d.getTime() + 864e5) }
  return out;
}
