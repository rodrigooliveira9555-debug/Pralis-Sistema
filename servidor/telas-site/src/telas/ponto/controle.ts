import { flushSync } from "react-dom";
import type {
  ImportacaoResultado,
  ImportacoesResposta,
  PessoaNoDia,
  PontoDiaResposta,
  PontoMesResposta,
  RelogioEnvio,
  RelogioPonto,
} from "@cicluz/shared/dp/ponto-respostas.ts";
import { criarLoja } from "../../site/loja.ts";
import * as api from "./api.ts";

// Estado do DES - Ponto Eletrônico Importação: a visão (Diária, Mensal, Importações), o dia ou mês escolhido e o que o servidor
// devolveu. Cada troca relê do servidor; nada fica no aparelho.

export type Modo = "dia" | "mes" | "importacoes";
export type JanelaAberta =
  | { tipo: "ajuste"; pessoa: PessoaNoDia; data: string }
  | { tipo: "exemplo" }
  | { tipo: "apagar" }
  | { tipo: "relogio" }
  | { tipo: "desativar"; relogio: RelogioPonto }
  | null;

export type EstadoPonto = {
  modo: Modo;
  dia: string;
  mes: string;
  pessoaId: string;
  carga: "lendo" | "pronto" | "falha";
  semAcesso: boolean;
  erro: string;
  status: string;
  diaDados: PontoDiaResposta | null;
  mesDados: PontoMesResposta | null;
  importacoes: ImportacoesResposta | null;
  /** Pessoas para escolher na visão mensal (as do último dia lido). */
  pessoas: { id: string; nome: string }[];
  resultado: ImportacaoResultado | null;
  /** Um arquivo está indo para o servidor: o botão Importar AFD fica desligado (duplo clique não manda duas vezes). */
  enviando: boolean;
  /** De qual relógio é o arquivo a importar (o servidor confere o cabeçalho). Vazio = o primeiro ativo. */
  relogioId: string;
  janela: JanelaAberta;
};

export type ControlePonto = ReturnType<typeof criarControle>;

export function criarControle(hoje: () => string) {
  const loja = criarLoja<EstadoPonto>({
    modo: "dia",
    dia: hoje(),
    mes: hoje().slice(0, 7),
    pessoaId: "",
    carga: "lendo",
    semAcesso: false,
    erro: "",
    status: "",
    diaDados: null,
    mesDados: null,
    importacoes: null,
    pessoas: [],
    resultado: null,
    enviando: false,
    relogioId: "",
    janela: null,
  });
  const mudar = (parcial: Partial<EstadoPonto>) => flushSync(() => loja.mudar(parcial));
  let vez = 0;

  async function carregar() {
    const minha = ++vez;
    const e = loja.ler();
    mudar({ carga: "lendo", erro: "" });
    const falhou = (r: { erro: string; semAcesso?: boolean }) =>
      minha === vez && mudar({ carga: "falha", erro: r.erro, semAcesso: !!r.semAcesso });
    if (e.modo === "importacoes") {
      const r = await api.lerImportacoes();
      if (r.erro !== undefined) return falhou(r);
      if (minha === vez) mudar({ carga: "pronto", importacoes: r.dados, semAcesso: false });
      return;
    }
    if (e.modo === "dia") {
      const r = await api.lerDia(e.dia);
      if (r.erro !== undefined) return falhou(r);
      if (minha === vez) mudar({ carga: "pronto", diaDados: r.dados, semAcesso: false });
      return;
    }
    // Mensal: a lista de pessoas vem do cadastro (ativos e inativos), lida uma vez a cada abertura da tela.
    if (!e.pessoas.length) {
      const r = await api.lerPessoas();
      if (r.erro !== undefined) return falhou(r);
      if (minha !== vez) return;
      mudar({ pessoas: r.dados });
    }
    const s = loja.ler();
    const pessoaId = s.pessoas.some((p) => p.id === s.pessoaId) ? s.pessoaId : (s.pessoas[0]?.id ?? "");
    if (!pessoaId) return mudar({ carga: "pronto", pessoaId: "", mesDados: null, semAcesso: false });
    const r = await api.lerMes(pessoaId, s.mes);
    if (r.erro !== undefined) return falhou(r);
    if (minha === vez) mudar({ carga: "pronto", pessoaId, mesDados: r.dados, semAcesso: false });
  }

  const ir = (parcial: Partial<EstadoPonto>) => {
    mudar({ ...parcial, status: "", janela: null });
    void carregar();
  };

  /** Lê o arquivo escolhido como ISO-8859-1 (o leiaute do AFD) e manda ao servidor. */
  async function importarArquivo(arquivo: File, maxBytes: number, relogioId: string) {
    if (loja.ler().enviando) return;
    if (!relogioId) return mudar({ erro: "Escolha de qual relógio é o arquivo." });
    if (arquivo.size > maxBytes)
      return mudar({ erro: "O arquivo passa de 5 MB. Gere o AFD de um período menor no relógio." });
    mudar({ enviando: true, status: "Lendo " + arquivo.name + "…", erro: "", resultado: null });
    try {
      const texto = await new Promise<string | null>((ok) => {
        const fr = new FileReader();
        fr.onload = () => ok(typeof fr.result === "string" ? fr.result : null);
        fr.onerror = () => ok(null);
        fr.readAsText(arquivo, "ISO-8859-1");
      });
      if (texto === null) return mudar({ status: "", erro: "Não foi possível ler o arquivo neste aparelho." });
      mudar({ status: "Importando " + arquivo.name + "…" });
      const r = await api.importar(relogioId, arquivo.name, texto);
      if (r.erro !== undefined) return mudar({ status: "", erro: r.erro });
      mudar({ status: "Arquivo importado.", resultado: r.dados });
      void carregar();
    } finally {
      mudar({ enviando: false });
    }
  }

  return {
    loja,
    mudar,
    carregar,
    ir,
    importarArquivo,
    /** Gera o exemplo; devolve a mensagem de erro (a janela continua aberta) ou null. */
    async gerarExemplo(de: string, ate: string) {
      const r = await api.gerarExemplo(de, ate);
      if (r.erro !== undefined) return r.erro;
      mudar({
        status: "Exemplo gerado: dados simulados, marcados como arquivo de exemplo.",
        resultado: r.dados,
        erro: "",
      });
      void carregar();
      return null;
    },
    async apagarExemplo() {
      const r = await api.apagarExemplo();
      if (r.erro !== undefined) return r.erro;
      mudar({
        status: "Exemplo apagado: " + r.dados.batidas + " batida(s) simulada(s) saíram.",
        resultado: null,
        erro: "",
      });
      void carregar();
      return null;
    },
    async cadastrarRelogio(corpo: RelogioEnvio) {
      const r = await api.cadastrarRelogio(corpo);
      if (r.erro !== undefined) return r.erro;
      mudar({ status: "Relógio cadastrado: " + corpo.nome + ".", relogioId: r.dados.id, erro: "" });
      void carregar();
      return null;
    },
    async desativarRelogio(id: string) {
      const r = await api.desativarRelogio(id);
      if (r.erro !== undefined) return r.erro;
      mudar({ status: "Relógio desativado. As batidas dele continuam gravadas.", erro: "" });
      void carregar();
      return null;
    },
    async ajustar(corpo: Parameters<typeof api.ajustar>[0]) {
      const r = await api.ajustar(corpo);
      if (r.erro !== undefined) return r.erro;
      mudar({ status: "Ajuste registrado. A batida original não muda.", erro: "" });
      void carregar();
      return null;
    },
  };
}
