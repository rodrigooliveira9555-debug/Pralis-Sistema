import type { ReactNode } from "react";
import { Botao, BotaoIcone, Svg } from "../../componentes/Basicos.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { ICONE } from "../../site/icones.ts";
import { useLoja } from "../../site/loja.ts";
import type { Controle, LinhaDeEndereco } from "./controle.ts";
import { SERVICOS } from "./regras.ts";

/** O conteúdo do <form>. Os filhos são fixos: o site os agrupa num quadro (dist/people-header-pilot.js) depois de desenhados. */
export function Formulario({ ctl }: { ctl: Controle }) {
  const st = useLoja(ctl.loja);
  const c = ctl.campos;
  const telefone = { type: "tel", inputMode: "tel", maxLength: 15 } as const;
  return (
    <>
      <h3 className="uniforms-wide uniforms-heading">{st.titulo}</h3>
      <Campo nome="Nome do prestador *" largo>
        <input ref={c.name} maxLength={80} aria-label="Nome do prestador" />
      </Campo>
      <Campo nome="Tipo de serviço *">
        <select ref={c.service} aria-label="Tipo de serviço">
          {SERVICOS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Campo>
      <Campo nome="Situação">
        <select ref={c.active} aria-label="Situação">
          <Situacoes />
        </select>
      </Campo>
      <Campo nome="Telefone">
        <input ref={c.phone} {...telefone} aria-label="Telefone" onInput={(e) => ctl.mascarar(e.currentTarget)} />
      </Campo>
      <Campo nome="Celular">
        <input ref={c.mobile} {...telefone} aria-label="Celular" onInput={(e) => ctl.mascarar(e.currentTarget)} />
      </Campo>
      <Campo nome="Site">
        <input ref={c.site} maxLength={80} data-texto-livre="1" aria-label="Site" />
      </Campo>
      <Campo nome="Horário de atendimento" largo>
        <input ref={c.hours} maxLength={120} aria-label="Horário de atendimento" />
      </Campo>
      <Campo nome="Observações e condições" largo>
        <textarea ref={c.notes} rows={2} maxLength={300} aria-label="Observações e condições" />
      </Campo>
      <div className="uniforms-wide prestadores-addresses">
        <h4>Endereços de atendimento *</h4>
        {st.enderecos.map((a, i) => (
          <Endereco key={a.chave} ctl={ctl} linha={a} numero={i + 1} />
        ))}
        <Botao secundario onClick={ctl.acrescentar}>
          Adicionar endereço
        </Botao>
      </div>
      <p className="uniforms-wide profiles-error" role="alert">
        {st.erro}
      </p>
      <p className="uniforms-wide profiles-note" role="status">
        {st.aviso}
      </p>
      <div className="uniforms-wide actions">
        <button className="round-action" type="button" aria-label="Cancelar" data-tip="Cancelar" onClick={ctl.cancelar}>
          <Svg d={ICONE.fechar} />
        </button>
        <button className="round-action" type="submit" aria-label={st.rotuloSalvar} data-tip={st.rotuloSalvar}>
          <Svg d={ICONE.salvar} />
        </button>
      </div>
    </>
  );
}

const Campo = ({ nome, largo, children }: { nome: string; largo?: boolean; children: ReactNode }) => (
  <label className={largo ? "uniforms-wide" : undefined}>
    {nome}
    {children}
  </label>
);

const Situacoes = () => (
  <>
    <option value="1">Ativo</option>
    <option value="0">Inativo</option>
  </>
);

function Endereco({ ctl, linha, numero }: { ctl: Controle; linha: LinhaDeEndereco; numero: number }) {
  const texto = (campo: "label" | "street" | "city", nome: string, dica: string) => (
    <input
      ref={valorInicial(linha[campo])}
      placeholder={dica}
      aria-label={nome + " " + numero}
      onInput={(e) => ctl.anotar(linha.chave, { [campo]: e.currentTarget.value })}
    />
  );
  return (
    <div className="prestadores-addr">
      {texto("label", "Unidade", "Unidade (ex.: Centro)")}
      {texto("street", "Endereço", "Endereço completo")}
      {texto("city", "Cidade", "Cidade — UF")}
      <select
        ref={valorInicial(linha.active === false ? "0" : "1")}
        aria-label={"Situação do endereço " + numero}
        onChange={(e) => ctl.anotar(linha.chave, { active: e.currentTarget.value === "1" })}
      >
        <Situacoes />
      </select>
      {linha.id ? null : (
        <BotaoIcone
          rotulo={"Remover endereço " + numero + " ainda não salvo"}
          icone="lixeira"
          onClick={() => ctl.remover(linha.chave)}
        />
      )}
    </div>
  );
}
