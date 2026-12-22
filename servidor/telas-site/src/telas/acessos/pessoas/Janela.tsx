import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { valorInicial } from "../../../componentes/JanelaDoSite.tsx";
import { Campo, Chips, Grupo, Icone, Nota } from "../Pecas.tsx";
import type { PessoaDaHierarquia } from "../site.ts";
import {
  donoDoPosto,
  rotuloPosto,
  textoDaOrigem,
  valeAoSalvar,
  type Ajustes,
  type CargoAcesso,
  type Conta,
  type Liberacao,
  type Turno,
  type Valores,
} from "./regras.ts";

// A janela de criar e editar conta de Pessoas com Acesso (antes editar() de dist/acessos/usuarios.js), dentro da janela do site que grava
// pela API (CicluzAcessos.dialogoApi). O corpo é desenhado uma vez; o que some e volta usa hidden, como na antiga. O que a janela tem
// fica na loja, que o salvar lê.

export type Loja = {
  v: Valores;
  ajustes: Ajustes;
  nome: HTMLInputElement | null;
  email: HTMLInputElement | null;
  senha: HTMLInputElement | null;
};

export type PropsDaJanela = {
  conta: Conta | null;
  eu: boolean;
  admin: boolean;
  loja: Loja;
  contas: Conta[];
  cargos: CargoAcesso[];
  turnos: Turno[];
  pdvs: number[];
  gente: PessoaDaHierarquia[];
  libs: Liberacao[];
  senhaMinima: number;
  /** Lê os ajustes da conta (GET /usuarios/:id/acessos). */
  lerAjustes: () => Promise<{ excecoes?: Record<string, boolean> }>;
  mensagemErro: (erro: unknown) => string;
};

