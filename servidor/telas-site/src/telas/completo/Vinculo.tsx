import { useLayoutEffect, useRef } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoBusca } from "../../componentes/Campos.tsx";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import type { EstadoDoVinculo, Vinculo } from "../cadastro/vinculo.ts";

// O começo da primeira etapa do Cadastro Completo: o aviso da tela, de quem é o cadastro e a escolha da pessoa do Cadastro Simples (só quem já
// pode seguir para o Completo). A escolha é opcional: sem ela, o Completo funciona sem vínculo.

function DeQuemE({ pessoa, concluir }: { pessoa: EstadoDoVinculo["pessoa"]; concluir: () => void }) {
  if (!pessoa)
    return (
      <span>
        Sem candidato vinculado. Para vincular, gere o link após o Exame Admissional APTO (Colaboradores Cadastrados →
        Acompanhamento ou Exame Admissional).
      </span>
    );
  if (pessoa === "perdido")
    return (
      <>
        <b>{"Link não encontrado neste navegador. "}</b>
        <span>Links demonstrativos só existem no navegador em que foram gerados.</span>
      </>
    );
  return (
    <>
      <b>{"Cadastro de " + pessoa.nome}</b>
      <span>
        {" · link demonstrativo: funciona somente neste navegador; nada é enviado a outro dispositivo. " +
          (pessoa.concluido ? "Cadastro concluído." : "Preencha as etapas e conclua.")}
      </span>
      <div className="people-banner-tools">
        <Botao onClick={concluir}>Concluir Cadastro</Botao>
        <Botao secundario onClick={() => site().showCollaborators?.({ tab: "tracking", personId: pessoa.id })}>
          Ver acompanhamento
        </Botao>
      </div>
    </>
  );
}

export function VinculoDoCompleto({ vinculo }: { vinculo: Vinculo }) {
  const e = useLoja(vinculo.loja);
  const caixa = useRef<HTMLDivElement>(null);
  const busca = useRef<HTMLInputElement>(null);
  // O aviso é do dist/index.html (telas/documentos/captura.ts escreve nele) e vem para dentro da etapa: o cartão de etapas fica logo abaixo do
  // cabeçalho, como nas outras telas do molde.
  useLayoutEffect(() => {
    const aviso = caixa.current?.closest(".content")?.querySelector(".form-note:not(.people-complete-banner)");
    if (aviso) caixa.current!.prepend(aviso);
  }, []);
  return (
    <div className="compras-largo completo-vinculo" ref={caixa}>
      <div className="form-note people-complete-banner">
        <DeQuemE
          key={e.pessoa && e.pessoa !== "perdido" ? e.pessoa.id : String(e.pessoa)}
          pessoa={e.pessoa}
          concluir={vinculo.concluirPeloBotao}
        />
      </div>
      <div className="people-complete-pickbox">
        <CampoBusca
          nome="Colaborador do Cadastro Simples (opcional)"
          dicaBusca="Buscar colaborador por nome ou CPF"
          classe="people-complete-pick"
          buscaRef={busca}
          aoBuscar={vinculo.buscar}
          valor={e.escolhida}
          aoEscolher={vinculo.escolher}
        >
          <option value="">Selecione o colaborador</option>
          {vinculo.opcoes(e).map((p) => (
            <option key={p.id} value={p.id}>
              {p.texto}
            </option>
          ))}
        </CampoBusca>
        <p className="profiles-note">
          Só aparecem as pessoas com Exame Admissional APTO (e Período de Teste aprovado). Ao escolher, nome, CPF,
          nascimento e contato vêm do Cadastro Simples.
        </p>
      </div>
    </div>
  );
}
