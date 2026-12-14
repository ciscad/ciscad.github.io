// Gestão do curso: disciplinas, QTS sugerido do PPC e preparação da lista de presença.
// Sem dependência da página, para poder ser testado no Node.

// Componentes curriculares (carga em horas-aula de 60 min, conforme o QTS sugerido do PPC, anexo v4)
export const DISC = [
  { c: 'P', n: 'Palestra de abertura', h: 1 },
  { c: '01', n: 'Sinesp Segurança', h: 4 },
  { c: '02', n: 'CAD Configurações', h: 7 },
  { c: '03', n: 'CAD Equipes', h: 4 },
  { c: '04', n: 'CAD Ocorrências: Atendimento e Despacho', h: 10 },
  { c: '05', n: 'Supervisão Operacional e Análise de Dados', h: 4 },
  { c: '06', n: 'Sinesp+ e Sinesp SOS', h: 6 },
  { c: '07', n: 'Papel da Equipe Local', h: 4 }];
export const ATIV = ['Aula', 'Prática avaliativa', 'Prática instrucional', 'Prova final', 'Prova de recuperação'];
export const discNome = c => { const d = DISC.find(x => x.c === c); return d ? (d.c === 'P' ? d.n : `${d.c} ${d.n}`) : c };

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
        return { nome: discNome(c) + (ativ.length ? ` (com ${ativ.join(', ').toLowerCase()})` : ''), hor: blocos.map(x => `${hm(x.i)} às ${hm(x.f)}`).join(' e '),
          doc: [d.d1, d.d2].map(x => (x || '').trim()).filter(Boolean).join(' / '), mon: (d.mon || '').trim() };
      });
      // o modelo tem duas linhas de disciplina; a partir da terceira, junta na segunda
      const d2 = disc.length > 2 ? { nome: disc.slice(1).map(x => x.nome).join(' / '), hor: disc.slice(1).map(x => x.hor).join(' / '), doc: disc.slice(1).map(x => x.doc).filter(Boolean).join(' / ') } : disc[1];
      out.push({ data: fmtD(iso), turno, d1: disc[0], d2: d2 || null, monitor: [...new Set(disc.map(x => x.mon).filter(Boolean))].join(' / '), coord: (docentes.coordenador || '').trim() });
    }
  });
  return out;
}
