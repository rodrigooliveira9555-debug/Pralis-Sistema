import {
  calculadoraInicial,
  centavosAVista,
  definirTotal,
  diaNegocio,
  jurosCentavos,
  paraCentavos,
  type LancamentoResposta,
  type PerfilSessao,
} from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Interruptor } from "../../componentes/Campos";
import { Tela } from "../../moldura/Tela";
import { voltaSegura } from "../../navegacao";
import { useSessao } from "../../sessao/sessao";
import { CampoData, CampoLista, CampoTexto } from "../patrimonio/campos";
import { Calculadora } from "./Calculadora";
import { AVISO_ABRIR_PELO_MENU, AVISO_SEM_CONTAS, contasDoLado } from "./contasLiberadas";
import { ItensDaDespesa, ItensDaMercadoria } from "./Itens";
import {
  AVISO_NAO_GRAVA,
  avisoDeCampoDeTela,
  CATEGORIAS,
  CREDORES,
  DIAS,
  divergencia,
  ehCategoria,
  emBlocos,
  FREQUENCIAS,
  itemDeApi,
  jurosDoFormulario,
  montarCorpo,
  novoItem,
  pct,
  previa as calcularPrevia,
  reais,
  texto2,
  TIPOS,
  type Categoria,
  type Contexto,
  type Formulario,
  type TipoCredor,
} from "./modelo";
import { AvisosDoBloco, Barra, Leitura, Quadro, QuadroAnexar } from "./Pecas";
import "../../tema/lancamentos.css";

// Saídas › Lançamentos: DES - Despesas, MER - Mercadorias e RET - Retiradas (/novo/lancamentos?categoria=…), em React desde 22/12/2026
// (antes dist/lancamentos/lancamentos.js). Os dados são os da API do servidor (/api/lancamentos/...), como já eram; a conta de dinheiro é
// a do servidor (@cicluz/shared). Abre pela porta do site (telas-site/src/base/financeiro/porta-lancamentos.ts): os cartões de Lançamentos, os atalhos
// do cabeçalho e a DES - Despesas Colaboradores (com o colaborador pronto, ?credor=colaborador:<id>, ou um lançamento, ?id=<id>).
// CAMPOS SÓ DE TELA (P-47): o credor Fornecedor e o Sócio, as fotos e a leitura por IA. A tela mostra, avisa que não grava e o aviso do
// Salvar repete quando algum deles foi usado. O credor COLABORADOR da Despesa é gravado (0088) por quem tem acesso ao DP.

type Cadastros = {
  grupos: [string, string][];
  contas: string[];
  semDadosDeContas: boolean;
  colaboradores: [string, string][];
  fornecedores: [string, string][];
};
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; c: Cadastros; lanc: LancamentoResposta | null };

const mensagemDe = (e: unknown) => {
  if (e instanceof ErroApi && e.codigo === "VALIDATION_ERROR" && Array.isArray(e.detalhes) && e.detalhes.length)
    return (e.detalhes as { mensagem?: string }[]).map((d) => d.mensagem).join(" · ");
  return e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo.";
};
const pode = (perfil: PerfilSessao, chave: string) => (perfil.permissoes ?? []).includes(chave);
// Só quem tem acesso ao DP liga a despesa a um colaborador e vê de quem ela é (Marco, 15/12/2026; a mesma regra do servidor).
const podeDp = (perfil: PerfilSessao) =>
  perfil.papel === "administrador" || pode(perfil, "pessoas_visualizar") || pode(perfil, "pessoas_editar");
const porNome = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1], "pt-BR");