export function Janela(p: PropsDaJanela) {
  const { conta: u, eu, admin, loja } = p;
  const v = loja.v;
  const [, redesenhar] = useReducer((x: number) => x + 1, 0);
  const mudar = (f: () => void) => {
    f();
    redesenhar();
  };
  // Administrador nunca é conta de posto (Washington, 01/12/2026; o servidor também recusa): com papel de administrador o tipo de conta
  // some e vale "pessoa".
  if (v.papel === "administrador") v.tipo = "pessoa";
  const posto = v.tipo === "posto";
  const adminAqui = v.papel === "administrador";

  // O nome se preenche sozinho (pelo posto ou pelo colaborador) enquanto ninguém digitou nele.
  const preencherNome = (texto: string) => {
    const n = loja.nome;
    if (n && !u && (!n.value || n.dataset["auto"])) {
      n.value = texto;
      n.dataset["auto"] = "1";
    }
  };
  const dono = posto ? donoDoPosto(p.contas, v.posto, u) : undefined;
  useLayoutEffect(() => {
    if (posto) preencherNome(rotuloPosto(v.posto, p.turnos));
  });

  const dicaCargos =
    u && u.legado
      ? "Conta de antes dos cargos: hoje tem o acesso de antes. Ao salvar com cargo, passa a valer só o que o cargo libera."
      : "Sem cargo, a conta entra mas não acessa nada. Pode escolher mais de um.";

  return (
    <>
      <Grupo rotulo="Tipo de conta" hidden={adminAqui}>
        <Chips
          opcoes={[
            ["pessoa", "Pessoa"],
            ["posto", "Posto do caixa"],
          ]}
          valor={v.tipo}
          aoMudar={(x) => mudar(() => (v.tipo = x))}
        />
      </Grupo>
      <div className="acessos-form-linha" hidden={!posto}>
        <Campo rotulo="PDV">
          <select value={String(v.posto.pdv)} onChange={(e) => mudar(() => (v.posto.pdv = Number(e.target.value)))}>
            {p.pdvs.map((n) => (
              <option key={n} value={String(n)}>
                {"PDV" + n}
              </option>
            ))}
          </select>
        </Campo>
        <Grupo rotulo="Turno">
          <Chips
            opcoes={p.turnos.map((t): [string, string] => [t.id, t.nome])}
            valor={v.posto.turno}
            aoMudar={(x) => mudar(() => (v.posto.turno = x))}
          />
        </Grupo>
      </div>
      <small className="acessos-alerta" role="status" hidden={!posto}>
        {posto && dono ? "Este posto já é da conta " + dono.nome + "." : ""}
      </small>
      <Grupo
        rotulo="Colaborador"
        hidden={posto || adminAqui}
        dica="Usuário e colaborador são o mesmo cadastro. Sem permissão (do cargo ou da área) a conta entra, mas não abre nada. O Caixa usa este vínculo para achar o gerente responsável pelo fechamento; administrador também pode ligar."
      >
        <select
          value={v.colaboradorId}
          onChange={(e) =>
            mudar(() => {
              v.colaboradorId = e.target.value;
              const pessoa = p.gente.find((x) => String(x.id) === v.colaboradorId);
              if (pessoa) preencherNome(pessoa.name);
            })
          }
        >
          <option value="">Escolha o colaborador</option>
          {p.gente.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name + (g.jobName ? " · " + g.jobName : "")}
            </option>
          ))}
        </select>
      </Grupo>
      <Campo
        rotulo="Nome"
        extra={
          <small className="profiles-note" hidden={!posto}>
            Conta de posto: use o nome do posto, ex.: PDV1 · Manhã.
          </small>
        }
      >
        <input
          type="text"
          autoComplete="off"
          maxLength={120}
          ref={(n) => {
            loja.nome = n;
            valorInicial(u ? u.nome : "")(n);
          }}
          onInput={(e) => delete e.currentTarget.dataset["auto"]}
        />
      </Campo>
      {!u ? (
        <>
          <Campo rotulo="E-mail">
            <input
              type="email"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              ref={(n) => {
                loja.email = n;
                valorInicial("")(n);
              }}
            />
          </Campo>
          <CampoSenha
            rotulo="Senha inicial"
            autocomplete="new-password"
            dica={
              "Pelo menos " +
              p.senhaMinima +
              ' caracteres. Confira com "Mostrar" antes de entregar; a pessoa troca em Minha Senha.'
            }
            aoMontar={(n) => (loja.senha = n)}
          />
        </>
      ) : null}
      {admin && !eu ? (
        <Grupo rotulo="Papel">
          <Chips
            opcoes={[
              ["usuario", "Usuário"],
              ["administrador", "Administrador"],
            ]}
            valor={v.papel}
            aoMudar={(x) => mudar(() => (v.papel = x))}
          />
        </Grupo>
      ) : null}
      <Grupo rotulo="Cargos de acesso" hidden={adminAqui} dica={dicaCargos}>
        <EscolhaCargos cargos={p.cargos} marcados={v.cargos} aoMudar={redesenhar} />
      </Grupo>
      <Nota hidden={!adminAqui}>Administrador tem todos os acessos; cargo não muda nada para ele.</Nota>
      {u && p.libs.length ? <Liberacoes p={p} conta={u} ocultas={adminAqui || posto} aoCarregar={redesenhar} /> : null}
      {u && !eu ? (
        <Grupo rotulo="Acesso ao sistema" dica="Sem acesso, a conta sai dos aparelhos na hora. Nada é apagado.">
          <Chips
            opcoes={[
              ["sim", "Entra no sistema"],
              ["nao", "Sem acesso"],
            ]}
            valor={v.ativo ? "sim" : "nao"}
            aoMudar={(x) => mudar(() => (v.ativo = x === "sim"))}
          />
        </Grupo>
      ) : null}
    </>
  );
}

/** Cargos de acesso como botões liga/desliga (vários podem ficar ligados); os inativos só aparecem se a conta já tem. */
function EscolhaCargos({
  cargos,
  marcados,
  aoMudar,
}: {
  cargos: CargoAcesso[];
  marcados: Set<string>;
  aoMudar: () => void;
}) {
  // A lista é a do momento em que a janela abriu (desmarcar um cargo inativo não o tira da vista).
  const [lista] = useState(() => cargos.filter((c) => c.ativo || marcados.has(c.id)));
  return (
    <div className="acessos-escolha">
      {!lista.length ? <Nota>Nenhum cargo de acesso cadastrado.</Nota> : null}
      {lista.map((c) => (
        <button
          key={c.id}
          className={"compras-chip" + (marcados.has(c.id) ? " ativo" : "")}
          type="button"
          aria-pressed={marcados.has(c.id)}
          title={c.descricao || undefined}
          onClick={() => {
            if (marcados.has(c.id)) marcados.delete(c.id);
            else marcados.add(c.id);
            aoMudar();
          }}
        >
          {c.nome}
        </button>
      ))}
    </div>
  );
}

