import { useEffect, useRef } from "react";
import type { ImportacoesResposta, RelogioPonto } from "@cicluz/shared/dp/ponto-respostas.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePonto } from "./controle.ts";
import { Secao, Vazio } from "./Visoes.tsx";

// Relógios do ponto (0065, revisão da #283): cada relógio diz de qual empregador grava (CNPJ ou CPF do cabeçalho do AFD), o número do
// REP e o lugar onde fica. É o relógio escolhido que diz de qual loja é o arquivo (no REP-P o número do REP é igual em toda instalação)
// e que dia de qual loja já está coberto. Cadastrar: quem importa. Desativar (não apaga; as batidas ficam): o administrador.

export function SecaoRelogios({ ctl, d }: { ctl: ControlePonto; d: ImportacoesResposta }) {
  const ativos = d.relogios.filter((r) => r.ativo).length;
  return (
    <Secao titulo="Relógios" conta={ativos} descricao={ativos + " relógio(s) ativo(s)"}>
      {d.podeImportar ? (
        <div className="people-banner-tools">
          <Botao secundario desligado={!d.lugares.length} onClick={() => ctl.mudar({ janela: { tipo: "relogio" } })}>
            Cadastrar relógio
          </Botao>
        </div>
      ) : null}
      {!d.lugares.length ? (
        <p className="profiles-note">Cadastre os lugares (Quadro de Lotação) antes: o relógio fica num lugar.</p>
      ) : null}
      {d.relogios.length ? (
        <Tabela cabecalho={["Relógio", "Empregador", "Nº do REP", "Lugar", "Situação", ""]}>
          {d.relogios.map((r) => (
            <tr key={r.id}>
              <td>{r.nome}</td>
              <td>{r.documento}</td>
              <td>{r.repNumero}</td>
              <td>{r.localNome ?? "—"}</td>
              <td>
                <span className={"compras-situacao tom-" + (r.ativo ? "positivo" : "neutro")}>
                  {r.ativo ? "Ativo" : "Desativado"}
                </span>
              </td>
              <td>
                {r.ativo && d.podeDesativarRelogio ? (
                  <Botao secundario onClick={() => ctl.mudar({ janela: { tipo: "desativar", relogio: r } })}>
                    Desativar
                  </Botao>
                ) : null}
              </td>
            </tr>
          ))}
        </Tabela>
      ) : (
        <Vazio
          titulo="Nenhum relógio cadastrado."
          texto="Cadastre o relógio (CNPJ do empregador, número do REP e lugar) para importar o arquivo dele."
        />
      )}
    </Secao>
  );
}

export function JanelaRelogio({ ctl, d }: { ctl: ControlePonto; d: ImportacoesResposta }) {
  const nome = useRef<HTMLInputElement>(null);
  const doc = useRef<HTMLInputElement>(null);
  const rep = useRef<HTMLInputElement>(null);
  const lugar = useRef<HTMLSelectElement>(null);
  // O site reorganiza a janela depois de aberta e o foco cai no <body>: devolve ao primeiro campo (como na janela de ajuste).
  useEffect(() => {
    const t = setTimeout(() => {
      if (!nome.current?.closest("dialog")?.contains(document.activeElement)) nome.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, []);
  const salvar = () => {
    const corpo = {
      nome: nome.current?.value.trim() ?? "",
      empregadorDoc: (doc.current?.value ?? "").replace(/\D/g, ""),
      repNumero: (rep.current?.value ?? "").replace(/\D/g, ""),
      localId: lugar.current?.value ?? "",
    };
    if (!corpo.nome) return "Dê um nome ao relógio (ex.: Loja Centro – entrada).";
    if (corpo.empregadorDoc.length !== 14 && corpo.empregadorDoc.length !== 11)
      return "Informe o CNPJ (14 dígitos) ou o CPF (11) do empregador.";
    if (!corpo.repNumero || corpo.repNumero.length > 17) return "Informe o número do REP (até 17 dígitos).";
    if (!corpo.localId) return "Escolha o lugar.";
    return ctl.cadastrarRelogio(corpo);
  };
  return (
    <Janela
      titulo="Cadastrar relógio"
      rotuloSalvar="Cadastrar"
      aoFechar={() => ctl.mudar({ janela: null })}
      salvar={salvar}
    >
      <p className="profiles-note">
        Os dados ficam no cabeçalho do AFD (e no comprovante do relógio): o CNPJ ou CPF do empregador e o número do REP. No
        REP-P, o número do REP é o registro do programa no INPI.
      </p>
      <label>
        Nome *
        <input ref={nome} type="text" maxLength={80} autoComplete="off" aria-label="Nome" />
      </label>
      {/* O rótulo não leva "CPF": o site (dist/field-validation.js) poria a máscara de CPF e cortaria o CNPJ em 11 dígitos. */}
      <label>
        Documento do empregador *
        <input
          ref={doc}
          type="text"
          inputMode="numeric"
          maxLength={18}
          autoComplete="off"
          placeholder="CNPJ (ou o documento da pessoa física)"
          aria-label="Documento do empregador"
        />
      </label>
      <label>
        Nº do REP *
        <input ref={rep} type="text" inputMode="numeric" maxLength={17} autoComplete="off" aria-label="Número do REP" />
      </label>
      <label>
        Lugar *
        <select ref={lugar} aria-label="Lugar" defaultValue="">
          <option value="" disabled>
            Escolha…
          </option>
          {d.lugares.map((l) => (
            <option key={l.id} value={l.id}>
              {"  ".repeat(Math.max(0, l.nivel - 1)) + l.nome}
            </option>
          ))}
        </select>
      </label>
    </Janela>
  );
}

export function JanelaDesativar({ ctl, relogio }: { ctl: ControlePonto; relogio: RelogioPonto }) {
  return (
    <Janela
      titulo={"Desativar relógio — " + relogio.nome}
      rotuloSalvar="Desativar"
      aoFechar={() => ctl.mudar({ janela: null })}
      salvar={() => ctl.desativarRelogio(relogio.id)}
    >
      <p className="profiles-note">
        O relógio sai da lista de importação e deixa de contar para os dias que ainda não têm arquivo dele. As batidas que já
        vieram dele continuam gravadas e não mudam.
      </p>
    </Janela>
  );
}
