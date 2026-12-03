import { cnpjValido, cpfValido } from "../convites.ts";
import type { TabelaCodigosQuestor } from "./colunas-questor.ts";
import {
  CNPJ_HOMOLOGACAO,
  CODIGO_EMPRESA_HOMOLOGACAO,
  MODELO,
  REGISTROS,
  colunas,
  ehRegistro,
  rotuloErro,
  totalDeColunas,
  type Coluna,
  type Registro,
} from "./layout.ts";
import { BOM, foraDo1252 } from "./windows1252.ts";

// Montagem e conferência dos arquivos de importação do Questor: admissão (A, B, C e D, uma pessoa por arquivo) e eventos
// variáveis (E). Separador ";", sem cabeçalho, CR+LF, Windows-1252. A importação manual da ConPlus NÃO confere o arquivo
// (resposta de 03/12/2026: número de colunas, negativos, CPF com contrato e banco/agência passam sem erro e gravam errado):
// por isso o S2 confere tudo antes do envio, apontando linha e coluna. O arquivo gerado é sempre conferido lendo-o de volta.

export const FIM_DE_LINHA = "\r\n";
export const LIMITE_BYTES = 5_242_880;
const digitos = (v: string) => v.replace(/\D/g, "");

export type Valores = Partial<Record<number, string>>;
export type EmpresaDoArquivo = { cnpj: string; codigo: string };
export const EMPRESA_HOMOLOGACAO: EmpresaDoArquivo = {
  cnpj: CNPJ_HOMOLOGACAO,
  codigo: CODIGO_EMPRESA_HOMOLOGACAO,
};

/** Uma linha a partir dos valores por coluna. Fixas e copiadas (identificador, CNPJ, código da empresa, D3/D4, E9–E13) saem daqui. */
export function montarLinha(reg: Registro, valores: Valores, empresa: EmpresaDoArquivo, titular: Valores = {}): string {
  const partes = colunas(reg).map((c) => {
    if (c.fixo === "valor") return c.valor;
    if (c.fixo === "cnpj") return empresa.cnpj;
    if (c.fixo === "empresa") return empresa.codigo;
    if (c.deriva) return (titular[c.deriva[1]] ?? "").trim();
    return (valores[c.n] ?? "").trim();
  });
  return partes.join(";") + (REGISTROS[reg].pontoFinal ? ";" : "");
}

/** Linha C ou D sem nenhum dado além do fixo/copiado não vai no arquivo (a ConPlus não aceita linha vazia). */
export function temDado(reg: Registro, valores: Valores) {
  return colunas(reg).some((c) => !c.fixo && !c.deriva && (valores[c.n] ?? "").trim() !== "");
}

export type Admissao = { a: Valores; b: Valores; c: Valores; d: Valores[] };

/** Admissão de uma pessoa → linhas A, B, C (se houver dado) e uma D por dependente com dado. */
export function montarAdmissao(adm: Admissao, empresa: EmpresaDoArquivo): string[] {
  const titular: Valores = {
    6: (adm.a[6] ?? "").trim(),
    9: (adm.a[9] ?? "").trim(),
  };
  const linhas = [montarLinha("A", adm.a, empresa), montarLinha("B", adm.b, empresa)];
  if (temDado("C", adm.c)) linhas.push(montarLinha("C", adm.c, empresa));
  for (const dep of adm.d) if (temDado("D", dep)) linhas.push(montarLinha("D", dep, empresa, titular));
  return linhas;
}

export type EventoDoArquivo = {
  periodo: string;
  seq: string;
  contrato: string;
  evento: string;
  referencia: string;
  valor: string;
};

/** Eventos variáveis → linhas E (coluna 2 = código da empresa no Questor). */
export function montarEventos(eventos: readonly EventoDoArquivo[], empresa: EmpresaDoArquivo): string[] {
  return eventos.map((x) =>
    montarLinha(
      "E",
      {
        3: x.periodo,
        4: x.seq,
        5: x.contrato,
        6: x.evento,
        7: x.referencia,
        8: x.valor,
      },
      empresa,
    ),
  );
}

export const juntar = (linhas: readonly string[]) => linhas.map((l) => l + FIM_DE_LINHA).join("");

/** Valores por coluna de uma linha pronta (o inverso de montarLinha). */
export function valoresDaLinha(linha: string): Valores {
  const v: Valores = {};
  linha.split(";").forEach((x, i) => {
    v[i + 1] = x;
  });
  return v;
}