/** Campo de senha com "Mostrar" (conferir o que foi digitado antes de entregar a senha a alguém), como CicluzAcessos.campoSenha. */
function CampoSenha({
  rotulo,
  autocomplete,
  dica,
  aoMontar,
}: {
  rotulo: string;
  autocomplete: string;
  dica: string;
  aoMontar: (n: HTMLInputElement | null) => void;
}) {
  const [mostrar, setMostrar] = useState(false);
  const [id] = useState(() => "acessos-senha-r" + ++seqSenha);
  return (
    <div className="compras-campo">
      <Icone de={rotulo} />
      <label className="compras-rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <span className="acessos-senha-linha">
        <input
          type={mostrar ? "text" : "password"}
          autoComplete={autocomplete}
          maxLength={128}
          id={id}
          ref={(n) => {
            aoMontar(n);
            valorInicial("")(n);
          }}
        />
        <button
          className="acessos-ver-senha"
          type="button"
          aria-pressed={mostrar}
          aria-label={"Mostrar " + rotulo.toLocaleLowerCase("pt-BR")}
          onClick={() => setMostrar(!mostrar)}
        >
          {mostrar ? "Ocultar" : "Mostrar"}
        </button>
      </span>
      {dica ? <small className="profiles-note">{dica}</small> : null}
    </div>
  );
}
let seqSenha = 0;

/**
 * Os grupos das liberações que o autor pode dar (saúde e dados pessoais): chips com o que vai valer e a linha de onde vem. Lê os ajustes
 * da conta uma vez só para todos os grupos.
 */
function Liberacoes({
  p,
  conta,
  ocultas,
  aoCarregar,
}: {
  p: PropsDaJanela;
  conta: Conta;
  ocultas: boolean;
  aoCarregar: () => void;
}) {
  const { loja } = p;
  const [situacao, setSituacao] = useState<"carregando" | "pronto" | { erro: string }>("carregando");
  const pedido = useRef(false);
  useEffect(() => {
    if (conta.legado || pedido.current) return;
    pedido.current = true;
    p.lerAjustes().then(
      (r) => {
        loja.ajustes.excecoes = r.excecoes || {};
        loja.ajustes.carregado = true;
        setSituacao("pronto");
        aoCarregar();
      },
      (falha) => setSituacao({ erro: p.mensagemErro(falha) }),
    );
  });
  return (
    <>
      {p.libs.map((lib) => (
        <Grupo key={lib.chave} rotulo={lib.titulo} dica={lib.dica} hidden={ocultas}>
          {/* Depois de carregar, só a linha de origem fala (os chips redesenhados não são lidos de novo a cada cargo). */}
          <div className="acessos-saude" aria-live={situacao === "pronto" ? undefined : "polite"}>
            {situacao === "pronto" ? (
              <Liberado lib={lib} p={p} />
            ) : typeof situacao === "object" ? (
              <small className="acessos-alerta" role="status">
                {'Não deu para ler o acesso de "' +
                  lib.titulo +
                  '" (' +
                  situacao.erro +
                  "). Feche e abra a conta de novo."}
              </small>
            ) : (
              <Nota>
                {conta.legado
                  ? "Conta de antes dos cargos: salve os cargos de acesso dela primeiro; depois esta opção aparece aqui."
                  : "Carregando…"}
              </Nota>
            )}
          </div>
        </Grupo>
      ))}
    </>
  );
}

function Liberado({ lib, p }: { lib: Liberacao; p: PropsDaJanela }) {
  const { loja } = p;
  const [, redesenhar] = useReducer((x: number) => x + 1, 0);
  const vale = valeAoSalvar(lib, loja.ajustes, loja.v.cargos, p.cargos);
  const origem = textoDaOrigem(lib, loja.ajustes, loja.v.cargos, p.cargos);
  return (
    <>
      <Chips
        opcoes={[
          ["nao", "Não vê"],
          ["sim", "Vê"],
        ]}
        valor={vale ? "sim" : "nao"}
        aoMudar={(x) => {
          loja.ajustes.escolhas[lib.chave] = x === "sim";
          redesenhar();
        }}
      />
      <small className="profiles-note" aria-live="polite" hidden={!origem}>
        {origem}
      </small>
    </>
  );
}
