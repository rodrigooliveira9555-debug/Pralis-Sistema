import { useLayoutEffect, useRef } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoBusca, CampoData, Rotulo } from "../../componentes/Campos.tsx";
import { useNosDoSite } from "../../componentes/NoDoSite.ts";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import { TURNOS, type ControleDoSimples } from "./simples.ts";

// O formulário de DES - Simples Colaborador. Os filhos de cada bloco são fixos: os ajudantes do site mexem neles depois de desenhados
// (componentes/Campos.tsx).

const FOTO =
  "Fotografe ou selecione o RG, o CPF ou a CNH: o nome, o CPF e a data de nascimento são preenchidos abaixo. WhatsApp e e-mail são digitados.";

/** O bloco de foto do site; ao receber a foto, o aparelho lê e preenche os campos. */
function blocoDeFoto(ctl: ControleDoSimples) {
  const C = site().CicluzDocCapture;
  if (!C) return null;
  const bloco = C.create("Foto do documento", FOTO, { tipos: ["RG", "CPF", "CNH"], frenteVerso: true });
  bloco.addEventListener("doc-capture", (e) => {
    const { file, side } = (e as CustomEvent<{ file: File; side?: string }>).detail;
    void ctl.lerFoto(file, side, (texto, ativo) => C.estado(bloco, { texto, ativo }), C.tipo(bloco));
  });
  return bloco;
}

export function FormularioSimples({ ctl }: { ctl: ControleDoSimples }) {
  const e = useLoja(ctl.loja);
  const { nome, cpf, whatsapp, email, nascimento } = ctl.campos;
  const titulo = useRef<HTMLHeadingElement>(null);
  const busca = useRef<HTMLInputElement>(null);
  useNosDoSite(
    () => [blocoDeFoto(ctl)],
    (nos) => titulo.current!.after(...nos),
  );
  // O e-mail é conferido no Salvar: sair do campo não chama a conferência do site.
  useLayoutEffect(() => {
    const parar = (ev: Event) => ev.stopPropagation();
    const campo = email.current!;
    campo.addEventListener("focusout", parar);
    return () => campo.removeEventListener("focusout", parar);
  }, [email]);
  const { repetido } = e;
  return (
    <>
      <div className="form-note">
        Primeira etapa da admissão. Salvar Cadastro salva os dados, conclui a etapa (cadastro OK) e libera o Exame
        Admissional.
      </div>
      <h3 className="uniforms-heading" ref={titulo}>
        {e.nomeAberto ? "Cadastro simples de " + e.nomeAberto : "Cadastro simples"}
      </h3>
      <div
        className="form-fields"
        data-quadro="Dados do colaborador"
        onInput={(ev) => {
          // A busca do posto só filtra a lista: não é alteração do cadastro.
          if ((ev.target as HTMLInputElement).type !== "search") ctl.mexeu();
        }}
      >
        <Rotulo nome="Nome completo *">
          <input
            ref={nome}
            type="text"
            maxLength={120}
            autoComplete="off"
            placeholder="Nome completo do candidato"
            aria-label="Nome completo"
          />
        </Rotulo>
        <Rotulo nome="CPF *">
          <input
            ref={cpf}
            type="text"
            inputMode="numeric"
            maxLength={14}
            placeholder="000.000.000-00"
            autoComplete="off"
            aria-label="CPF"
            readOnly={e.cpfTravado}
            tabIndex={e.cpfTravado ? -1 : 0}
            title={e.cpfTravado ? "O CPF só muda enquanto a pessoa é candidata." : ""}
            onInput={ctl.digitouCpf}
          />
        </Rotulo>
        <Rotulo nome="WhatsApp *">
          <input
            ref={whatsapp}
            type="tel"
            inputMode="tel"
            placeholder="(32) 99999-9999"
            maxLength={15}
            autoComplete="tel"
            aria-label="WhatsApp"
            onInput={(ev) => {
              const T = site().CicluzPhoneBR;
              if (T) ev.currentTarget.value = T.mask(ev.currentTarget.value);
            }}
          />
        </Rotulo>
        <Rotulo nome="E-mail">
          <input
            ref={email}
            type="text"
            inputMode="email"
            autoComplete="email"
            maxLength={120}
            placeholder="nome@exemplo.com"
            aria-label="E-mail"
          />
        </Rotulo>
        <CampoData nome="Data de nascimento *" campo={nascimento} />
        <CampoBusca
          nome="Posto"
          dicaBusca="Buscar cargo ou lugar"
          buscaRef={busca}
          aoBuscar={ctl.buscarPosto}
          valor={e.postoId}
          aoEscolher={(postoId) => ctl.escolher({ postoId })}
        >
          <option value="">Sem posto (banco de reservas)</option>
          {ctl.postosDaBusca(e).map((p) => (
            <option key={p.id} value={p.id}>
              {p.texto}
            </option>
          ))}
        </CampoBusca>
        <Rotulo nome="Turno *">
          <select aria-label="Turno" value={e.turno} onChange={(ev) => ctl.escolher({ turno: ev.currentTarget.value })}>
            <option value="">Selecione</option>
            {TURNOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Rotulo>
      </div>
      <div>
        {repetido ? (
          <p className="people-alert" key={repetido.id}>
            <span>{repetido.texto + " "}</span>
            <Botao onClick={() => ctl.irParaRepetido(repetido)}>
              {repetido.candidato ? "Abrir cadastro existente" : "Ver em Colaboradores Cadastrados"}
            </Botao>
          </p>
        ) : null}
      </div>
      <p className="profiles-error" role="alert">
        {e.erro}
      </p>
      <p className="profiles-note" role="status">
        {e.aviso}
      </p>
      <div className="actions people-simple-actions">
        <Botao secundario onClick={ctl.cancelar}>
          Cancelar
        </Botao>
        <Botao desligado={!e.podeGravar} onClick={ctl.salvar}>
          Salvar Cadastro
        </Botao>
      </div>
    </>
  );
}
