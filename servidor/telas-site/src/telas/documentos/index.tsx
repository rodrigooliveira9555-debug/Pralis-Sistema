import { useRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja, useLoja, type Loja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { ACEITOS, inspecionar } from "./arquivos.ts";
import { ligarCaptura } from "./captura.ts";
import { ligarCartoes } from "./cartoes.ts";
import { CATEGORIAS, categoriaPorId, COMPROVANTES, PESSOAIS } from "./categorias.ts";
import { Comprovantes, useLancamentos } from "./Comprovantes.tsx";
import { pessoaPorId, pessoas, type Controle, type Estado } from "./controle.ts";
import { ler, useDocumentos, type Destino } from "./dados.ts";
import { conferirAntes, recusar } from "./Janelas.tsx";
import { Pessoais } from "./Pessoais.tsx";
import { criarPonte } from "./ponte.ts";
import { Documento, Lista } from "./Telas.tsx";

// DES - Documentos Colaboradores (23/12/2026, antes dist/documents.js e documents-ext.js): os documentos assinados de cada pessoa, os
// pessoais do Cadastro Completo e os comprovantes de uniforme. Anexar não conclui: só a conferência do DP conclui. Publica
// window.showDocuments e window.CicluzDocuments (ponte.ts).

const TITULO = "DES - Documentos Colaboradores";
const GRUPO = "Pastas Documentos";

export function montarDocumentos() {
  const pecas = pecasDoSite();
  if (!pecas || !site().CicluzPeople) return;
  ler();
  const loja = criarLoja<Estado>({ cat: "", pessoaId: "", aviso: "", vez: 0 });
  const vista = criarVista(pecas, {
    viewId: "documents-view",
    titulo: TITULO,
    tituloCurto: TITULO,
    grupo: GRUPO,
    voltar: () => (loja.ler().cat ? abrir("") : pecas.menuBack(2, GRUPO)()),
  });
  const cabecalho = (cat: string): [titulo: string, caminho: string] => {
    const raiz = "Documentos Colaboradores / ";
    if (cat === PESSOAIS.id) return [PESSOAIS.nome, raiz + "Pessoais (Cadastro Completo)"];
    if (cat === COMPROVANTES.id) return [COMPROVANTES.nome, raiz + "Gerados pela plataforma"];
    const i = CATEGORIAS.findIndex((c) => c.id === cat);
    return i < 0 ? [TITULO, vista.caminho] : [CATEGORIAS[i]!.name, raiz + `${i + 1} de ${CATEGORIAS.length}`];
  };
  const raiz = createRoot(vista.corpo);
  // vez vira a key das listas: a busca da barra de baixo esconde <tr> direto na página, e abrir de novo tem de trazer todas.
  // Só desenha na primeira abertura: a tela lê os uniformes e as peças de Transferências, que carregam depois deste arquivo.
  let montada = false;
  const montar = () => {
    if (montada) return;
    montada = true;
    flushSync(() => raiz.render(<Tela loja={loja} abrir={abrir} />));
  };
  function abrir(cat: string, pessoaId = "") {
    ler();
    pessoas();
    [vista.titulo.textContent, vista.subtitulo.textContent] = cabecalho(cat);
    montar();
    flushSync(() => loja.mudar({ cat, pessoaId, vez: loja.ler().vez + 1 }));
    if (cat) vista.corpo.scrollTo?.({ top: 0 });
  }
  const mostrar = (o: { cat?: string; personId?: string } = {}) => {
    vista.mostrar();
    loja.mudar({ aviso: "" });
    abrir(o.cat ?? "", o.personId);
    pecas.normalizeHeaderActions(vista.view);
  };
  site().showDocuments = mostrar;
  site().CicluzDocuments = criarPonte(mostrar);
  ligarCaptura();
  ligarCartoes(mostrar);
}

function Tela({ loja, abrir }: { loja: Loja<Estado>; abrir: Controle["abrir"] }) {
  const { cat, pessoaId, aviso } = useLoja(loja);
  useDocumentos();
  useLancamentos();
  const arquivo = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const pendente = useRef<Destino | null>(null);
  const avisar = (texto: string) => loja.mudar({ aviso: texto });
  const ctl: Controle = {
    loja,
    abrir,
    escolherArquivo(p, c, r, mode, daCamera) {
      pendente.current = { personId: p.id, cat: c.id, recordId: r?.id ?? null, mode };
      const entrada = (daCamera ? camera : arquivo).current!;
      entrada.value = "";
      entrada.click();
    },
  };
  const escolheu = async (entrada: HTMLInputElement) => {
    const arquivos = [...(entrada.files ?? [])];
    entrada.value = "";
    const onde = pendente.current;
    pendente.current = null;
    const pessoa = onde && pessoaPorId(onde.personId);
    if (!onde || !pessoa || !arquivos.length) return;
    avisar("Verificando arquivo(s)…");
    const problemas = (await Promise.all(arquivos.map(inspecionar))).filter((x) => x !== null);
    avisar("");
    if (problemas.length) recusar(problemas);
    else conferirAntes({ onde, pessoa, arquivos, avisar });
  };
  const categoria = categoriaPorId(cat);
  return (
    <>
      <div className="form-note" hidden={cat === PESSOAIS.id || cat === COMPROVANTES.id}>
        Documentos assinados fisicamente e fotografados ou digitalizados pelo DP. Os anexos ficam somente neste
        navegador (IndexedDB): não vão para servidores nem para outros aparelhos e somem se os dados do navegador forem
        limpos. Um documento só fica Concluído depois de Marcar como Conferido.
      </div>
      <p className="profiles-note" role="status">
        {aviso}
      </p>
      <div className="uniforms-section docs-screen">
        {categoria ? (
          <Documento key={cat} ctl={ctl} cat={categoria} pessoaId={pessoaId} />
        ) : cat === PESSOAIS.id ? (
          <Pessoais ctl={ctl} pessoaId={pessoaId} />
        ) : cat === COMPROVANTES.id ? (
          <Comprovantes ctl={ctl} pessoaId={pessoaId} />
        ) : (
          <Lista ctl={ctl} />
        )}
      </div>
      <input
        ref={arquivo}
        type="file"
        accept={ACEITOS.join(",")}
        multiple
        hidden
        onChange={(e) => void escolheu(e.currentTarget)}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => void escolheu(e.currentTarget)}
      />
    </>
  );
}
