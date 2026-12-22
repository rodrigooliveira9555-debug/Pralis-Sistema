import { ErroProjecao, booleano, lista, numero, objeto, texto, textoObrigatorio } from "./leitura.ts";

// DES - Horários e Escalas de trabalho (DP bloco 03a): documento cicluz-horarios-v1 → tabela horarios.
// Formato gravado por telas-site/src/telas/horarios/dados.ts: { version: 1, jornadas: [...], shifts: [...], scales: [...] }. Só `jornadas` vira tabela
// (shifts e scales são o formato de antes, que a tela ainda lê). Cada jornada tem `modelo` (formato do Organograma Multifuncional,
// 28/11/2026); a gravada antes da conversão só tem os campos antigos (name, padrao {start,end,breakStart,breakEnd}, dias {"1": …}).

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DIA = /^[0-6]$/;

function hora(valor: unknown, onde: string): string | null {
  const limpo = texto(valor);
  if (limpo === null) return null;
  if (!HORA.test(limpo)) throw new ErroProjecao(`${onde}: hora "${limpo}" fora do formato HH:MM`);
  return limpo;
}

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

function minutosDoIntervalo(valor: unknown, onde: string): number | null {
  const n = numero(valor, onde);
  if (n === null) return null;
  if (!Number.isInteger(n) || n < 0 || n > 1440) throw new ErroProjecao(`${onde}: ${n} minutos não é um intervalo aceito`);
  return n;
}

function diasDaSemana(valores: unknown[], onde: string): number[] {
  const dias = new Set<number>();
  for (const bruto of valores) {
    const dia = String(bruto);
    if (!DIA.test(dia)) throw new ErroProjecao(`${onde}: dia da semana "${dia}" inválido`);
    dias.add(Number(dia));
  }
  return [...dias].sort((a, b) => a - b);
}

export function lerHorarios(documento: unknown) {
  if (documento === null) return [];
  const raiz = objeto(documento, "Horários");
  const vistos = new Set<string>();
  return lista(raiz["jornadas"], "Horários").map((bruto, posicao) => {
    const item = objeto(bruto, `Horário ${posicao + 1}`);
    const id = textoObrigatorio(item["id"], `Horário ${posicao + 1}, id`);
    if (vistos.has(id)) throw new ErroProjecao(`Horário ${id}: id repetido`);
    vistos.add(id);
    const onde = `Horário ${texto(item["name"]) ?? id}`;
    const semHistorico = { ...item };
    delete semHistorico["history"];

    if (item["modelo"] !== undefined && item["modelo"] !== null) {
      const m = objeto(item["modelo"], `${onde}, modelo`);
      const carga = numero(m["cargaSemanal"], `${onde}, carga semanal`);
      return {
        id,
        nome: textoObrigatorio(m["nome"] ?? item["name"], `${onde}, nome`),
        sigla: texto(m["sigla"]),
        escala: texto(m["escala"]),
        diasSemana: diasDaSemana(lista(m["dias"], `${onde}, dias`), `${onde}, dias`),
        entrada: hora(m["entrada"], `${onde}, entrada`),
        saida: hora(m["saida"], `${onde}, saída`),
        intervaloInicio: hora(m["intervaloInicio"], `${onde}, início do intervalo`),
        intervaloMin: minutosDoIntervalo(m["intervaloMin"], `${onde}, intervalo`),
        cargaSemanalMin: carga === null ? null : Math.round(carga * 60),
        porDia: m["porDia"] === undefined || m["porDia"] === null ? {} : objeto(m["porDia"], `${onde}, horário por dia`),
        ativo: booleano(item["active"], true),
        modelo: semHistorico
      };
    }

    // Gravada antes da conversão para o Horário / Escala novo.
    const padrao = item["padrao"] === undefined || item["padrao"] === null ? {} : objeto(item["padrao"], `${onde}, padrão`);
    const dias = item["dias"] === undefined || item["dias"] === null ? {} : objeto(item["dias"], `${onde}, dias`);
    const inicio = hora(padrao["breakStart"], `${onde}, início do intervalo`);
    const fim = hora(padrao["breakEnd"], `${onde}, fim do intervalo`);
    return {
      id,
      nome: textoObrigatorio(item["name"], `${onde}, nome`),
      sigla: null,
      escala: null,
      diasSemana: diasDaSemana(Object.keys(dias).filter((d) => dias[d]), `${onde}, dias`),
      entrada: hora(padrao["start"], `${onde}, entrada`),
      saida: hora(padrao["end"], `${onde}, saída`),
      intervaloInicio: inicio && fim ? inicio : null,
      intervaloMin: inicio && fim ? (minutos(fim) - minutos(inicio) + 1440) % 1440 : null,
      cargaSemanalMin: null,
      porDia: {},
      ativo: booleano(item["active"], true),
      modelo: semHistorico
    };
  });
}
