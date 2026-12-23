import { useLayoutEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { CampoData, CampoValor, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { Aviso, Erro } from "../../componentes/Mensagens.tsx";
import { novoId } from "../../site/documento.ts";
import { centavos, dataBR, dobrar, hoje } from "../../site/formato.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja, useLoja, type Loja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { doc, PONTE, setoresConhecidos } from "./dados.ts";
import { faltas, paraLista, situacao, tipoDe, TIPOS, type Referencia, type Tipo } from "./regras.ts";

// DES - Referências de Pagamento (23/12/2026, antes dist/payment-refs.js): a estrutura para a tabela oficial de valores por setor.
// Publica window.showPaymentRefs e window.CicluzPaymentRefs.

const TITULO = "DES - Referências de Pagamento";
const NAO_SALVOU = "Não foi possível salvar neste navegador.";
const reais = (r: Referencia) => site().CicluzUniformUI!.money(r.valueCents);

export function montarReferencias() {
  const pecas = pecasDoSite();
  if (!pecas || !site().CicluzUniformUI) return;
  doc.ler();
  const vista = criarVista(pecas, {
    viewId: "payment-refs-view",
    titulo: TITULO,
    tituloCurto: TITULO,
    grupo: "Cadastros Geral Colaboradores",
  });
  // A chave recomeça o formulário a cada abertura.
  const loja = criarLoja({ chave: 0 });
  flushSync(() => createRoot(vista.corpo).render(<Tela loja={loja} />));
  site().CicluzPaymentRefs = PONTE;
  site().showPaymentRefs = () => {
    vista.mostrar();
    doc.ler();
    flushSync(() => loja.mudar({ chave: loja.ler().chave + 1 }));
    pecas.normalizeHeaderActions(vista.view);
  };
}

const CampoTexto = (p: {
  nome: string;
  campo: RefObject<HTMLInputElement | null>;
  maximo: number;
  exemplo?: string;
}) => (
  <label className="uniforms-wide">
    {p.nome}
    <input ref={p.campo} maxLength={p.maximo} placeholder={p.exemplo} aria-label={p.nome.replace(/\s*\*$/, "")} />
  </label>
);

function Tela({ loja }: { loja: Loja<{ chave: number }> }) {
  const { chave } = useLoja(loja);
  const [mensagem, setMensagem] = useState({ erro: "", aviso: "" });
  const [cancelar, setCancelar] = useState<Referencia | null>(null);
  const [tipo, setTipo] = useState<Tipo>("trial");
  const setor = useRef<HTMLInputElement>(null);
  const valor = useRef<HTMLInputElement>(null);
  const fonte = useRef<HTMLInputElement>(null);
  const obs = useRef<HTMLInputElement>(null);
  const [aoMontar] = useState(hoje);
  const de = useCampoData(aoMontar);
  const limpar = () => {
    for (const c of [setor, valor, fonte, obs]) if (c.current) c.current.value = "";
    if (de.ref.current) de.ref.current.value = dataBR(hoje());
    setTipo("trial");
  };
  // Abriu de novo: formulário em branco e sem o erro da vez anterior.
  useLayoutEffect(() => {
    limpar();
    setMensagem((m) => ({ ...m, erro: "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só a cada abertura da tela, não a cada desenho
  }, [chave]);
  const setores = setoresConhecidos();
  const lista = paraLista(doc.dados().refs);
  const salvar = (e: FormEvent) => {
    e.preventDefault();
    const digitado = setor.current?.value.trim() ?? "";
    const c = {
      setor: digitado,
      valor: centavos(valor.current?.value ?? ""),
      de: de.iso(),
      fonte: fonte.current?.value.trim() ?? "",
    };
    const falta = faltas(c);
    if (falta || c.valor === null) return setMensagem({ erro: falta, aviso: "" });
    const nova: Referencia = {
      id: novoId(),
      sector: setores.find((s) => dobrar(s) === dobrar(digitado)) || digitado,
      kind: tipo,
      valueCents: c.valor,
      from: c.de,
      source: c.fonte,
      notes: obs.current?.value.trim() ?? "",
      createdAt: new Date().toISOString(),
    };
    if (!doc.gravar((d) => ({ ...d, refs: [...d.refs, nova] }))) return setMensagem({ erro: NAO_SALVOU, aviso: "" });
    limpar();
    const t = tipoDe(tipo);
    setMensagem({
      erro: "",
      aviso: `Referência salva. ${t.nome} de ${nova.sector}: ${reais(nova)} ${t.unidade} a partir de ${dataBR(nova.from)}.`,
    });
  };
  return (
    <>
      <div className="form-note">
        Estrutura para a tabela oficial de valores por setor (período de teste, diárias, dobras, horas extras e
        vale-transporte). A plataforma não traz valores e ainda não calcula pagamentos: os valores são informados pelo
        DP a partir da tabela oficial, e a regra de cálculo será ligada depois de confirmada com a empresa. Grupo de
        despesa de referência: Folha de Pagamento → Diárias e Horas Extras (nenhuma despesa é lançada daqui).
      </div>
      <p className="people-alert" hidden={!doc.leituraFalhou()}>
        Não foi possível ler as referências salvas neste navegador. Nada será gravado para não sobrescrever os dados.
      </p>
      <form className="form-fields uniforms-form" noValidate onSubmit={salvar}>
        <h3 className="uniforms-wide uniforms-heading">Nova referência</h3>
        <label>
          Setor *
          <input ref={setor} list="payment-sector-options" maxLength={80} aria-label="Setor" />
        </label>
        <datalist id="payment-sector-options">
          {setores.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </datalist>
        <label>
          Tipo de pagamento *
          <select aria-label="Tipo de pagamento" value={tipo} onChange={(e) => setTipo(e.currentTarget.value as Tipo)}>
            {TIPOS.map((t) => (
              <option key={t.id} value={t.id}>
                {`${t.nome} (${t.unidade})`}
              </option>
            ))}
          </select>
        </label>
        <CampoValor nome="Valor *" campo={valor} />
        <CampoData nome="Início da vigência *" campo={de} />
        <CampoTexto
          nome="Fonte da informação *"
          campo={fonte}
          maximo={120}
          exemplo="Ex.: tabela oficial enviada pelo DP"
        />
        <CampoTexto nome="Observação" campo={obs} maximo={200} />
        <Erro texto={mensagem.erro} />
        <Aviso texto={mensagem.aviso} />
        <div className="uniforms-wide actions">
          <Botao
            secundario
            onClick={() => {
              limpar();
              setMensagem({ ...mensagem, erro: "" });
            }}
          >
            Cancelar
          </Botao>
          <button className="btn" type="submit">
            Salvar referência
          </button>
        </div>
      </form>
      <h3 className="uniforms-heading">Referências cadastradas</h3>
      <div>
        <Lista key={chave} lista={lista} cancelar={setCancelar} />
      </div>
      {cancelar ? (
        <Janela
          titulo="Cancelar esta referência?"
          rotuloSalvar="Cancelar referência"
          salvar={() =>
            doc.gravar((d) => ({
              ...d,
              refs: d.refs.map((r) => (r.id === cancelar.id ? { ...r, cancelledAt: new Date().toISOString() } : r)),
            }))
              ? null
              : NAO_SALVOU
          }
          aoFechar={() => setCancelar(null)}
        >
          <p className="uniforms-confirm-text">
            {`${tipoDe(cancelar.kind).nome} de ${cancelar.sector} (${reais(cancelar)}) deixa de valer. O registro fica no histórico.`}
          </p>
        </Janela>
      ) : null}
    </>
  );
}

function Lista({ lista, cancelar }: { lista: Referencia[]; cancelar: (r: Referencia) => void }) {
  if (!lista.length)
    return (
      <p className="profiles-note">Nenhuma referência cadastrada. Aguardando a tabela oficial de valores por setor.</p>
    );
  return (
    <div className="uniforms-table-wrap">
      <Tabela cabecalho={["Setor", "Tipo", "Valor", "Vigência", "Fonte", "Situação", ""]}>
        {lista.map((r) => {
          const [texto, cor] = situacao(r, lista, hoje());
          return (
            <tr key={r.id}>
              <td>{r.sector}</td>
              <td>{tipoDe(r.kind).nome}</td>
              <td className="uniforms-num">{reais(r) + " " + tipoDe(r.kind).unidade}</td>
              <td>{"desde " + dataBR(r.from)}</td>
              <td>{r.source}</td>
              <td>
                <span className={"pill " + cor}>{texto}</span>
              </td>
              <td className="uniforms-row-actions">
                <BotaoIcone
                  rotulo={"Cancelar referência de " + r.sector}
                  icone="proibido"
                  onClick={() => cancelar(r)}
                />
              </td>
            </tr>
          );
        })}
      </Tabela>
    </div>
  );
}
