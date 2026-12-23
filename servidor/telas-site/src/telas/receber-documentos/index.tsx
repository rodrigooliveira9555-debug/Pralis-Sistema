import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { CampoData, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { dataBR, hoje } from "../../site/formato.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja, useLoja, type Loja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { ACEITOS, receberArquivo } from "../documentos/arquivos.ts";
import { CATEGORIAS, categoriaPorId, ORIGENS } from "../documentos/categorias.ts";
import { pessoaPorId, pessoas } from "../documentos/controle.ts";
import { anexar, conferir, estadoDe, ler, registrosDe, useDocumentos } from "../documentos/dados.ts";
import { temArquivo } from "../documentos/regras.ts";

// DES - Receber Documentos (23/12/2026, antes dist/documents-ext.js): o que chegou em papel, WhatsApp ou e-mail entra no mesmo registro de
// Documentos Colaboradores. Não há recebimento automático: o DP anexa e confere. Publica window.showDocReceive.

const TITULO = "DES - Receber Documentos";
const PENDENCIA: Record<string, string> = {
  pending: "pendente",
  review: "aguardando conferência",
  done: "concluído (novo registro)",
};

export function montarReceberDocumentos() {
  const pecas = pecasDoSite();
  if (!pecas || !site().CicluzPeople) return;
  const vista = criarVista(pecas, {
    viewId: "doc-receive-view",
    titulo: TITULO,
    tituloCurto: TITULO,
    grupo: "Lançamentos Colaboradores",
  });
  const loja = criarLoja({ vez: 0 });
  const raiz = createRoot(vista.corpo);
  let montada = false;
  site().showDocReceive = () => {
    vista.mostrar();
    ler();
    if (!montada) {
      montada = true;
      flushSync(() => raiz.render(<Tela loja={loja} />));
    }
    flushSync(() => loja.mudar({ vez: loja.ler().vez + 1 }));
    pecas.normalizeHeaderActions(vista.view);
  };
}

function Tela({ loja }: { loja: Loja<{ vez: number }> }) {
  const { vez } = useLoja(loja);
  useDocumentos();
  const [escolhido, setEscolhido] = useState("");
  const [qual, setQual] = useState("");
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");
  const origem = useRef<HTMLSelectElement>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const obs = useRef<HTMLInputElement>(null);
  const conferido = useRef<HTMLInputElement>(null);
  const [aoMontar] = useState(hoje);
  const quando = useCampoData(aoMontar);
  // A cada abertura: escolher de novo o documento e, se a data ficou vazia, hoje.
  useLayoutEffect(() => {
    setQual("");
    if (!quando.iso() && quando.ref.current) quando.ref.current.value = dataBR(hoje());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a tela
  }, [vez]);

  pessoas();
  const equipe = site()
    .CicluzPeople!.selectable()
    .filter((p) => p.active)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  // Quem saiu dos ativos depois de escolhido deixa de valer: o campo volta vazio e nada é anexado para essa pessoa.
  const quem = equipe.some((p) => p.id === escolhido) ? escolhido : "";
  const pendentes = quem
    ? CATEGORIAS.flatMap((c) => {
        const estado = estadoDe(quem, c.id);
        return estado === "na" || (estado === "done" && !c.multi) ? [] : [{ c, estado }];
      })
    : [];

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setErro("");
    setFeito("");
    const dia = quando.iso();
    const f = arquivo.current!.files?.[0];
    const erros = [
      !quem && "Selecione o colaborador.",
      !qual && "Selecione o documento pendente.",
      !dia ? "Informe a data do recebimento." : dia > hoje() && "A data não pode ser futura.",
      !f && "Anexe o arquivo recebido.",
    ].filter(Boolean);
    if (erros.length || !f) return setErro(erros.join(" "));
    // O que foi preenchido, antes de esperar o arquivo: a tela pode mudar enquanto ele é guardado.
    const onde = { quem, qual, origem: origem.current!.value, notas: obs.current!.value.trim() };
    const jaConferi = conferido.current!.checked;
    const r = await receberArquivo(f);
    if ("erro" in r) return setErro(r.erro);
    ler();
    const doDocumento = () => registrosDe(onde.quem, onde.qual);
    const antes = new Set(doDocumento().map((x) => x.id));
    const aberto = doDocumento().find((x) => x.state !== "done")?.id ?? null;
    const anexou = anexar({ personId: onde.quem, cat: onde.qual, recordId: aberto, mode: "new" }, [r.ficha], {
      receivedAt: dia,
      notes: onde.notas,
      origin: onde.origem,
    });
    if (!anexou) return setErro("Não foi possível guardar o arquivo neste navegador.");
    const id = aberto ?? doDocumento().find((x) => !antes.has(x.id))?.id;
    const conferiu = jaConferi && !!id && conferir(onde.quem, categoriaPorId(onde.qual)!, id);
    arquivo.current!.value = "";
    obs.current!.value = "";
    // A caixa vira a chave Sim/Não do site, que só acompanha pelo evento.
    if (conferido.current!.checked) conferido.current!.click();
    setQual("");
    const nome = pessoaPorId(onde.quem)?.name;
    setFeito(
      conferiu
        ? `Documento recebido (${onde.origem}), conferido e vinculado ao histórico de ${nome}.`
        : `Documento recebido (${onde.origem}) e vinculado ao histórico de ${nome}. Aguardando conferência.`,
    );
  };

  const numero = site().CicluzGP?.officialWhatsapp?.();
  return (
    <>
      <div className="form-note">
        Registro manual de documentos recebidos por entrega física, WhatsApp, e-mail ou outro meio. O arquivo vai para o
        mesmo registro de Documentos Colaboradores. Não há recebimento automático: o DP anexa e confere.
      </div>
      <p className="profiles-note">
        {numero
          ? "WhatsApp oficial da Gestão de Pessoas para receber documentos: " + numero + "."
          : "WhatsApp oficial da Gestão de Pessoas não configurado (a tela de Comunicação da Gestão de Pessoas saiu do menu em 18/11/2026)."}
      </p>
      <form className="form-fields uniforms-form" noValidate onSubmit={(e) => void enviar(e)}>
        <h3 className="uniforms-wide uniforms-heading">Novo recebimento</h3>
        <label className="uniforms-wide">
          Colaborador *
          <select
            aria-label="Colaborador"
            value={quem}
            onChange={(e) => {
              setEscolhido(e.currentTarget.value);
              setQual("");
            }}
          >
            <option value="">Selecione o colaborador</option>
            {equipe.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name + (p.jobName ? " · " + p.jobName : "")}
              </option>
            ))}
          </select>
        </label>
        <label className="uniforms-wide">
          Documento pendente *
          <select aria-label="Documento pendente" value={qual} onChange={(e) => setQual(e.currentTarget.value)}>
            <option value="">
              {!quem
                ? "Escolha o colaborador primeiro"
                : pendentes.length
                  ? "Selecione o documento"
                  : "Nenhum documento pendente para este colaborador."}
            </option>
            {pendentes.map(({ c, estado }) => (
              <option key={c.id} value={c.id}>
                {c.name + " — " + PENDENCIA[estado]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Origem do recebimento *
          <select ref={origem} aria-label="Origem do recebimento">
            {ORIGENS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
        <CampoData nome="Data do recebimento *" campo={quando} />
        <label>
          Arquivo recebido *
          <input ref={arquivo} type="file" accept={ACEITOS.join(",")} aria-label="Arquivo recebido *" />
        </label>
        <label className="uniforms-wide">
          Observações
          <input ref={obs} maxLength={200} aria-label="Observações" />
        </label>
        <label className="uniforms-wide jornada-check">
          <input ref={conferido} type="checkbox" />
          <span>
            Já conferi o documento: está legível, completo e assinado. (Sem marcar, ele fica aguardando conferência.)
          </span>
        </label>
        <p className="uniforms-wide profiles-error" role="alert">
          {erro}
        </p>
        <p className="uniforms-wide profiles-note" role="status">
          {feito}
        </p>
        <div className="uniforms-wide actions">
          <button className="btn" type="submit">
            Registrar recebimento
          </button>
        </div>
      </form>
      <h3 className="uniforms-heading">Recebimentos registrados</h3>
      <div>
        <Recebimentos key={vez} />
      </div>
    </>
  );
}

/** Os 30 últimos recebimentos com origem registrada, de qualquer pessoa. */
function Recebimentos() {
  const linhas = pessoas()
    .flatMap((p) => CATEGORIAS.flatMap((c) => registrosDe(p.id, c.id).map((r) => ({ p, c, r }))))
    .filter(({ r }) => temArquivo(r) && r.origin)
    .sort((a, b) => String(b.r.receivedAt).localeCompare(String(a.r.receivedAt)));
  if (!linhas.length) return <p className="profiles-note">Nenhum recebimento com origem registrada ainda.</p>;
  return (
    <div className="uniforms-table-wrap">
      <Tabela cabecalho={["Recebido em", "Colaborador", "Documento", "Origem", "Situação"]}>
        {linhas.slice(0, 30).map(({ p, c, r }) => (
          <tr key={r.id}>
            <td>{r.receivedAt ? dataBR(r.receivedAt) : "—"}</td>
            <td>{p.name}</td>
            <td>{c.name + (r.label ? " — " + r.label : "")}</td>
            <td>{r.origin}</td>
            <td>
              <span className={"pill " + (r.state === "done" ? "p-green" : "p-yellow")}>
                {r.state === "done" ? "Concluído" : "Aguardando conferência"}
              </span>
            </td>
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
