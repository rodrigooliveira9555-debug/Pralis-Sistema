import type { Valores } from "./arquivo.ts";
import type { ItemCodigo, TabelaCodigos } from "./codigos.ts";
import { ACENTOS } from "./windows1252.ts";

// Do Cadastro completo do S2 para a admissão do Questor (A, B, C e D), com a lista do que falta ("prontidão", como no S1).
// De-para do S1 (shared/src/conplus/questor-de-para.ts): só converte quando o texto da ficha tem código certo; o resto vira
// pendência explícita, nunca um código "parecido". Nada aqui grava: recebe a pessoa e devolve valores + pendências.

const norm = (t: string | undefined | null) =>
  String(t ?? "")
    .normalize("NFD")
    .replace(ACENTOS, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const digitos = (v: string | undefined | null) => String(v ?? "").replace(/\D/g, "");
const tabela = (pares: Record<string, string>) => new Map(Object.entries(pares).map(([k, v]) => [norm(k), v]));

type DeParaCampo = {
  codigos: Map<string, string>;
  pendentes: Map<string, string>;
};
export const DE_PARA: Record<
  "SEXO" | "RACACOR" | "ESTADOCIVIL" | "NACIONALIDADE" | "GRAUINSTR" | "PARENTESCO",
  DeParaCampo
> = {
  SEXO: {
    codigos: tabela({ Masculino: "1", Feminino: "2" }),
    pendentes: new Map(),
  },
  RACACOR: {
    codigos: tabela({
      Indígena: "1",
      Branca: "2",
      Preta: "4",
      Amarela: "6",
      Parda: "8",
      "Não Informado": "9",
    }),
    pendentes: tabela({
      "Não declarado":
        'a ficha diz "Não declarado" e o Questor "Não Informado"; equivalência a confirmar com a ConPlus',
    }),
  },
  ESTADOCIVIL: {
    codigos: tabela({
      Solteiro: "1",
      "Solteiro(a)": "1",
      Casado: "2",
      "Casado(a)": "2",
      "Divorciado ou Separado Judicialmente": "3",
      "Divorciado(a)": "3",
      "Separado(a) judicialmente": "3",
      Viúvo: "4",
      "Viúvo(a)": "4",
      Concubinato: "5",
      Outros: "6",
    }),
    pendentes: tabela({
      "União estável": 'o Questor não tem "União estável"; Concubinato (5) ou Outros (6) depende da ConPlus',
    }),
  },
  NACIONALIDADE: {
    codigos: tabela({
      Brasileiro: "10",
      Brasileira: "10",
      "Brasileiro nascido no exterior": "15",
      "Naturalizado brasileiro": "20",
      "Brasileira naturalizada": "20",
    }),
    pendentes: tabela({
      Estrangeira: '"Estrangeira" não tem código: escolha a nacionalidade específica',
    }),
  },
  GRAUINSTR: {
    codigos: tabela({
      Analfabeto: "1",
      "Até o 5º ano incompleto": "2",
      "Até o 5º ano incompleto do Ensino Fundamental": "2",
      "5º ano completo": "3",
      "5º ano completo do Ensino Fundamental": "3",
      "6º ao 9º ano incompleto": "4",
      "Do 6º ao 9º ano do Ensino Fundamental incompleto": "4",
      "Ensino fundamental completo": "5",
      "Ensino médio incompleto": "6",
      "Ensino médio completo": "7",
      "Educação superior incompleta": "8",
      "Educação superior completa": "9",
      Especialização: "10",
      "Mestrado completo": "11",
      "Doutorado completo": "12",
      "Ph. D.": "13",
    }),
    pendentes: new Map(),
  },
  PARENTESCO: {
    codigos: tabela({
      "Filho(a)": "01",
      "Filho/Filha": "01",
      Cônjuge: "02",
      "Pai/Mãe": "03",
      Pai: "03",
      Mãe: "03",
      "Enteado(a)": "11",
      "Enteado/Enteada": "11",
      Outro: "14",
      Outros: "14",
      "Menor Sob Tutela": "15",
    }),
    pendentes: tabela({
      "Companheiro(a)":
        'o Questor só aceita companheiro(a) "com filho ou mais de 5 anos" (16); a ficha não registra a condição',
      "Tutelado(a)": 'o Questor fala em "Menor Sob Tutela" (15); a ficha não restringe o tutelado a menor',
    }),
  },
};

export type Conversao = { ok: true; codigo: string } | { ok: false; motivo: string };
export function converter(campo: keyof typeof DE_PARA, valor: string): Conversao {
  const t = DE_PARA[campo];
  const k = norm(valor);
  if (!k) return { ok: false, motivo: "vazio" };
  const codigo = t.codigos.get(k);
  if (codigo) return { ok: true, codigo };
  return {
    ok: false,
    motivo: t.pendentes.get(k) ?? '"' + valor + '" não tem código no Questor para ' + campo,
  };
}

export const formatos = {
  cpf: (v: string | undefined) => {
    const d = digitos(v);
    return d.length === 11 ? d.slice(0, 3) + "." + d.slice(3, 6) + "." + d.slice(6, 9) + "-" + d.slice(9) : "";
  },
  /** CEP como no modelo aceito pela ConPlus ("36025-000"). */
  cep: (v: string | undefined) => {
    const d = digitos(v);
    return d.length === 8 ? d.slice(0, 5) + "-" + d.slice(5) : "";
  },
  dataIso: (iso: string | undefined) =>
    /^\d{4}-\d{2}-\d{2}$/.test(iso ?? "") ? `${iso?.slice(8, 10)}/${iso?.slice(5, 7)}/${iso?.slice(0, 4)}` : "",
  dataBr: (t: string | undefined) => (/^\d{2}\/\d{2}\/\d{4}$/.test((t ?? "").trim()) ? (t ?? "").trim() : ""),
  /** Telefone → [DDD, número] (11 dígitos = celular, 10 = fixo). */
  telefone: (v: string | undefined): [string, string] | null => {
    const d = digitos(v).replace(/^55(?=\d{10,11}$)/, "");
    return d.length === 11 || d.length === 10 ? [d.slice(0, 2), d.slice(2)] : null;
  },
};

/** A pessoa do Cadastro do S2 (cicluz-pessoas-v1), só o que a admissão usa. */
export type PessoaDoCadastro = {
  name?: string;
  cpf?: string;
  birthDate?: string;
  email?: string;
  whatsapp?: string;
  jobName?: string;
  shift?: string | { name?: string };
  complete?: {
    status?: string;
    summary?: [string, unknown][];
    deps?: [string, unknown][][];
  };
};

export type Pendencia = {
  registro: string;
  coluna: number;
  campo: string;
  motivo: string;
  com: "ficha" | "DP" | "códigos" | "ConPlus";
};
export type AdmissaoMontada = {
  a: Valores;
  b: Valores;
  c: Valores;
  d: Valores[];
  pendencias: Pendencia[];
};

/** As tabelas de códigos da empresa já importadas (cargos, escalas, filiais da empresa; municípios e logradouros gerais). */
export type CodigosParaAdmissao = Partial<Record<TabelaCodigos, readonly ItemCodigo[]>>;

// Adiantamento por empresa (resposta da ConPlus de 03/12/2026): o Instituto Cicluz não recebe; TNP, Lisboa e Burpiz recebem 40%.
const INSTITUTO_CICLUZ = "56941765000180";

/** Monta a admissão de uma pessoa para a empresa (CNPJ, 14 dígitos). O que é do contrato fica com o DP. */
export function montarDaPessoa(p: PessoaDoCadastro, cnpj: string, cod: CodigosParaAdmissao = {}): AdmissaoMontada {
  const ficha = new Map<string, string>();
  for (const [k, v] of p.complete?.summary ?? []) if (!ficha.has(norm(k))) ficha.set(norm(k), String(v ?? "").trim());
  const f = (nome: string) => ficha.get(norm(nome)) ?? "";
  const a: Valores = {};
  const b: Valores = {};
  const c: Valores = {};
  const d: Valores[] = [];
  const pend: Pendencia[] = [];
  const falta = (registro: string, coluna: number, campo: string, motivo: string, com: Pendencia["com"]): void => {
    pend.push({ registro, coluna, campo, motivo, com });
  };
  const por = (alvo: Valores, registro: string, coluna: number, campo: string, valor: string, motivoVazio: string) => {
    if (valor) alvo[coluna] = valor;
    else falta(registro, coluna, campo, motivoVazio, "ficha");
  };
  const deParaCampo = (alvo: Valores, registro: string, coluna: number, campo: keyof typeof DE_PARA, valor: string) => {
    if (!valor) {
      falta(registro, coluna, campo, "a ficha não tem este dado", "ficha");
      return;
    }
    const r = converter(campo, valor);
    if (r.ok) alvo[coluna] = r.codigo;
    else falta(registro, coluna, campo, r.motivo, "ConPlus");
  };
  const daEmpresa = (t: TabelaCodigos) => (cod[t] ?? []).filter((x) => !x.cnpj || x.cnpj === cnpj);
  /** Código pela descrição (única); municípios também pela UF. */
  const porNome = (t: TabelaCodigos, nome: string, uf = "") => {
    const n = norm(nome);
    if (!n) return "";
    const achados = daEmpresa(t).filter(
      (x) => norm(x.descricao) === n && (!uf || norm(x.dados["SIGLAESTADO"]) === norm(uf)),
    );
    return achados.length === 1 ? (achados[0]?.codigo ?? "") : "";
  };
  const temTabela = (t: TabelaCodigos) => (cod[t]?.length ?? 0) > 0;

  // A — o que vem da pessoa
  por(a, "A", 6, "CPFFUNC", formatos.cpf(p.cpf || f("CPF")), "CPF ausente ou inválido");
  por(a, "A", 7, "NOMEFUNC", (p.name || f("Nome completo")).toUpperCase(), "sem nome");
  por(
    a,
    "A",
    8,
    "DATANASC",
    formatos.dataIso(p.birthDate) || formatos.dataBr(f("Data de nascimento")),
    "sem data de nascimento",
  );
  // A — contrato (com o DP)
  for (const [n, campo] of [
    [5, "CODIGOTIPOCONTR"],
    [9, "DATAADM"],
    [10, "CATEGESOCIAL"],
    [11, "CATEGORIA"],
    [13, "DIACONTREXP"],
    [14, "DIAPRORROGCONTREXP"],
    [19, "TIPOSALARIO"],
    [20, "VALORSAL"],
  ] as const) {
    falta("A", n, campo, "dado do contrato", "DP");
  }
  const cargo = porNome("cargos", p.jobName ?? "");
  if (cargo) a[18] = cargo;
  else
    falta(
      "A",
      18,
      "CODIGOCARGO",
      p.jobName ? 'cargo "' + p.jobName + '" sem código igual na tabela Cargos da empresa' : "pessoa sem cargo",
      p.jobName ? "códigos" : "DP",
    );

  // B — endereço, naturalidade e dados pessoais
  por(b, "B", 5, "CEPFUNC", formatos.cep(f("CEP")), "sem CEP válido");
  const lograd = f("Logradouro");
  por(b, "B", 7, "ENDERFUNC", lograd.toUpperCase(), "sem logradouro");
  const tipo = tipoLogradouro(lograd, cod.tipos_logradouro ?? []);
  if (tipo) b[6] = tipo;
  else if (lograd)
    falta(
      "B",
      6,
      "CODIGOTIPOLOGRAD",
      temTabela("tipos_logradouro")
        ? "tipo de logradouro não reconhecido no início do endereço"
        : "importe a tabela Tipos de logradouro",
      temTabela("tipos_logradouro") ? "DP" : "códigos",
    );
  por(b, "B", 8, "NUMEROENDER", f("Número"), "sem número");
  if (f("Complemento")) b[9] = f("Complemento").toUpperCase();
  por(b, "B", 10, "BAIRROFUNC", f("Bairro").toUpperCase(), "sem bairro");
  por(b, "B", 11, "SIGLAESTADO", f("UF").toUpperCase(), "sem UF");
  const municipio = (coluna: number, campo: string, nome: string, uf: string, rotulo: string) => {
    const codigo = porNome("municipios", nome, uf);
    if (codigo) b[coluna] = codigo;
    else if (!nome) falta("B", coluna, campo, "sem " + rotulo, "ficha");
    else
      falta(
        "B",
        coluna,
        campo,
        temTabela("municipios")
          ? rotulo + ' "' + nome + '" sem código na tabela Municípios'
          : "importe a tabela Municípios",
        "códigos",
      );
  };
  municipio(12, "CODIGOMUNIC", f("Município"), f("UF"), "município");
  por(b, "B", 13, "SIGLAESTADONASC", f("UF onde nasceu").toUpperCase(), "sem UF de nascimento");
  municipio(14, "CODIGOMUNICNASC", f("Naturalidade"), f("UF onde nasceu"), "naturalidade");
  deParaCampo(b, "B", 15, "SEXO", f("Sexo"));
  deParaCampo(b, "B", 16, "RACACOR", f("Raça/cor"));
  deParaCampo(b, "B", 25, "ESTADOCIVIL", f("Estado civil"));
  deParaCampo(b, "B", 26, "GRAUINSTR", f("Escolaridade"));
  deParaCampo(b, "B", 27, "NACIONALIDADE", f("Nacionalidade"));
  const simNao = (v: string) => (norm(v) === "sim" ? "1" : norm(v) === "nao" ? "0" : "");
  const primeiro = simNao(f("Primeiro emprego com carteira assinada?"));
  if (primeiro) {
    b[84] = primeiro;
    b[42] = primeiro === "1" ? "1" : "2";
    b[43] = primeiro === "1" ? "10" : "20";
  } else falta("B", 84, "INDICATPRIMEMP", "a ficha não diz se é o primeiro emprego", "ficha");
  const seguro = simNao(f("Está recebendo seguro-desemprego?"));
  if (seguro) b[44] = seguro;
  por(b, "B", 82, "MAE", f("Nome da mãe").toUpperCase(), "sem nome da mãe");
  if (f("Nome do pai")) b[81] = f("Nome do pai").toUpperCase();
  const escalaNome = typeof p.shift === "string" ? p.shift : (p.shift?.name ?? "");
  const escala = porNome("escalas", escalaNome);
  if (escala) b[72] = escala;
  else falta("B", 72, "CODIGOESCALA", "escala de trabalho", "DP");
  const filiais = daEmpresa("filiais");
  if (filiais.length === 1 && filiais[0]) b[40] = filiais[0].codigo;
  else
    falta(
      "B",
      40,
      "CODIGOESTAB",
      filiais.length ? "mais de uma filial: escolha a da pessoa" : "importe a tabela Filiais",
      filiais.length ? "DP" : "códigos",
    );
  if (cnpj === INSTITUTO_CICLUZ) b[57] = "3";
  else {
    b[59] = "40,00";
    falta(
      "B",
      57,
      "RECEBEADTO",
      "a confirmar com o DP: 1 (no mês da admissão), 2 (mês seguinte) ou 4 (após a experiência)",
      "DP",
    );
  }
  for (const [n, campo] of [
    [41, "CLASSIFORGAN"],
    [48, "CODIGOLOCALCTB"],
    [49, "SINDICALIZADO"],
    [50, "DESCMENSSIND"],
    [51, "DESCCUSTCONFED"],
    [52, "DESCTAXAASSIST"],
    [53, "DESCONTAREVSAL"],
    [54, "DESCCONTRIBSIND"],
    [56, "CLAUSULAASSEGRESC"],
    [60, "MODOPGTO"],
    [74, "TIPOJORNADA"],
    [75, "DESCRTIPOJORNADA"],
  ] as const) {
    falta("B", n, campo, "dado do contrato", "DP");
  }
  for (const [n, campo] of [
    [30, "TMPRESID"],
    [33, "NUMEROCTPS"],
    [34, "SERIECTPS"],
    [35, "SIGLAESTADOCTPS"],
  ] as const) {
    falta(
      "B",
      n,
      campo,
      n === 30 ? "tempo de residência: 1 (indeterminado) para brasileiro" : "a ficha ainda não coleta este dado",
      n === 30 ? "DP" : "ficha",
    );
  }

  // C — contato e nome social
  if (f("Nome social")) c[4] = f("Nome social").toUpperCase();
  const tel = formatos.telefone(f("Telefone") || p.whatsapp);
  if (tel) {
    if (tel[1].length === 9) {
      c[10] = tel[0];
      c[11] = tel[1];
    } else {
      c[7] = tel[0];
      c[8] = tel[1];
    }
  }
  const email = (f("E-mail") || p.email || "").trim();
  if (email) c[12] = email;

  // D — dependentes
  (p.complete?.deps ?? []).forEach((linhas, i) => {
    const m = new Map(linhas.map(([k, v]) => [norm(k), String(v ?? "").trim()]));
    const g = (k: string) => m.get(norm(k)) ?? "";
    const dep: Valores = { 5: String(i + 1) };
    const reg = "D" + (i + 1);
    if (g("Nome completo")) dep[6] = g("Nome completo").toUpperCase();
    else falta(reg, 6, "NOMEDEPEND", "sem nome", "ficha");
    const nasc = formatos.dataBr(g("Data de nascimento"));
    if (nasc) dep[7] = nasc;
    else falta(reg, 7, "DATANASC", "sem data de nascimento", "ficha");
    for (const [n, campo, rotulo] of [
      [8, "PARENTESCO", "Parentesco"],
      [10, "SEXO", "Sexo"],
      [11, "ESTADOCIVIL", "Estado civil"],
      [12, "GRAUINSTR", "Escolaridade"],
      [23, "NACIONALIDADE", "Nacionalidade"],
    ] as const) {
      deParaCampo(dep, reg, n, campo, g(rotulo));
    }
    const cpfDep = formatos.cpf(g("CPF"));
    if (cpfDep) dep[9] = cpfDep;
    falta(reg, 18, "FORMACONTROLEIR", "forma de controle do IR", "DP");
    falta(reg, 30, "FUMANTE", "a ficha ainda não coleta este dado", "ficha");
    falta(reg, 31, "CONSOMEALCOOL", "a ficha ainda não coleta este dado", "ficha");
    d.push(dep);
  });
  return { a, b, c, d, pendencias: pend };
}

/** Tipo de logradouro pela primeira palavra do endereço (tabela Tipos de logradouro: descrição ou sigla). */
export function tipoLogradouro(endereco: string, tabelaLograd: readonly ItemCodigo[]): string {
  const primeira = norm(endereco).split(" ")[0]?.replace(/\.$/, "") ?? "";
  if (!primeira) return "";
  const achado =
    tabelaLograd.find((x) => norm(x.descricao) === primeira) ??
    tabelaLograd.find((x) => norm(x.dados["SIGLA"]).replace(/\.$/, "") === primeira);
  return achado?.codigo ?? "";
}

export function resumo(pendencias: readonly Pendencia[]) {
  const r: Record<Pendencia["com"], number> = {
    ficha: 0,
    DP: 0,
    códigos: 0,
    ConPlus: 0,
  };
  for (const x of pendencias) r[x.com]++;
  return r;
}
