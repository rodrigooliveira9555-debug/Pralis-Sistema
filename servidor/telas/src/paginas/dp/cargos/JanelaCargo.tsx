import { Cargos as C, formatarNomeSistema, ReajusteSalarios as R } from "@cicluz/shared";
import { useState } from "react";
import { Janela } from "../../../componentes/Arvore";
import { Campo, EscolhaUnica } from "../../../componentes/Campos";
import { EscolhaIcone } from "./EscolhaIcone";
import type { IconeBiblioteca } from "./icones";

// Cadastro do cargo em janela (padrão das telas novas: Cancelar · Salvar; Enter não salva). Campos e quadros da tela de
// antes (17_RAIO_X 3.6): Dados do cargo, CBO e Salário de referência (só leitura, vem da Atualização Salários).
// Busca da CBO: o link do site do governo (decisão do Rodrigo de 08/11/2026: o governo não tem API aberta).

const LINK_CBO = "https://cbo.mte.gov.br/cbosite/pages/pesquisas/BuscaPorTitulo.jsf";

type Props = {
  cargo: C.Cargo | null;
  outros: C.Cargo[];
  icones: IconeBiblioteca[];
  salario: R.SalarioVigente | null | "sem-acesso";
  ocupado: boolean;
  erro: string | null;
  aoFechar: () => void;
  aoSalvar: (dados: C.DadosCargo) => void;
};

const formInicial = (c: C.Cargo | null): C.FormularioCargo => ({
  nome: c?.nome ?? "",
  nomeReduzido: c ? C.nomeReduzidoDe(c.nomeReduzido || c.nome) : "",
  modo: c?.modo ?? "icon",
  icone: c?.icone ?? "inherit",
  sigla: c?.sigla ?? "",
  categoria: c?.categoria ?? "",
  cbo: c?.cbo ?? "",
  titulo: c?.titulo ?? "",
  sinonimos: c?.sinonimos ?? "",
  descricao: c?.descricao ?? "",
});