async function carregar(perfil: PerfilSessao, cat: Categoria, id: string | null): Promise<Carga> {
  const [g, c, lanc] = await Promise.all([
    chamarApi<{ grupos: { itemId: string; paiId: string | null; nome: string; ativo: boolean }[] }>(
      "/financeiro/grupos?colecao=" + cat,
    ),
    chamarApi<{ contas: { nome: string; situacao: string }[] }>("/contas"),
    id ? chamarApi<LancamentoResposta>("/lancamentos/item/" + encodeURIComponent(id)) : Promise.resolve(null),
  ]);
  const pais = new Map(g.grupos.filter((x) => !x.paiId).map((x) => [x.itemId, x.nome]));
  const grupos = g.grupos
    .filter((x) => x.ativo)
    .map((x) => [x.itemId, x.paiId ? (pais.get(x.paiId) || "") + " › " + x.nome : x.nome] as [string, string]);
  // A conta única do lançamento é a de onde o dinheiro sai: só as liberadas como origem (− ou ±) para quem entrou (Rodrigo, 16/12/2026).
  const ativas = c.contas.filter((x) => x.situacao === "ATIVA").map((x) => x.nome);
  const lado = contasDoLado(perfil, ativas, "o");
  // Colaborador: o cadastro do DP no servidor (só para quem tem o DP). Fornecedor: o cadastro de Compras (só tela). Sem acesso, a lista fica vazia.
  const [colaboradores, fornecedores] = await Promise.all([
    cat === "despesas" && podeDp(perfil)
      ? chamarApi<{ colaboradores: { id: string; nome: string; situacao: string }[] }>("/dp/colaboradores")
          .then((r) =>
            r.colaboradores
              .filter((p) => p.situacao !== "desligado")
              .map((p) => [p.id, p.nome] as [string, string])
              .sort(porNome),
          )
          .catch(() => [] as [string, string][])
      : Promise.resolve([] as [string, string][]),
    chamarApi<{ fornecedores: { id: string; nome: string; ativo: boolean }[] }>("/compras/catalogo")
      .then((r) =>
        r.fornecedores
          .filter((x) => x.ativo)
          .map((x) => [x.id, x.nome] as [string, string])
          .sort(porNome),
      )
      .catch(() => [] as [string, string][]),
  ]);
  return {
    situacao: "pronta",
    lanc,
    c: { grupos, contas: lado.contas, semDadosDeContas: lado.semDados, colaboradores, fornecedores },
  };
}

function formularioInicial(
  cat: Categoria,
  lanc: LancamentoResposta | null,
  credor: { tipo: string; id: string } | null,
): Formulario {
  const hoje = diaNegocio(new Date());
  const itens = (lanc?.itens ?? []).map(itemDeApi);
  const credorInicial = lanc?.credorTipo ? { tipo: lanc.credorTipo, id: lanc.credorId ?? "" } : credor;
  const tipo = (
    credorInicial && CREDORES[cat].some(([v]) => v === credorInicial.tipo) ? credorInicial.tipo : CREDORES[cat][0]![0]
  ) as TipoCredor;
  const jurosTipo = lanc?.jurosTipo === "valor" || lanc?.jurosTipo === "percentual" ? lanc.jurosTipo : "";
  // Nos blocos o juros vem do valor total pago: um lançamento com juros mostra o total pago (valor + juros).
  const totalPago =
    emBlocos(cat) && lanc?.jurosTipo
      ? texto2(
          paraCentavos(lanc.valorOriginal) +
            jurosCentavos({
              valorOriginal: lanc.valorOriginal,
              jurosTipo: jurosTipo || null,
              jurosValorInformado: lanc.jurosValorInformado,
            }),
        )
      : "";
  const num = (v: string | null | undefined) => {
    if (!v) return "";
    const n = Number(v);
    return Number.isFinite(n) ? n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : "";
  };
  return {
    valor: calculadoraInicial(lanc ? paraCentavos(lanc.valorOriginal) : 0),
    jurosTipo,
    jurosValor: lanc?.jurosTipo ? num(lanc.jurosValorInformado) : "",
    jurosLigado: Boolean(lanc?.jurosTipo),
    totalPago,
    dataRef: lanc?.dataReferencia ?? hoje,
    docData: lanc?.dataDocumentoFiscal ?? "",
    docNumero: lanc?.numeroDocumentoFiscal ?? "",
    temNumero: Boolean(lanc?.numeroDocumentoFiscal),
    grupoId: lanc?.grupoId ?? "",
    conta: lanc?.contaNome ?? "",
    obs: lanc?.observacao ?? "",
    temObs: Boolean(lanc?.observacao),
    venc: lanc?.dataVencimento ?? hoje,
    realizado: Boolean(lanc?.dataPagamento),
    dataPag: lanc?.dataPagamento ?? "",
    credorTipo: tipo,
    credorId: credorInicial && credorInicial.tipo === tipo ? credorInicial.id : "",
    tipoDoc: "",
    forma: "",
    discriminar: itens.length > 0,
    itens,
    descontoTipo:
      lanc?.descontoGeralTipo === "valor" || lanc?.descontoGeralTipo === "percentual" ? lanc.descontoGeralTipo : "",
    descontoValor: num(lanc?.descontoGeralValor),
    notaAjuste: lanc?.descontoGeralTipo ? "desconto" : "",
    notaValor: "",
    notaTodos: lanc?.descontoGeralTipo ? "todos" : "",
    notaItens: [],
    rec: { ligada: false, frequencia: "mes", repeticoes: "12", dias: [] },
  };
}

