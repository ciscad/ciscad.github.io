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
          doc: [d.d1, d.d2].slice(0, nDoc).map(x => (x || '').trim()).filter(Boolean).join(' e ') };
      });
      // o modelo tem duas linhas de disciplina; a partir da terceira, junta na segunda
      const d2 = disc.length > 2 ? { rotulo: disc.slice(1).map(x => x.rotulo).join(' / '), nome: disc.slice(1).map(x => x.nome).join(' / '), hor: disc.slice(1).map(x => x.hor).join(' / '), doc: disc.slice(1).map(x => x.doc).filter(Boolean).join(' / ') } : disc[1];
      // o PPC não prevê monitor: a lista não tem essa linha
      out.push({ data: fmtD(iso), turno, d1: disc[0], d2: d2 || null, coord: (docentes.coordenador || '').trim() });
    }
  });
  return out;
}
