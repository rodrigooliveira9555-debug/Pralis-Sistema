// O armazém do Patrimônio no aparelho (cicluz-patrimonio-v1, sincronizado): documento versionado, gravação transacional, relê o que outra aba
// gravou. Era a parte ainda usada de dist/producao/dados.js; migração para TypeScript, 23/12/2026. O documento da Produção
// (cicluz-producao-v1) não é mais aberto pelo site: continua guardado e sincronizado como estava, e as telas da Produção usam o servidor.
import type { BensDoServidor, DocumentoDoPatrimonio } from "./bens-servidor.ts";
import { lerGuardado } from "./site.ts";

const CHAVE = "cicluz-patrimonio-v1";
const valido = (d: unknown): d is Record<string, unknown> => Boolean(d) && typeof d === "object" && !Array.isArray(d);
function completar(d: Record<string, unknown>): DocumentoDoPatrimonio {
  for (const c of ["bens", "tipos"]) if (!Array.isArray(d[c])) d[c] = [];
  return d as DocumentoDoPatrimonio;
}

export function criarArmazemDoPatrimonio(servidor: BensDoServidor) {
  let doc = completar({ versao: 1 }); // como está no localStorage
  let dados = doc; // o que as telas veem
  let erroLeitura = false;
  let motivoFalha = "";
  // Com os bens no servidor, as telas veem uma CÓPIA do documento (sem os bens antigos) mais os bens do servidor: assim uma mudança feita na
  // transação não altera o documento por baixo e o erro volta atrás inteiro.
  const montar = () => {
    if (!servidor.ativo(doc)) dados = doc;
    else dados = { ...structuredClone({ ...doc, bens: [] }), bens: servidor.lista() } as DocumentoDoPatrimonio;
  };
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE) || "null");
    if (salvo) {
      if (!valido(salvo)) throw new Error("formato");
      doc = completar(salvo);
    }
  } catch {
    erroLeitura = true;
  }
  montar();

  function transacao(mudanca: (d: DocumentoDoPatrimonio) => unknown): unknown {
    const atual = lerGuardado(CHAVE);
    if (valido(atual)) doc = completar(atual);
    montar();
    motivoFalha = "";
    const noServidor = servidor.ativo(doc);
    if (noServidor && !servidor.podeGravar()) {
      motivoFalha = servidor.motivo();
      return false;
    }
    const antes = structuredClone(dados);
    try {
      if (erroLeitura) throw new Error("leitura");
      const r = mudanca(dados);
      const texto = JSON.stringify(dados);
      if (texto !== JSON.stringify(antes)) {
        if (noServidor) {
          const novoDoc = { ...dados, bens: doc.bens };
          const textoDoc = JSON.stringify(novoDoc);
          if (textoDoc !== JSON.stringify(doc)) localStorage.setItem(CHAVE, textoDoc);
          doc = novoDoc;
          if (JSON.stringify(antes.bens) !== JSON.stringify(dados.bens)) servidor.gravar(antes.bens, dados.bens);
        } else {
          localStorage.setItem(CHAVE, texto);
          doc = dados;
        }
        montar();
      }
      return r === undefined ? true : r;
    } catch (e) {
      dados = antes;
      console.warn(CHAVE + ": alteração não salva", e);
      return false;
    }
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== CHAVE || !e.newValue) return;
    const novo = lerGuardado(CHAVE);
    if (!valido(novo)) return;
    doc = completar(novo);
    montar();
  });
  servidor.ligar({
    aoMudar: montar,
    documento: () => doc,
    marcar: (quando) =>
      void transacao((d) => {
        d[servidor.MARCA] = quando;
      }),
  });
  return {
    get dados() {
      return dados;
    },
    get motivoFalha() {
      return motivoFalha;
    },
    get noServidor() {
      return servidor.ativo(doc);
    },
    transacao,
  };
}
export type ArmazemDoPatrimonio = ReturnType<typeof criarArmazemDoPatrimonio>;