export function JanelaCargo({ cargo, outros, icones, salario, ocupado, erro, aoFechar, aoSalvar }: Props) {
  const [form, setForm] = useState<C.FormularioCargo>(() => formInicial(cargo));
  const [erros, setErros] = useState<Partial<Record<keyof C.FormularioCargo, string>>>({});
  // Nome reduzido e sigla seguem o nome até a pessoa mexer neles (como no cadastro de antes).
  const [reduzidoManual, setReduzidoManual] = useState(!!cargo?.nomeReduzido);
  const [siglaManual, setSiglaManual] = useState(!!cargo?.sigla);
  const limparErro = (campo: keyof C.FormularioCargo) =>
    setErros((e) => {
      const resto = { ...e };
      delete resto[campo];
      return resto;
    });
  const mudar = (campo: keyof C.FormularioCargo, valor: string) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    limparErro(campo);
  };
  const mudarNome = (nome: string) => {
    setForm((f) => ({
      ...f,
      nome,
      nomeReduzido: reduzidoManual ? f.nomeReduzido : C.nomeReduzidoDe(nome),
      sigla: siglaManual ? f.sigla : C.sugerirSigla(nome),
    }));
    limparErro("nome");
  };
  const renomeado = !!cargo && !!form.nome.trim() && formatarNomeSistema(form.nome.trim()) !== cargo.nome;

  function salvar() {
    const r = C.validarCargo(form, outros, cargo?.chave ?? null);
    if (!r.ok) {
      setErros(r.erros);
      return;
    }
    aoSalvar(r.dados);
  }

  const campo = (
    rotulo: string,
    nome: keyof C.FormularioCargo,
    extra: { dica?: string; max?: number; ph?: string } = {},
  ) => (
    <Campo rotulo={rotulo} aviso={erros[nome]} dica={extra.dica}>
      {(p) => (
        <input
          {...p}
          value={form[nome]}
          maxLength={extra.max}
          placeholder={extra.ph}
          onChange={(e) => (nome === "nome" ? mudarNome(e.target.value) : mudar(nome, e.target.value))}
        />
      )}
    </Campo>
  );

  return (
    <Janela
      titulo={cargo ? `Cadastro do cargo: ${cargo.nome}` : "Novo cargo"}
      aberta
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" className="botao botao-cheio" onClick={salvar} disabled={ocupado}>
            {ocupado ? "Salvando…" : "Salvar"}
          </button>
        </>
      }
    >
      <section aria-labelledby="cargo-dados" className="bloco">
        <h3 id="cargo-dados" className="secao-titulo">
          Dados do cargo
        </h3>
        {campo("Nome do cargo *", "nome", { max: 120 })}
        {renomeado ? (
          <p className="aviso aviso-alerta" role="status">
            O salário já lançado fica gravado com o nome antigo. Depois de renomear, lance o salário de novo em
            Atualização Salários.
          </p>
        ) : null}
        <Campo rotulo="Nome reduzido" dica="Até 15 caracteres; sai do nome se ficar vazio">
          {(p) => (
            <input
              {...p}
              value={form.nomeReduzido}
              maxLength={15}
              onChange={(e) => (setReduzidoManual(!!e.target.value.trim()), mudar("nomeReduzido", e.target.value))}
            />
          )}
        </Campo>
        <EscolhaUnica
          rotulo="Identificador"
          opcoes={[
            { valor: "icon", titulo: "Ícone" },
            { valor: "text", titulo: "3 caracteres", detalhe: "Ex.: CAI para Caixa" },
          ]}
          valor={form.modo}
          aoEscolher={(v) => setForm((f) => ({ ...f, modo: v, sigla: f.sigla || C.sugerirSigla(f.nome) }))}
        />
        {form.modo === "text" ? (
          <Campo rotulo="Caracteres *" aviso={erros.sigla} dica="Até 3, sempre em maiúsculo; vazio volta ao automático">
            {(p) => (
              <input
                {...p}
                value={form.sigla}
                maxLength={3}
                autoComplete="off"
                className="cargo-sigla-campo"
                onChange={(e) => {
                  const texto = C.siglaValida(e.target.value);
                  setSiglaManual(!!texto);
                  mudar("sigla", texto || C.sugerirSigla(form.nome));
                }}
              />
            )}
          </Campo>
        ) : (
          <EscolhaIcone icones={icones} valor={form.icone} aoEscolher={(id) => mudar("icone", id)} />
        )}
        {campo("Categoria", "categoria", { max: 80 })}
        <Campo rotulo="Descrição resumida">
          {(p) => (
            <textarea {...p} rows={3} value={form.descricao} onChange={(e) => mudar("descricao", e.target.value)} />
          )}
        </Campo>
      </section>

      <section aria-labelledby="cargo-cbo" className="bloco">
        <h3 id="cargo-cbo" className="secao-titulo">
          CBO
        </h3>
        {campo("Código CBO", "cbo", { ph: "0000-00", max: 20 })}
        {campo("Título CBO", "titulo")}
        <a className="botao" href={LINK_CBO} target="_blank" rel="noopener noreferrer">
          Buscar CBO no site do governo
        </a>
        {campo("Nomes relacionados ao CBO", "sinonimos")}
      </section>

      <section aria-labelledby="cargo-salario" className="bloco">
        <h3 id="cargo-salario" className="secao-titulo">
          Salário de referência
        </h3>
        {salario === "sem-acesso" ? (
          <p className="texto-suave">Só quem edita cargos e salários do DP vê o salário.</p>
        ) : salario ? (
          <p>
            <strong>{R.reaisDe(salario.centavos)}</strong>{" "}
            <span className="texto-suave">desde {R.dataBr(salario.inicio)}</span>
          </p>
        ) : (
          <p className="texto-suave">Sem salário lançado.</p>
        )}
        <p className="texto-suave">
          O salário muda em{" "}
          <a className="link" href="/novo/reajuste-salarios">
            Atualização Salários
          </a>
          , com início de vigência.
        </p>
      </section>

      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
    </Janela>
  );
}
