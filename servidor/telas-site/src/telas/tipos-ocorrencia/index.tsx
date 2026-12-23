import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Botao } from "../../componentes/Basicos.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { ParametrosDoDp } from "../../componentes/ParametrosDoDp.tsx";
import { pecasDoSite, site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import * as C from "./catalogo.ts";
import { criarControle, type Controle } from "./controle.ts";
import { PainelDaEscada } from "./Escada.tsx";
import { Formulario } from "./Formulario.tsx";
import { Lista, verCadastro } from "./Lista.tsx";
import * as doDp from "./listaDoDp.ts";
import { PainelTipos } from "./PainelTipos.tsx";
import { carregar, criarCargaInicial } from "./transferencia.ts";

// DES - Tipos de Ocorrência (em React desde 23/12/2026, antes dist/occurrence-catalog.js e occurrence-matrix.js): cada linha liga um tipo a
// um grupo (A–E), uma categoria, uma subcategoria, um nível e um documento, e alimenta o lançamento de DES - Ocorrências. Os tipos
// continuam fixos em ../ocorrencias/regras.ts, porque definem os campos do lançamento; os documentos são os de Documentações. Nada aqui
// aplica penalidade: a escada por reincidência só sugere. Publica window.showOccurrenceCatalog, window.CicluzOccurrenceCatalog (o
// catálogo que a tela de Ocorrências e os painéis leem) e window.CicluzMatrix (os nomes das categorias).

const PARAMETROS = ["aviso", "reincidencia"] as const;

/** window.CicluzOccurrenceCatalog. */
export const PONTE = {
  carregar,
  criarCargaInicial,
  estado: C.estado,
  catsOf: C.doTipo,
  byId: C.porId,
  catText: C.nomeDaLinha,
  docInfo: C.documentoDaLinha,
  grupoText: C.textoDoGrupo,
  nivelText: C.textoDoNivel,
};

export function montarTiposOcorrencia() {
  doDp.ler();
  site().CicluzMatrix = doDp.PONTE;
  site().CicluzOccurrenceCatalog = PONTE;
  const pecas = pecasDoSite();
  const U = site().CicluzUniformUI;
  if (!pecas || !U) return;
  const titulo = "DES - Tipos de Ocorrência";
  const vista = criarVista(pecas, {
    viewId: "occurrence-catalog-view",
    titulo,
    tituloCurto: titulo,
    grupo: "Cadastros Geral Colaboradores",
  });
  // O <form> tem raiz própria: o site o leva para a janela de edição, fora do corpo da tela, e os eventos dele seguem funcionando.
  const form = document.createElement("form");
  form.className = "uniforms-form transferencia-tela transferencia-corpo";
  form.noValidate = true;
  form.hidden = true;
  const ctl = criarControle(U, form, vista.visivel);
  form.onsubmit = (e) => void ctl.salvar(e);
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} form={form} />));
  flushSync(() => createRoot(vista.corpo).render(<Tela ctl={ctl} form={form} />));

  site().showOccurrenceCatalog = () => {
    vista.mostrar();
    ctl.fechar();
    ctl.dizer("");
    void ctl.ler();
    void site().CicluzParametrosDp?.atualizar();
    pecas.normalizeHeaderActions(vista.view);
  };
  // Um parâmetro mudou (aqui ou em outra tela): relê o catálogo, que traz os períodos da escada e os prazos do aviso.
  window.addEventListener("cicluz-parametros-dp", () => {
    if (vista.visivel()) void ctl.ler();
  });
}

function Tela({ ctl, form }: { ctl: Controle; form: HTMLFormElement }) {
  const { aberta, versao, aviso } = useLoja(ctl.loja);
  useNosDoSite(
    () => [form],
    (nos) => ctl.botaoDaEscada.current?.closest(".rules-panel")?.after(...nos),
  );
  return (
    <>
      <p className="profiles-note">
        Cada linha liga um tipo de ocorrência a um grupo, uma categoria, uma subcategoria, um nível e um documento. Nada
        é aplicado automaticamente.
      </p>
      <div className="dp-painel">{aberta ? <PainelTipos abrirEscada={ctl.abrirEscada} /> : null}</div>
      <p className="people-alert" role="alert" hidden={!aviso.erro}>
        {aviso.erro}
      </p>
      <p className="profiles-note" role="status" hidden={!aviso.ok}>
        {aviso.ok}
      </p>
      <Retorno ctl={ctl} />
      <div>{aberta ? <Lista key={versao} ctl={ctl} /> : null}</div>
      <ParametrosDoDp grupos={PARAMETROS} />
      <PainelDaEscada ctl={ctl} />
    </>
  );
}

/** O retorno da última ação, com os atalhos do cadastro gravado. */
function Retorno({ ctl }: { ctl: Controle }) {
  const { retorno } = useLoja(ctl.loja);
  const c = C.porId(retorno.id);
  return (
    <p className="profiles-note" role="status">
      {c ? retorno.texto + " " : retorno.texto}
      {c ? (
        <Botao key={"ver" + retorno.vez} secundario onClick={() => verCadastro(c)}>
          Visualizar
        </Botao>
      ) : null}
      {c ? (
        <Botao key={"editar" + retorno.vez} secundario onClick={() => ctl.editar(C.porId(c.id) ?? c)}>
          Editar
        </Botao>
      ) : null}
    </p>
  );
}