export const igualAoModelo = (linhas: readonly string[]) => {
  const m = [MODELO.A, MODELO.B, MODELO.C, MODELO.D];
  return linhas.length === m.length && linhas.every((l, i) => l === m[i]);
};

// ============================== Conferência de um valor ==============================

/** Uma data dd/mm/aaaa que existe no calendário. */
export function dataValida(t: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (!m) return false;
  const [d, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, d));
  return ano >= 1900 && data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === d;
}

/**
 * Tabelas de códigos importadas, para conferir as colunas que levam código de tabela (cargo, banco, agência…). Devolve
 * null quando a tabela ainda não foi importada: aí o código não é conferido (a tela avisa que falta a tabela).
 */
export type ConferirCodigo = (tabela: TabelaCodigosQuestor, codigo: string) => boolean | null;

/** Problema de um valor numa coluna, ou "". Vale para o formulário e para o arquivo lido. */
export function problemaDoValor(c: Coluna, bruto: string | undefined, conferir?: ConferirCodigo): string {
  const v = bruto ?? "";
  const t = v.trim();
  if (/[;\r\n]/.test(v)) return 'tem ";" ou quebra de linha, que deslocariam as colunas';
  const fora = foraDo1252(v);
  if (fora.length) return "tem caractere que não existe em Windows-1252: " + fora.join(" ");
  if (c.n === 1) return t === c.registro ? "" : "identificador diferente de " + c.registro;
  if (t === "") return c.obrigatorio ? "campo obrigatório vazio" : "";
  if (/^-\s*\d/.test(t)) return "valor negativo";
  if (c.fixo === "valor" && t !== c.valor) return c.valor === "" ? "deve ficar vazia" : "deve ser " + c.valor;
  if (c.tamanho && t.length > c.tamanho)
    return "mais de " + c.tamanho + " caracteres (o Questor aceita até " + c.tamanho + ")";
  switch (c.tipo) {
    case "data":
      if (!dataValida(t)) return "data inválida: use dd/mm/aaaa";
      break;
    case "decimal":
      if (!/^\d+(,\d+)?$/.test(t))
        return /^\d+\.\d+$/.test(t) || /\d\.\d{3}/.test(t)
          ? "use vírgula como separador decimal e nenhum ponto (ex.: 2500,00)"
          : "número inválido (ex.: 5,00)";
      break;
    case "cpf":
      if (!/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(t)) return "CPF sem a pontuação 000.000.000-00";
      if (!cpfValido(t)) return "CPF inválido (dígitos verificadores)";
      break;
    case "cnpj":
      if (!cnpjValido(t)) return "CNPJ inválido";
      break;
    case "inteiro":
    case "codigo":
      if (c.opcoes.length === 0 && !/^\d+$/.test(t)) return "use só números";
      break;
    case "email":
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "e-mail inválido";
      break;
    default:
      break;
  }
  if (c.registro === "B" && c.n === 74 && t === "0") return "0 (Não se aplica) não é válido para o eSocial";
  if (c.opcoes.length && !c.opcoes.some(([k]) => k === t)) {
    return (
      "código não aceito (" +
      (c.opcoes.length <= 10 ? "use " + c.opcoes.map(([k]) => k).join(", ") : "veja a lista do campo") +
      ")"
    );
  }
  // A agência é conferida com o banco, na conferência da linha B.
  if (c.tabela && c.tabela !== "agencias" && conferir && conferir(c.tabela, t) === false)
    return "código fora da tabela da ConPlus";
  return "";
}

// ============================== Leitura de um arquivo ==============================

export type ColunaLida = {
  n: number;
  rotulo: string;
  campo: string;
  valor: string;
  problema: string;
};
export type LinhaLida = {
  numero: number;
  bruta: string;
  registro: string;
  layout: string;
  esperado: number;
  contagem: number;
  sobraFinal: boolean;
  colunas: ColunaLida[];
  erros: { coluna: number; campo?: string; msg: string }[];
};

/**
 * Lê o texto de um arquivo e devolve cada linha com as colunas rotuladas e os problemas. Linhas em branco são ignoradas.
 * N colunas = N-1 separadores; um ";" a mais no fim (coluna extra vazia) é aceito, como confirmou a ConPlus.
 */