export function Lancamentos() {
  const perfil = useSessao();
  const busca = new URLSearchParams(window.location.search);
  const pedida = busca.get("categoria");
  const cat: Categoria = ehCategoria(pedida) ? pedida : "despesas";
  const id = busca.get("id");
  const credorPedido = (() => {
    const [tipo, ...resto] = (busca.get("credor") ?? "").split(":");
    return tipo === "colaborador" && resto.length ? { tipo, id: resto.join(":") } : null;
  })();
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [f, setF] = useState<Formulario | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [linhaComErro, setLinhaComErro] = useState<number | null>(null);
  const [anexos, setAnexos] = useState(0);
  const [confirmarSerie, setConfirmarSerie] = useState(false);
  const [rodada, setRodada] = useState(0);
  const [pedirTeclado, setPedirTeclado] = useState(0);

  useEffect(() => {
    let ativo = true;
    carregar(perfil, cat, id)
      .then((c) => {
        if (!ativo) return;
        setCarga(c);
        if (c.situacao === "pronta") setF(formularioInicial(cat, c.lanc, credorPedido));
      })
      .catch((e: unknown) => ativo && setCarga({ situacao: "erro", mensagem: mensagemDe(e) }));
    return () => {
      ativo = false;
    };
    // A carga é a da abertura da tela (a categoria e o lançamento vêm do endereço).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const C = CATEGORIAS[cat];
  const mudar = useCallback((parte: Partial<Formulario>) => setF((x) => (x ? { ...x, ...parte } : x)), []);
  const voltar = () => window.location.assign(voltaSegura(busca.get("volta")));

  if (carga.situacao !== "pronta" || !f) {
    return (
      <Tela padrao origem={cat} titulo={"Nova " + C.singular} subtitulo={C.caminho}>
        {carga.situacao === "erro" ? (
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
        ) : (
          <p className="texto-suave" role="status">
            Carregando…
          </p>
        )}
      </Tela>
    );
  }
  const { c, lanc } = carga;
  const criando = !lanc;
  const retirada = cat === "retiradas";
  const blocos = emBlocos(cat);
  const somenteLeitura = Boolean(lanc?.dataPagamento) && !pode(perfil, "lancamentos_editar_pago");
  const ctx: Contexto = {
    cat,
    criando,
    lanc,
    podeDp: podeDp(perfil),
    podePagar: pode(perfil, "lancamentos_pagar"),
    revisaoLocal: perfil.usuarioId === "local",
  };
  const valorC = centavosAVista(f.valor);
  const p = calcularPrevia(cat, f, valorC);
  const j = jurosDoFormulario(cat, f, valorC);
  const como = p.desconto
    ? "valor + juros − desconto geral (" + reais(p.desconto) + ")"
    : j.tipo
      ? "valor + juros"
      : "";
  const disc = !retirada && f.discriminar && f.itens.length > 0;
  const avisoSoma =
    disc && p.diferenca !== 0
      ? "A soma dos itens " +
        (p.diferenca > 0 ? "excede" : "não alcança") +
        " o valor em " +
        reais(Math.abs(p.diferenca)) +
        ". Só dá para salvar quando bater."
      : "";
  const faltaAplicar = blocos && disc && p.diferenca !== 0 && p.linhas.length > 0;
  // Registro antigo com conta ou grupo que saiu da lista: continua aparecendo para não perder o vínculo.
  const comAtual = (lista: [string, string][], v: string) =>
    v && !lista.some(([x]) => x === v) ? [...lista, [v, v] as [string, string]] : lista;
  const contas = comAtual(
    c.contas.map((n) => [n, n] as [string, string]),
    lanc?.contaNome ?? "",
  );
  const semPermissaoPagar = !ctx.podePagar && !(blocos && ctx.revisaoLocal);
  const credores =
    f.credorTipo === "colaborador" ? c.colaboradores : f.credorTipo === "fornecedor" ? c.fornecedores : [];
  const credorOculto = Boolean(lanc?.credorTipo && !lanc.credorId);
  // O gravado (ou o que veio pronto da Despesas Colaboradores) aparece mesmo fora da lista (ex.: desligado), para não perder o vínculo.
  const inicial = lanc?.credorTipo
    ? { tipo: lanc.credorTipo as string, id: lanc.credorId ?? "", nome: lanc.credorNome ?? "" }
    : credorPedido
      ? { ...credorPedido, nome: busca.get("credorNome") ?? "" }
      : null;
  const listaCredor: [string, string][] =
    inicial && inicial.id && inicial.tipo === f.credorTipo && !credores.some(([v]) => v === inicial.id)
      ? [...credores, [inicial.id, inicial.nome || inicial.id]]
      : credores;
  const notaCredor =
    credorOculto && f.credorTipo === "colaborador"
      ? "Despesa de um colaborador: só quem tem acesso ao DP vê quem é."
      : listaCredor.length
        ? ""
        : f.credorTipo === "socio"
          ? "O cadastro de Sócios e Gestores ainda não existe."
          : "Nenhum cadastro encontrado.";
  const dis = somenteLeitura;

  async function salvar(criarOutra: boolean) {
    if (!f) return;
    const r = montarCorpo(ctx, f);
    if ("erro" in r) {
      setAviso({ tipo: "erro", texto: r.erro });
      setLinhaComErro(r.linhaComErro ?? null);
      if (r.erro === "Clique em = para fechar o valor.") setPedirTeclado((n) => n + 1);
      return;
    }
    setOcupado(true);
    setAviso(null);
    try {
      let msg = "Lançamento atualizado.";
      if (criando) {
        const res = await chamarApi<{ serie?: number; serieLimitada?: boolean }>("/lancamentos/" + cat, {
          metodo: "POST",
          corpo: r.corpo,
        });
        msg =
          res && res.serie
            ? "Série criada com " + res.serie + " lançamentos" + (res.serieLimitada ? " (limitada a 12 meses)." : ".")
            : "Lançamento salvo.";
      } else await chamarApi("/lancamentos/item/" + encodeURIComponent(lanc!.id), { metodo: "PUT", corpo: r.corpo });
      const texto = msg + avisoDeCampoDeTela(ctx, f, anexos);
      if (criarOutra && criando) {
        // "Salvar e criar": a próxima nasce em branco, com o mesmo credor pronto (Despesas Colaboradores).
        setF(formularioInicial(cat, null, credorPedido));
        setAnexos(0);
        setRodada((n) => n + 1);
        setLinhaComErro(null);
        setAviso({ tipo: "ok", texto });
        window.scrollTo({ top: 0 });
      } else {
        try {
          sessionStorage.setItem("cicluz-aviso-volta", texto);
        } catch {
          /* sem a aba, só volta */
        }
        voltar();
      }
    } catch (e) {
      if (e instanceof ErroApi && e.codigo === "DISCRIMINACAO_DIVERGENTE") {
        const linha = (e.detalhes as { linhaProvavel?: number } | undefined)?.linhaProvavel;
        if (linha) setLinhaComErro(linha);
      }
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
    } finally {
      setOcupado(false);
    }
  }
  async function cancelarSerie() {
    if (!lanc?.recorrenciaId) return;
    setOcupado(true);
    try {
      const r = await chamarApi<{ removidas: number }>(
        "/lancamentos/series/" + encodeURIComponent(lanc.recorrenciaId) + "/cancelar",
        { metodo: "PATCH" },
      );
      try {
        sessionStorage.setItem("cicluz-aviso-volta", r.removidas + " lançamento(s) futuro(s) da série removido(s).");
      } catch {
        /* só volta */
      }
      voltar();
    } catch (e) {
      setAviso({ tipo: "erro", texto: mensagemDe(e) });
      setOcupado(false);
    }
  }

  const realizar = (sim: boolean) => mudar({ realizado: sim, dataPag: sim ? f.dataPag || diaNegocio(new Date()) : "" });
  const anexar = retirada ? null : (
    <QuadroAnexar
      key={"anexar-" + rodada}
      desabilitado={dis}
      aoMudar={setAnexos}
      linhas={
        blocos
          ? [
              {
                rotulo: "Anexar doc conferência",
                naLinha: (
                  <Barra
                    semRotulo
                    rotulo="Tipo do documento"
                    opcoes={[
                      ["produto", "Produto"],
                      ["ambos", "Prod. + Serviço"],
                    ]}
                    valor={f.tipoDoc}
                    aoMudar={(v) => mudar({ tipoDoc: v })}
                  />
                ),
              },
              {
                rotulo: "Anexar doc pagamento",
                naLinha: (
                  <Barra
                    semRotulo
                    rotulo="Forma de pagamento"
                    opcoes={[
                      ["avista", "À vista"],
                      ["prazo", "A prazo"],
                    ]}
                    valor={f.forma}
                    aoMudar={(v) => mudar({ forma: v })}
                  />
                ),
              },
            ]
          : [{ rotulo: "Anexar foto" }]
      }
      {...(blocos ? {} : { arquivos: ["Recibo / Boleto / Nota", "Nota / interno"] })}
    />
  );
  const campoConta = (
    <CampoLista
      rotulo="Conta"
      valor={f.conta}
      opcoes={contas}
      vazio="Sem conta"
      desabilitado={dis}
      aoMudar={(v) => mudar({ conta: v })}
    />
  );
  const avisoContas = c.semDadosDeContas ? (
    <p className="texto-suave">{AVISO_ABRIR_PELO_MENU}</p>
  ) : !c.contas.length ? (
    <p className="texto-suave">{AVISO_SEM_CONTAS}</p>
  ) : null;
  const quadroCredor = (
    <Quadro titulo={blocos ? "Fornecedor" : "Credor"}>
      {blocos ? (
        <Barra
          rotulo="Tipo"
          opcoes={[
            ["produto", "Produto"],
            ["ambos", "Prod. + Serviço"],
          ]}
          valor={f.tipoDoc}
          desabilitada={dis}
          aoMudar={(v) => mudar({ tipoDoc: v })}
        />
      ) : (
        <Barra
          rotulo="Tipo"
          opcoes={CREDORES[cat]}
          valor={f.credorTipo}
          desabilitada={dis}
          aoMudar={(v) => mudar({ credorTipo: (v || CREDORES[cat][0]![0]) as TipoCredor, credorId: "" })}
        />
      )}
      <CampoLista
        rotulo="Nome"
        valor={f.credorId}
        opcoes={listaCredor}
        vazio="—"
        desabilitado={dis}
        aoMudar={(v) => mudar({ credorId: v })}
      />
      {notaCredor ? <p className="texto-suave">{notaCredor}</p> : null}
    </Quadro>
  );
  const quadroPagamento = retirada ? null : blocos ? (
    <Quadro titulo="Pagamento">
      <Interruptor rotulo="Realizado" ligado={f.realizado} desabilitado={dis || semPermissaoPagar} aoMudar={realizar} />
      {f.realizado ? (
        <CampoData
          rotulo="Data do pagamento"
          valor={f.dataPag}
          somenteLer={dis}
          aoMudar={(v) => mudar({ dataPag: v })}
        />
      ) : (
        <CampoData rotulo="Vencimento *" valor={f.venc} somenteLer={dis} aoMudar={(v) => mudar({ venc: v })} />
      )}
      {campoConta}
      {avisoContas}
      <Interruptor
        rotulo="Juros / Encargos"
        ligado={f.jurosLigado}
        desabilitado={dis}
        aoMudar={(v) => mudar({ jurosLigado: v })}
      />
      {f.jurosLigado ? (
        <>
          <CampoTexto
            rotulo="Valor total pago (R$)"
            valor={f.totalPago}
            placeholder="0,00"
            somenteLer={dis}
            aoMudar={(v) => mudar({ totalPago: v })}
          />
          <Leitura rotulo="Juros / encargos">
            {j.erro || (j.calculado > 0 ? reais(j.calculado) + " · " + pct(j.calculado, valorC) : "—")}
          </Leitura>
        </>
      ) : null}
      <AvisosDoBloco
        grave={f.forma === "avista" && !f.realizado}
        textos={[
          ...(f.forma === "avista" && !f.realizado
            ? ["O documento está À vista, mas o pagamento não está como Realizado."]
            : []),
          ...(semPermissaoPagar ? ["Você não tem permissão para registrar pagamento."] : []),
        ]}
      />
    </Quadro>
  ) : (
    <Quadro titulo="Pagamento">
      <Interruptor rotulo="Realizado" ligado={f.realizado} desabilitado={dis || semPermissaoPagar} aoMudar={realizar} />
      {f.realizado ? (
        <CampoData rotulo="Data" valor={f.dataPag} somenteLer={dis} aoMudar={(v) => mudar({ dataPag: v })} />
      ) : null}
      <CampoData rotulo="Vencimento *" valor={f.venc} somenteLer={dis} aoMudar={(v) => mudar({ venc: v })} />
      {semPermissaoPagar ? <p className="texto-suave">Você não tem permissão para registrar pagamento.</p> : null}
    </Quadro>
  );
  const discriminacao = retirada ? null : (
    <>
      <Quadro titulo={blocos ? "Produtos" : "Discriminação"}>
        {blocos ? null : <Leitura rotulo="Discriminar com a Octad Lumi (IA)">Em construção</Leitura>}
        <Interruptor
          rotulo={blocos ? "Discriminar nota" : "Discriminar itens"}
          ligado={f.discriminar}
          desabilitado={dis}
          aoMudar={(sim) =>
            mudar({ discriminar: sim, ...(sim && !f.itens.length && !blocos ? { itens: [novoItem()] } : {}) })
          }
        />
        {blocos ? null : (
          <p className="texto-suave">A IA sugere os itens a partir da foto da nota. Leitura por IA: em construção.</p>
        )}
      </Quadro>
      {f.discriminar ? (
        blocos ? (
          <ItensDaMercadoria
            cat={cat}
            f={f}
            mudar={mudar}
            previa={p}
            valorCentavos={valorC}
            grupos={c.grupos}
            linhaComErro={linhaComErro}
            desabilitado={dis}
          />
        ) : (
          <ItensDaDespesa
            cat={cat}
            f={f}
            mudar={mudar}
            previa={p}
            valorCentavos={valorC}
            grupos={c.grupos}
            linhaComErro={linhaComErro}
            desabilitado={dis}
          />
        )
      ) : null}
      {avisoSoma ? (
        <p className="aviso aviso-erro" role="status">
          {avisoSoma}
        </p>
      ) : null}
    </>
  );
  const recorrencia =
    criando && pode(perfil, "lancamentos_recorrencia") ? (
      <Quadro titulo="Recorrência">
        <Interruptor
          rotulo="Repetir este lançamento"
          ligado={f.rec.ligada}
          aoMudar={(v) => mudar({ rec: { ...f.rec, ligada: v } })}
        />
        {f.rec.ligada ? (
          <>
            <CampoLista
              rotulo="Repetir"
              valor={f.rec.frequencia}
              opcoes={FREQUENCIAS}
              aoMudar={(v) => mudar({ rec: { ...f.rec, frequencia: v } })}
            />
            <CampoTexto
              rotulo="Quantas vezes (com esta)"
              valor={f.rec.repeticoes}
              aoMudar={(v) => mudar({ rec: { ...f.rec, repeticoes: v.replace(/\D/g, "").slice(0, 3) } })}
            />
            {f.rec.frequencia === "semana" ? (
              <div className="lancamento-dias" role="group" aria-label="Dias da semana">
                <span className="rotulo">Dias da semana</span>
                <div className="lancamento-barra">
                  {DIAS.map(([v, rotulo, nome]) => (
                    <button
                      key={v}
                      type="button"
                      className="lancamento-barra-opcao"
                      aria-pressed={f.rec.dias.includes(v)}
                      aria-label={nome}
                      title={nome}
                      onClick={() =>
                        mudar({
                          rec: {
                            ...f.rec,
                            dias: f.rec.dias.includes(v) ? f.rec.dias.filter((d) => d !== v) : [...f.rec.dias, v],
                          },
                        })
                      }
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <p className="texto-suave">
              Dia, semana, quinzena e mês param em 12 meses. Em Toda semana, sem dias marcados vale o mesmo dia do
              vencimento.
            </p>
          </>
        ) : null}
      </Quadro>
    ) : lanc?.recorrenciaId ? (
      <Quadro titulo="Recorrência">
        <Leitura rotulo="Ocorrência">{lanc.recorrenciaOrdem + " da série"}</Leitura>
        {pode(perfil, "lancamentos_cancelar_serie") && !lanc.dataPagamento ? (
          confirmarSerie ? (
            <div className="lancamento-lista-acoes">
              <p className="texto-suave">Apaga as ocorrências futuras ainda não pagas. Continuar?</p>
              <button type="button" className="botao" onClick={() => setConfirmarSerie(false)}>
                Não
              </button>
              <button
                type="button"
                className="botao botao-perigo"
                disabled={ocupado}
                onClick={() => void cancelarSerie()}
              >
                Cancelar a série
              </button>
            </div>
          ) : (
            <div className="lancamento-lista-acoes">
              <button type="button" className="botao botao-perigo" onClick={() => setConfirmarSerie(true)}>
                Cancelar a série
              </button>
            </div>
          )
        ) : null}
      </Quadro>
    ) : null;

  const div = divergencia(ctx, f, valorC);
  return (
    <Tela
      padrao
      origem={cat}
      titulo={(criando ? "Nova " : "Editar ") + C.singular}
      subtitulo={C.caminho + (lanc?.recorrenciaOrdem ? " · ocorrência " + lanc.recorrenciaOrdem + " da série" : "")}
      acoes={
        <>
          <button type="button" className="botao" onClick={voltar}>
            Cancelar
          </button>
          {criando && !somenteLeitura ? (
            <button type="button" className="botao" disabled={ocupado} onClick={() => void salvar(true)}>
              Salvar e criar
            </button>
          ) : null}
          {somenteLeitura ? null : (
            <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void salvar(false)}>
              {ocupado ? "Salvando…" : "Salvar"}
            </button>
          )}
        </>
      }
    >
      {aviso ? (
        <p
          className={aviso.tipo === "erro" ? "aviso aviso-erro" : "aviso aviso-ok"}
          role={aviso.tipo === "erro" ? "alert" : "status"}
        >
          {aviso.texto}
        </p>
      ) : null}
      <Calculadora
        key={"valor-" + rodada}
        pedirTeclado={pedirTeclado}
        rotulo={"Valor da " + C.singular.toLowerCase() + " *"}
        estado={f.valor}
        travado={dis}
        aoMudar={(valor) => mudar({ valor })}
        extra={
          <p className="lancamento-valor-resumo" role="status">
            {p.total ? "Total " + reais(p.total) + (como ? " · " + como : "") : ""}
          </p>
        }
        depois={
          faltaAplicar ? (
            <div className="lancamento-aplicar" role="status">
              <span>
                {"Itens somam " + reais(valorC + p.diferenca) + " · diferença de " + reais(Math.abs(p.diferenca))}
              </span>
              <button
                type="button"
                className="botao"
                onClick={() => mudar({ valor: definirTotal(f.valor, valorC + p.diferenca) })}
              >
                Aplicar o valor dos itens
              </button>
            </div>
          ) : null
        }
      />
      {somenteLeitura ? <p className="aviso">Lançamento pago: você não tem permissão para alterar.</p> : null}
      {anexar}
      {blocos ? (
        <>
          <Quadro titulo="Datas">
            <CampoData
              rotulo="Data Lançamento *"
              valor={f.dataRef}
              somenteLer={dis}
              aoMudar={(v) => mudar({ dataRef: v })}
            />
            <CampoData
              rotulo="Data do documento fiscal"
              valor={f.docData}
              somenteLer={dis}
              aoMudar={(v) => mudar({ docData: v })}
            />
            <Interruptor
              rotulo="Tem número fiscal"
              ligado={f.temNumero}
              desabilitado={dis}
              aoMudar={(v) => mudar({ temNumero: v, ...(v ? {} : { docNumero: "" }) })}
            />
            {f.temNumero ? (
              <CampoTexto
                rotulo="Nº do documento fiscal"
                valor={f.docNumero}
                max={60}
                somenteLer={dis}
                aoMudar={(v) => mudar({ docNumero: v })}
              />
            ) : null}
          </Quadro>
          {quadroPagamento}
          {quadroCredor}
          <Quadro titulo="Observação">
            <Interruptor
              rotulo="Tem observação"
              ligado={f.temObs}
              desabilitado={dis}
              aoMudar={(v) => mudar({ temObs: v })}
            />
            {f.temObs ? (
              <CampoTexto
                rotulo="Observação"
                valor={f.obs}
                max={500}
                placeholder="Ex.: conta de luz de novembro"
                somenteLer={dis}
                aoMudar={(v) => mudar({ obs: v })}
              />
            ) : null}
          </Quadro>
          {discriminacao}
        </>
      ) : (
        <>
          <Quadro titulo="Juros">
            <Barra
              rotulo="Tipo do juros"
              opcoes={TIPOS}
              valor={f.jurosTipo}
              desabilitada={dis}
              aoMudar={(v) => mudar({ jurosTipo: v })}
            />
            <CampoTexto
              rotulo={f.jurosTipo === "percentual" ? "Juros (%)" : "Juros (R$)"}
              valor={f.jurosValor}
              placeholder="0,00"
              somenteLer={dis || !f.jurosTipo}
              aoMudar={(v) => mudar({ jurosValor: v })}
            />
          </Quadro>
          <Quadro titulo="Datas">
            <CampoData
              rotulo="Data Lançamento *"
              valor={f.dataRef}
              somenteLer={dis}
              aoMudar={(v) => mudar({ dataRef: v })}
            />
            {retirada ? null : (
              <>
                <CampoData
                  rotulo="Data do documento fiscal"
                  valor={f.docData}
                  somenteLer={dis}
                  aoMudar={(v) => mudar({ docData: v })}
                />
                <CampoTexto
                  rotulo="Nº do documento fiscal"
                  valor={f.docNumero}
                  max={60}
                  somenteLer={dis}
                  aoMudar={(v) => mudar({ docNumero: v })}
                />
              </>
            )}
          </Quadro>
          {quadroCredor}
          <Quadro titulo="Classificação">
            {retirada ? (
              <CampoLista
                rotulo="Grupo"
                valor={f.grupoId}
                opcoes={comAtual(c.grupos, lanc?.grupoId ?? "")}
                vazio="Sem grupo"
                desabilitado={dis}
                aoMudar={(v) => mudar({ grupoId: v })}
              />
            ) : null}
            {campoConta}
            {avisoContas}
            <CampoTexto
              rotulo="Observação *"
              valor={f.obs}
              max={500}
              placeholder="Ex.: conta de luz de novembro"
              somenteLer={dis}
              aoMudar={(v) => mudar({ obs: v })}
            />
          </Quadro>
          {quadroPagamento}
          {discriminacao}
        </>
      )}
      {recorrencia}
      {div ? (
        <p className="aviso aviso-erro" role="status">
          {div}
        </p>
      ) : null}
      <p className="texto-suave">
        {cat === "despesas" && !ctx.podeDp
          ? "Credor, fotos e leitura por IA não são gravados por aqui: o credor Colaborador é ligado por quem tem acesso ao DP. O resto do lançamento é salvo normalmente."
          : AVISO_NAO_GRAVA[cat]}
      </p>
    </Tela>
  );
}
