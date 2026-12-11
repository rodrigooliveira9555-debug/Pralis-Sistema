import {
  acoesDaCascata,
  saldosDosNiveis,
  type CascataDoProduto,
  type EstoqueCascataResposta,
  type SaldoNivel,
  type TransferenciaSugerida,
} from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Campo, escreverNumero, lerNumero } from "../componentes/Campos";
import { Tela } from "../moldura/Tela";

// MER - Estoque em Cascata (Bloco D da Ficha do Produto, 0073; PDF de 09/12/2026, seção 6.2). Para quem cuida do estoque da base:
// - o saldo de cada nível (ex.: congelado → resfriado), o que está chegando (no tempo de alimentação) e o mínimo e o máximo;
// - o que a cascata pede agora: transferir do nível anterior (abaixo do mínimo) e, no primeiro nível, a ordem de produção (pedida em
//   MER - Pedidos de Produção, reposição);
// - registrar a transferência feita e a contagem de um nível de cima. O último nível é o estoque do produto (o saldo do Compras).

type Dados = { resposta: EstoqueCascataResposta; saldoTotal: Map<string, number> };
type Estado =
  { situacao: "carregando" } | { situacao: "pronta"; dados: Dados } | { situacao: "erro"; mensagem: string };
type Documento = { chave: string; valor: string };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";
const doisDigitos = (n: number) => String(n).padStart(2, "0");
const quando = (iso: string) => {
  const d = new Date(iso);
  return `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)} às ${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
};
const novoId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? "tr-" + crypto.randomUUID()
    : "tr-" + Date.now().toString(36) + Math.random().toString(36).slice(2);

/** O saldo do Compras de cada produto (o total; o último nível é ele menos os de cima). */
async function saldosDoCompras(): Promise<Map<string, number>> {
  const { documentos } = await chamarApi<{ documentos: Documento[] }>("/documentos?chaves=cicluz-compras-v1");
  const doc = documentos.find((d) => d.chave === "cicluz-compras-v1");
  let produtos: { id?: unknown; saldo?: unknown }[] = [];
  try {
    const v = doc ? (JSON.parse(doc.valor) as { produtos?: unknown }) : null;
    produtos = Array.isArray(v?.produtos) ? (v.produtos as { id?: unknown; saldo?: unknown }[]) : [];
  } catch {
    produtos = [];
  }
  return new Map(produtos.map((p) => [String(p.id), Number(p.saldo) || 0]));
}

export function EstoqueEmCascata() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);

  const carregar = useCallback(async () => {
    try {
      const [resposta, saldoTotal] = await Promise.all([
        chamarApi<EstoqueCascataResposta>("/estoque-cascata"),
        saldosDoCompras(),
      ]);
      setEstado({ situacao: "pronta", dados: { resposta, saldoTotal } });
    } catch (erro) {
      setEstado({ situacao: "erro", mensagem: mensagemDe(erro) });
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const aoGravar = (texto: string) => {
    setAviso({ tipo: "ok", texto });
    void carregar();
  };
  const aoErrar = (erro: unknown) => setAviso({ tipo: "erro", texto: mensagemDe(erro) });

  return (
    <Tela origem="mercadorias" titulo="MER - Estoque em Cascata" subtitulo="Saldo por nível, transferências e contagem">
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <p className="aviso aviso-erro" role="alert">
          {estado.mensagem}
        </p>
      ) : estado.dados.resposta.produtos.length === 0 ? (
        <p className="texto-suave">
          Nenhum produto base com estoque em cascata. Os níveis (ex.: congelado → resfriado) são cadastrados em MER -
          Produtos, no Como se pede do produto base.
        </p>
      ) : (
        estado.dados.resposta.produtos.map((c) => (
          <Produto
            key={c.produtoId}
            cascata={c}
            saldoTotal={estado.dados.saldoTotal.get(c.produtoId) ?? 0}
            aoGravar={aoGravar}
            aoErrar={aoErrar}
          />
        ))
      )}
    </Tela>
  );
}

type ProdutoProps = {
  cascata: CascataDoProduto;
  saldoTotal: number;
  aoGravar: (texto: string) => void;
  aoErrar: (erro: unknown) => void;
};

function Produto({ cascata: c, saldoTotal, aoGravar, aoErrar }: ProdutoProps) {
  const saldos = saldosDosNiveis(c.niveis, c.brutos, saldoTotal, new Date());
  const acoes = acoesDaCascata(c.niveis, saldos);
  const saldoDe = (id: string): SaldoNivel | undefined => saldos.find((s) => s.nivelId === id);
  const nomeDe = (id: string) => c.niveis.find((n) => n.id === id)?.nome ?? "nível";
  const q = (n: number) => `${escreverNumero(n)} ${c.unidade}`;
  return (
    <section className="bloco" aria-label={c.nome}>
      <h2 className="secao-titulo">{c.nome}</h2>
      <ul className="lista" aria-label={`Níveis de ${c.nome}`}>
        {c.niveis.map((n, i) => {
          const s = saldoDe(n.id);
          const abaixo = n.minimo != null && (s?.saldo ?? 0) < n.minimo;
          return (
            <li key={n.id} className="item">
              <div className="item-principal">
                <strong>
                  {i + 1}. {n.nome}
                  {i === c.niveis.length - 1 ? " (estoque do produto)" : ""}
                </strong>
                <small>
                  Saldo {q(s?.saldo ?? 0)}
                  {s && s.chegando > 0
                    ? ` · chegando ${q(s.chegando)}${s.prontoEm ? ", pronto em " + quando(s.prontoEm) : ""}`
                    : ""}
                  {" · mínimo "}
                  {n.minimo != null ? escreverNumero(n.minimo) : "—"}
                  {" · máximo "}
                  {n.maximo != null ? escreverNumero(n.maximo) : "—"}
                  {abaixo ? " · abaixo do mínimo" : ""}
                </small>
              </div>
              {i < c.niveis.length - 1 ? (
                <div className="item-acoes">
                  <Contar
                    cascata={c}
                    nivelId={n.id}
                    nome={n.nome}
                    saldo={s?.saldo ?? 0}
                    aoGravar={aoGravar}
                    aoErrar={aoErrar}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {acoes.transferencias.map((t) => (
        <Transferir
          key={t.deNivelId + t.paraNivelId}
          cascata={c}
          t={t}
          de={nomeDe(t.deNivelId)}
          para={nomeDe(t.paraNivelId)}
          aoGravar={aoGravar}
          aoErrar={aoErrar}
        />
      ))}
      {acoes.producao ? (
        <p className="aviso aviso-alerta" role="status">
          {nomeDe(acoes.producao.nivelId)} abaixo do mínimo: pede a ordem de produção de {q(acoes.producao.quantidade)}{" "}
          (em MER - Pedidos de Produção, Repor estoque).
        </p>
      ) : null}
      {!acoes.transferencias.length && !acoes.producao ? <p className="texto-suave">Nada a fazer agora.</p> : null}
    </section>
  );
}

function Transferir(props: {
  cascata: CascataDoProduto;
  t: TransferenciaSugerida;
  de: string;
  para: string;
  aoGravar: (texto: string) => void;
  aoErrar: (erro: unknown) => void;
}) {
  const { cascata: c, t } = props;
  const [quanto, setQuanto] = useState(() => escreverNumero(t.quantidade));
  const [gravando, setGravando] = useState(false);
  // Um id por transferência, o mesmo em cada nova tentativa (resposta perdida na rede não grava duas vezes); troca só depois de gravar.
  const [id, setId] = useState(novoId);
  const quantidade = lerNumero(quanto) ?? 0;
  async function transferir() {
    setGravando(true);
    try {
      const r = await chamarApi<{ feita: boolean }>("/estoque-cascata/transferencias", {
        metodo: "POST",
        corpo: { id, produtoId: c.produtoId, deNivelId: t.deNivelId, paraNivelId: t.paraNivelId, quantidade },
      });
      setId(novoId());
      props.aoGravar(
        r.feita
          ? `Transferido: ${escreverNumero(quantidade)} ${c.unidade} de ${c.nome}, do ${props.de} para o ${props.para}.`
          : `Esta transferência de ${c.nome} já estava gravada.`,
      );
    } catch (erro) {
      props.aoErrar(erro);
    } finally {
      setGravando(false);
    }
  }
  return (
    <div
      className="bloco-bem-item"
      role="group"
      aria-label={`Transferir ${c.nome} do ${props.de} para o ${props.para}`}
    >
      <strong>
        {props.para} abaixo do mínimo: transferir do {props.de}
      </strong>
      <small className="campo-dica">
        {t.quantidade > 0
          ? `Pede ${escreverNumero(t.quantidade)} ${c.unidade}${t.horas ? `; fica pronto em ${escreverNumero(t.horas)} h` : ""}.`
          : `O ${props.de} não tem saldo para transferir.`}
        {t.falta > 0 ? ` Faltam ${escreverNumero(t.falta)} ${c.unidade} no ${props.de}.` : ""}
      </small>
      {t.quantidade > 0 ? (
        <div className="item-acoes">
          <Campo rotulo={`Quanto passou para o ${props.para}? (${c.unidade})`}>
            {(p) => <input {...p} inputMode="decimal" value={quanto} onChange={(e) => setQuanto(e.target.value)} />}
          </Campo>
          <button
            type="button"
            className="botao botao-cheio"
            disabled={gravando || !(quantidade > 0)}
            onClick={() => void transferir()}
          >
            {gravando ? "Gravando…" : "Transferi"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Contar(props: {
  cascata: CascataDoProduto;
  nivelId: string;
  nome: string;
  saldo: number;
  aoGravar: (texto: string) => void;
  aoErrar: (erro: unknown) => void;
}) {
  const { cascata: c } = props;
  const [contado, setContado] = useState("");
  const [gravando, setGravando] = useState(false);
  const n = lerNumero(contado);
  async function contar() {
    if (n == null) return;
    setGravando(true);
    try {
      const r = await chamarApi<{ ajuste: number }>("/estoque-cascata/contagens", {
        metodo: "POST",
        corpo: { produtoId: c.produtoId, nivelId: props.nivelId, contado: n },
      });
      props.aoGravar(
        r.ajuste === 0
          ? `Contagem do ${props.nome} de ${c.nome} confere com o sistema.`
          : `Contagem do ${props.nome} de ${c.nome} gravada (diferença de ${escreverNumero(r.ajuste)} ${c.unidade}).`,
      );
      setContado("");
    } catch (erro) {
      props.aoErrar(erro);
    } finally {
      setGravando(false);
    }
  }
  return (
    <>
      <Campo
        rotulo={`Contagem do ${props.nome} (${c.unidade})`}
        dica="Quanto do estoque está neste nível. O total continua o do Compras: perda se lança lá."
      >
        {(p) => (
          <input
            {...p}
            inputMode="decimal"
            placeholder={escreverNumero(props.saldo)}
            value={contado}
            onChange={(e) => setContado(e.target.value)}
          />
        )}
      </Campo>
      <button type="button" className="botao" disabled={gravando || n == null || n < 0} onClick={() => void contar()}>
        {gravando ? "Gravando…" : "Gravar a contagem"}
      </button>
    </>
  );
}