export function ler(texto: string, conferir?: ConferirCodigo): LinhaLida[] {
  const linhas: LinhaLida[] = [];
  texto
    .replace(BOM, "")
    .split(/\r\n|\n|\r/)
    .forEach((bruta, i) => {
      if (bruta.trim() === "") return;
      const partes = bruta.split(";");
      const reg = (partes[0] ?? "").trim().toUpperCase();
      const numero = i + 1;
      if (!ehRegistro(reg)) {
        linhas.push({
          numero,
          bruta,
          registro: reg,
          layout: "",
          esperado: 0,
          contagem: partes.length,
          sobraFinal: false,
          colunas: [],
          erros: [
            {
              coluna: 1,
              msg: 'registro "' + (partes[0] ?? "") + '" não pertence aos layouts (A, B, C, D ou E)',
            },
          ],
        });
        return;
      }
      const total = totalDeColunas(reg);
      let vals = partes;
      let sobraFinal = false;
      if (partes.length === total + 1 && partes[partes.length - 1] === "") {
        vals = partes.slice(0, -1);
        sobraFinal = true;
      }
      const linha: LinhaLida = {
        numero,
        bruta,
        registro: reg,
        layout: REGISTROS[reg].layout,
        esperado: total,
        contagem: vals.length,
        sobraFinal,
        colunas: [],
        erros: [],
      };
      if (vals.length !== total)
        linha.erros.push({
          coluna: 0,
          msg:
            "registro " + reg + " com " + vals.length + " colunas; o layout " + REGISTROS[reg].layout + " tem " + total,
        });
      const cols = colunas(reg);
      linha.colunas = vals.map((valor, k) => {
        const c = cols[k];
        if (!c)
          return {
            n: k + 1,
            rotulo: "Coluna " + (k + 1) + " (a mais)",
            campo: "",
            valor,
            problema: "",
          };
        const problema = problemaDoValor(c, valor, conferir);
        if (problema)
          linha.erros.push({
            coluna: c.n,
            campo: rotuloErro(c),
            msg: problema,
          });
        return { n: c.n, rotulo: c.rotulo, campo: c.campo, valor, problema };
      });
      linhas.push(linha);
    });
  return linhas;
}

export type Apontamento = {
  linha: number;
  registro: string;
  coluna: number;
  campo: string;
  msg: string;
  texto: string;
};
export type Conferencia = {
  linhas: LinhaLida[];
  erros: Apontamento[];
  avisos: Apontamento[];
  grupo: "" | "Admissao" | "EventoVariavel";
};

export type OpcoesConferencia = {
  bytes?: number;
  conferir?: ConferirCodigo;
  /** Agência existe para o banco (tabela Agências da ConPlus)? null = tabela não importada. */
  agenciaDoBanco?: (banco: string, agencia: string) => boolean | null;
  /** CPF (só dígitos) que já tem contrato ou pré-admissão na ConPlus (lista de ativos importada). */
  cpfComContrato?: (cpf: string) => boolean;
};

