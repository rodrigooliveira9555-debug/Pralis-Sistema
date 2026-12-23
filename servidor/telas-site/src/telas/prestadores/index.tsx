import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { pecasDoSite, site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import type { Prestador } from "../exames/tipos.ts";
import { criarControle, type Controle } from "./controle.ts";
import { alternarAtivo, leituraFalhou, ler, PONTE, todos } from "./dados.ts";
import { Formulario } from "./Formulario.tsx";
import { paraLista, textoDosEnderecos } from "./regras.ts";

// DES - Prestadores de Serviços (22/12/2026, antes dist/prestadores.js): as clínicas de Medicina do Trabalho e outros, com um ou mais
// endereços. Sem cartão no menu: abre de DES - Tipos de Exame. Publica window.showPrestadores e window.CicluzProviders.

export function montarPrestadores() {
  const pecas = pecasDoSite();
  const U = site().CicluzUniformUI;
  if (!pecas || !U) return;
  ler();
  const titulo = "DES - Prestadores de Serviços";
  const vista = criarVista(pecas, {
    viewId: "prestadores-view",
    titulo,
    tituloCurto: titulo,
    grupo: "Cadastros Geral Colaboradores",
    voltar: () => site().showExamTypes?.(),
  });
  // O <form> tem raiz própria: o site o leva para a janela de edição, fora do corpo da tela, e os eventos dele seguem funcionando.
  const form = document.createElement("form");
  form.className = "form-fields uniforms-form";
  form.noValidate = true;
  const ctl = criarControle(U, form);
  form.onsubmit = ctl.salvar;
  flushSync(() => createRoot(form).render(<Formulario ctl={ctl} />));
  flushSync(() => createRoot(vista.corpo).render(<Tela ctl={ctl} form={form} />));

  site().CicluzProviders = PONTE;
  site().showPrestadores = () => {
    vista.mostrar();
    ctl.abrir();
    pecas.normalizeHeaderActions(vista.view);
  };
}

function Tela({ ctl, form }: { ctl: Controle; form: HTMLFormElement }) {
  const { versao } = useLoja(ctl.loja);
  const aviso = useRef<HTMLParagraphElement>(null);
  const [desativar, setDesativar] = useState<Prestador | null>(null);
  useNosDoSite(
    () => [form],
    (nos) => aviso.current?.after(...nos),
  );
  const alternar = (p: Prestador) => {
    if (p.active) return setDesativar(p);
    alternarAtivo(p.id);
    ctl.repintar();
  };
  return (
    <>
      <div className="form-note">
        Clínicas e outros prestadores usados pela Gestão de Pessoas. Cada prestador pode ter vários endereços; o
        agendamento de exames escolhe o prestador e depois o endereço. Nada é apagado: prestadores e endereços são
        desativados.
      </div>
      <p ref={aviso} className="people-alert" hidden={!leituraFalhou()}>
        Não foi possível ler os prestadores salvos neste navegador. Nada será gravado para não sobrescrever os dados.
      </p>
      <h3 className="uniforms-heading">Prestadores cadastrados</h3>
      <div>
        <Lista key={versao} lista={paraLista(todos())} editar={ctl.editar} alternar={alternar} />
      </div>
      {desativar ? (
        <Janela
          titulo="Desativar prestador?"
          rotuloSalvar="Desativar"
          salvar={() => (alternarAtivo(desativar.id) ? null : "Não foi possível salvar neste navegador.")}
          aoFechar={() => setDesativar(null)}
          depois={ctl.repintar}
        >
          <p className="uniforms-confirm-text">
            {'"' +
              desativar.name +
              '" deixa de aparecer em novos agendamentos. Exames já agendados continuam com ele e nada é apagado.'}
          </p>
        </Janela>
      ) : null}
    </>
  );
}

const COLUNAS = ["Prestador", "Serviço", "Telefone", "Endereços", "Situação", ""];

function Lista({
  lista,
  editar,
  alternar,
}: {
  lista: Prestador[];
  editar: (p: Prestador) => void;
  alternar: (p: Prestador) => void;
}) {
  if (!lista.length) return <p className="profiles-note">Nenhum prestador cadastrado.</p>;
  return (
    <div className="uniforms-table-wrap">
      <Tabela cabecalho={COLUNAS}>
        {lista.map((p) => (
          <tr key={p.id} className={p.active ? undefined : "is-cancelled"}>
            <td>{p.name}</td>
            <td>{p.service}</td>
            <td>{p.phone || p.mobile || "—"}</td>
            <td>{textoDosEnderecos(p)}</td>
            <td>
              <span className={"pill " + (p.active ? "p-green" : "p-red")}>{p.active ? "Ativo" : "Inativo"}</span>
            </td>
            <td className="uniforms-row-actions">
              <BotaoIcone rotulo={"Editar prestador " + p.name} icone="editar" destaque onClick={() => editar(p)} />
              <BotaoIcone
                rotulo={(p.active ? "Desativar" : "Reativar") + " prestador " + p.name}
                icone={p.active ? "proibido" : "ok"}
                onClick={() => alternar(p)}
              />
            </td>
          </tr>
        ))}
      </Tabela>
    </div>
  );
}