/** Conferência do arquivo inteiro: as linhas mais as regras de conjunto. Erro bloqueia o envio; aviso não. */
export function validar(texto: string, op: OpcoesConferencia = {}): Conferencia {
  const linhas = ler(texto, op.conferir);
  const erros: Apontamento[] = [];
  const avisos: Apontamento[] = [];
  const add = (lista: Apontamento[], l: LinhaLida | null, e: { coluna?: number; campo?: string; msg: string }) =>
    lista.push({
      linha: l ? l.numero : 0,
      registro: l ? l.registro : "",
      coluna: e.coluna ?? 0,
      campo: e.campo ?? "",
      msg: e.msg,
      texto: (l ? "Linha " + l.numero + ": " : "") + (e.campo ? e.msg + " em " + e.campo : e.msg),
    });
  if (!linhas.length) add(erros, null, { msg: "arquivo vazio" });
  if (op.bytes && op.bytes > LIMITE_BYTES) add(erros, null, { msg: "arquivo acima de 5 MB (" + op.bytes + " bytes)" });
  for (const l of linhas) for (const e of l.erros) add(erros, l, e);
  const regs = linhas.map((l) => l.registro).filter(ehRegistro);
  const temE = regs.includes("E");
  const temAdm = regs.some((r) => r !== "E");
  if (temE && temAdm)
    add(erros, null, {
      msg: "o arquivo mistura eventos (E) com admissão (A a D): um arquivo para cada",
    });
  const grupo = temAdm ? "Admissao" : temE ? "EventoVariavel" : "";
  const valor = (l: LinhaLida, n: number) => (l.colunas[n - 1]?.valor ?? "").trim();

  if (temAdm) {
    const qA = regs.filter((r) => r === "A").length;
    const qB = regs.filter((r) => r === "B").length;
    if (!qA)
      add(erros, null, {
        msg: "falta a linha A: A e B são o mínimo da admissão",
      });
    if (!qB)
      add(erros, null, {
        msg: "falta a linha B: A e B são o mínimo da admissão",
      });
    if (qA > 1)
      add(avisos, null, {
        msg: qA + " admissões no mesmo arquivo: a ConPlus orienta uma pessoa por arquivo",
      });
    if (regs.filter((r) => r === "C").length > 1 && qA <= 1)
      add(erros, null, {
        msg: "mais de uma linha C: a C é uma linha só por pessoa",
      });
    const a = linhas.find((l) => l.registro === "A");
    for (const l of linhas) {
      if ((l.registro === "C" || l.registro === "D") && l.colunas.length) {
        const cols = colunas(l.registro);
        if (
          !l.colunas.some((c, k) => {
            const col = cols[k];
            return col && !col.fixo && !col.deriva && c.valor.trim() !== "";
          })
        ) {
          add(erros, l, {
            msg: "linha " + l.registro + " sem nenhum dado: omita a linha em vez de mandá-la vazia",
          });
        }
      }
      if (l.registro === "D" && a && qA === 1) {
        if (valor(l, 3) !== valor(a, 6))
          add(erros, l, {
            coluna: 3,
            campo: "CPFFUNC (coluna 3)",
            msg: "diferente do CPF do A",
          });
        if (valor(l, 4) !== valor(a, 9))
          add(erros, l, {
            coluna: 4,
            campo: "DATAADM (coluna 4)",
            msg: "diferente da admissão do A",
          });
      }
    }
    const ordem: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
    let ultima = -1;
    if (qA === 1) {
      for (const l of linhas) {
        const o = ordem[l.registro];
        if (o === undefined) continue;
        if (o < ultima) add(avisos, l, { msg: "fora da ordem do modelo (A, B, C, D)" });
        ultima = Math.max(ultima, o);
      }
    }
    for (const l of linhas.filter((x) => x.registro === "B" && x.colunas.length >= 65)) {
      const colB = colunas("B");
      if (valor(l, 60) === "3") {
        for (const n of [61, 62, 63, 64, 65]) {
          const c = colB[n - 1];
          if (c && !valor(l, n))
            add(erros, l, {
              coluna: n,
              campo: rotuloErro(c),
              msg: "obrigatório no pagamento em conta (MODOPGTO = 3)",
            });
        }
      }
      if (valor(l, 63) && !valor(l, 62))
        add(erros, l, {
          coluna: 63,
          campo: "NUMEROAGENCIA (coluna 63)",
          msg: "agência sem banco",
        });
      if (valor(l, 63) && valor(l, 62) && op.agenciaDoBanco?.(valor(l, 62), valor(l, 63)) === false) {
        add(erros, l, {
          coluna: 63,
          campo: "NUMEROAGENCIA (coluna 63)",
          msg: "agência não cadastrada para este banco no Questor (tabela Agências)",
        });
      }
    }
    if (a && op.cpfComContrato && op.cpfComContrato(digitos(valor(a, 6)))) {
      add(avisos, a, {
        coluna: 6,
        campo: "CPFFUNC (coluna 6)",
        msg: "este CPF já tem contrato ativo na ConPlus: confira se não é readmissão ou envio repetido",
      });
    }
  }
  if (temE) {
    const vistos = new Map<string, number>();
    for (const l of linhas.filter((x) => x.registro === "E" && x.colunas.length >= 5)) {
      const k = [valor(l, 2), valor(l, 3), valor(l, 4), valor(l, 5)].join("|");
      const antes = vistos.get(k);
      if (antes !== undefined)
        add(avisos, l, {
          msg: "mesma empresa, período, SEQ e contrato da linha " + antes + ": o Questor ignora o repetido",
        });
      else vistos.set(k, l.numero);
      if (/^\d{7,}$/.test(valor(l, 2))) {
        add(erros, l, {
          coluna: 2,
          campo: "CODIGOEMPRESA (coluna 2)",
          msg: "vai o código da empresa no Questor (ex.: 257), não o CNPJ",
        });
      }
    }
  }
  return { linhas, erros, avisos, grupo };
}
