import { PatrimonioDominio as PD, PatrimonioFicha as PF } from "@cicluz/shared";
import { useEffect, useMemo, useState } from "react";
import { EscolhaNaArvore } from "../../componentes/Arvore";
import { Campo } from "../../componentes/Campos";
import { Secao } from "../produto/Partes";
import { Bloco, CampoArea, CampoData, CampoLista, CampoTexto } from "./campos";
import type { Movimentacao } from "./estado";
import type { Ctx } from "./FormBem";

// Bloco 6 do cadastro do bem (P-65): localização, responsáveis e movimentações.

const nomeDe = (lista: readonly PD.Opcao[], id: unknown) => lista.find(([x]) => x === id)?.[1] ?? "";
const mascaraCnpj = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 12), d.slice(12, 14)].reduce(
    (acc, parte, i) => (parte ? acc + ["", ".", ".", "/", "-"][i] + parte : acc),
    "",
  );
};

export function BlocoLocal(ctx: Ctx) {
  const { r, mudar, d, hoje } = ctx;
  const l = (k: string) => r.loc[k] ?? "";
  const mudarLoc = (k: string, v: string) => mudar({ loc: { ...r.loc, [k]: v } });
  const resp = (k: string) => r.resp[k] ?? "";
  const mudarResp = (k: string, v: string) => mudar({ resp: { ...r.resp, [k]: v } });
  const noLocal = d.nos.find((n) => n.id === r.localId);
  // Os colaboradores ATIVOS ligados ao local escolhido e aos locais dentro dele (pelo posto de cada um).
  const ligados = useMemo(() => {
    const no = d.nos.find((n) => n.id === r.localId);
    const dentro = new Set(
      no ? d.nos.filter((n) => no.caminho.every((p, i) => n.caminho[i] === p)).map((n) => n.id) : [],
    );
    return (d.colaboradores ?? [])
      .filter((c) => c.ativo && dentro.has(c.localId))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [d.nos, d.colaboradores, r.localId]);
  const idsLigados = new Set(ligados.map((c) => c.id));
  const selecionados = new Set(r.responsaveis.map((x) => x.colaboradorId));
  const nomesSelecionados = r.responsaveis.map((x) => x.nome).join(", ");

  // Ninguém mexeu na escolha: todos os ligados ao local vêm marcados (como o site).
  useEffect(() => {
    if (r.respTocado || !ligados.length) return;
    if (r.responsaveis.map((x) => x.colaboradorId).join(",") !== ligados.map((c) => c.id).join(","))
      mudar({ responsaveis: ligados.map((c) => ({ colaboradorId: c.id, nome: c.nome, cargo: c.cargo })) });
  }, [ligados, r.respTocado, r.responsaveis, mudar]);

  function marcar(id: string, nome: string, cargo: string, sim: boolean) {
    const lista = sim
      ? [...r.responsaveis.filter((x) => x.colaboradorId !== id), { colaboradorId: id, nome, cargo }]
      : r.responsaveis.filter((x) => x.colaboradorId !== id);
    mudar({
      responsaveis: lista,
      respTocado: true,
      resp: { ...r.resp, nome: lista.map((x) => x.nome).join(", "), cargo: r.resp["cargo"] || lista[0]?.cargo || "" },
    });
  }
  const linhas = [
    ...ligados.map((c) => ({ id: c.id, nome: c.nome, cargo: c.cargo, fora: false })),
    ...r.responsaveis
      .filter((x) => !idsLigados.has(x.colaboradorId))
      .map((x) => ({ id: x.colaboradorId, nome: x.nome, cargo: x.cargo, fora: true })),
  ];

  const [mov, setMov] = useState<null | {
    tipo: string;
    data: string;
    origem: string;
    destino: string;
    responsavel: string;
    motivo: string;
    obs: string;
    erro: string;
  }>(null);
  const resumoLocal = () =>
    [
      l("empresa").trim(),
      l("unidade").trim(),
      noLocal ? noLocal.caminho.join(" › ") : "",
      l("ambiente").trim(),
      l("sala").trim(),
    ]
      .filter(Boolean)
      .join(" · ");
  function registrar() {
    if (!mov) return;
    const ultima = r.movs.length ? (r.movs[r.movs.length - 1]?.data ?? "") : "";
    const erro = !mov.tipo
      ? "Escolha o tipo da movimentação."
      : !PD.dataValida(mov.data)
        ? "Informe a data da movimentação."
        : mov.data > hoje
          ? "A data da movimentação não pode ser futura."
          : ultima && mov.data < ultima
            ? `A movimentação não pode ser anterior à última registrada (${PF.dataBR(ultima)}).`
            : "";
    if (erro) {
      setMov({ ...mov, erro });
      return;
    }
    const nova: Movimentacao = {
      id: `mov-${crypto.randomUUID()}`,
      tipo: mov.tipo,
      data: mov.data,
      origem: mov.origem.trim(),
      destino: mov.destino.trim(),
      responsavel: mov.responsavel.trim(),
      motivo: mov.motivo.trim(),
      obs: mov.obs.trim(),
      nova: true,
    };
    mudar({ movs: [...r.movs, nova] });
    setMov(null);
  }

  return (
    <Bloco
      titulo="6. Localização e responsável"
      chave="Informar localização e responsável?"
      ligado={r.chLocal}
      aoMudar={(v) => mudar({ chLocal: v })}
    >
      <Secao titulo="Localização">
        <CampoTexto
          rotulo="Empresa proprietária"
          dica="Preenchida com a empresa atual."
          valor={l("empresa")}
          aoMudar={(v) => mudarLoc("empresa", v)}
        />
        <CampoTexto
          rotulo="CNPJ da empresa"
          max={18}
          placeholder="00.000.000/0000-00"
          valor={l("cnpj")}
          aoMudar={(v) => mudarLoc("cnpj", mascaraCnpj(v))}
        />
        <CampoTexto rotulo="Unidade ou filial" valor={l("unidade")} aoMudar={(v) => mudarLoc("unidade", v)} />
        <CampoTexto
          rotulo="Estabelecimento"
          valor={l("estabelecimento")}
          aoMudar={(v) => mudarLoc("estabelecimento", v)}
        />
        <Campo
          rotulo="Local do patrimônio (Área › Setor › Subsetor)"
          dica={
            d.nos.length
              ? "Da árvore de Gestão de Pessoas › Cadastros › DES - Área / Setor."
              : "Cadastre a árvore em Gestão de Pessoas › Cadastros › DES - Área / Setor."
          }
        >
          {() => (
            <EscolhaNaArvore
              rotulo="Local do patrimônio"
              titulo="Local do patrimônio"
              nos={d.nos}
              valor={r.localId}
              vazio="Selecione o local"
              semNos="Nenhum local cadastrado na árvore de áreas e setores."
              aoEscolher={(v) => mudar({ localId: v, ...(r.respTocado ? {} : { responsaveis: [] }) })}
            />
          )}
        </Campo>
        <CampoTexto rotulo="Departamento" valor={l("departamento")} aoMudar={(v) => mudarLoc("departamento", v)} />
        <CampoTexto rotulo="Ambiente" valor={l("ambiente")} aoMudar={(v) => mudarLoc("ambiente", v)} />
        <CampoTexto rotulo="Sala" max={60} valor={l("sala")} aoMudar={(v) => mudarLoc("sala", v)} />
        <CampoTexto rotulo="Andar" max={40} valor={l("andar")} aoMudar={(v) => mudarLoc("andar", v)} />
        <CampoTexto
          rotulo="Localização detalhada"
          max={200}
          placeholder="Ex.: ao lado do balcão de atendimento"
          valor={l("detalhe")}
          aoMudar={(v) => mudarLoc("detalhe", v)}
        />
      </Secao>
      <Secao titulo="Responsável pelo patrimônio">
        <div className="campo" role="group" aria-label="Responsáveis pelo patrimônio">
          <span className="rotulo">Responsáveis pelo patrimônio (colaboradores do local)</span>
          {d.colaboradores == null ? (
            <p className="texto-suave">Sem acesso à lista de colaboradores: o responsável pode ser digitado abaixo.</p>
          ) : null}
          {linhas.map((p) => (
            <label key={p.id} className="marcar">
              <input
                type="checkbox"
                aria-label={`Responsável: ${p.nome}`}
                checked={selecionados.has(p.id)}
                onChange={(e) => marcar(p.id, p.nome, p.cargo, e.target.checked)}
              />
              <span>
                {p.nome}
                {p.cargo ? " — " + p.cargo : ""}
                {p.fora ? " (fora deste local)" : ""}
              </span>
            </label>
          ))}
          <p className="texto-suave" role="status">
            {!r.localId
              ? "Escolha o local para ver os colaboradores vinculados a ele."
              : ligados.length
                ? ligados.length === 1
                  ? "1 colaborador vinculado a este local."
                  : `${ligados.length} colaboradores vinculados a este local.`
                : "Nenhum colaborador está vinculado a este local. Vincule pelo posto do colaborador ou adicione um colaborador abaixo."}
          </p>
          {d.colaboradores?.length ? (
            <select
              aria-label="Adicionar outro colaborador"
              value=""
              onChange={(e) => {
                const c = d.colaboradores?.find((x) => x.id === e.target.value);
                if (c) marcar(c.id, c.nome, c.cargo, true);
              }}
            >
              <option value="">Adicionar outro colaborador</option>
              {d.colaboradores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                  {c.ativo ? "" : " (inativo)"}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <CampoTexto
          rotulo="Responsável atual"
          placeholder="Se não for colaborador, digite o nome"
          somenteLer={r.responsaveis.length > 0}
          valor={r.responsaveis.length ? nomesSelecionados : resp("nome")}
          aoMudar={(v) => mudarResp("nome", v)}
        />
        <CampoTexto rotulo="Cargo ou função" max={80} valor={resp("cargo")} aoMudar={(v) => mudarResp("cargo", v)} />
        <CampoTexto
          rotulo="Departamento do responsável"
          valor={resp("departamento")}
          aoMudar={(v) => mudarResp("departamento", v)}
        />
        <CampoData
          rotulo="Data de atribuição"
          valor={resp("dataAtribuicao")}
          aoMudar={(v) => mudarResp("dataAtribuicao", v)}
        />
        <CampoLista
          rotulo="Tipo de responsabilidade"
          valor={resp("tipo")}
          vazio="Tipo de responsabilidade"
          opcoes={PD.TIPOS_RESPONSABILIDADE}
          aoMudar={(v) => mudarResp("tipo", v)}
        />
      </Secao>
      <Secao
        titulo="Movimentações"
        sub="Transferências, empréstimos e envios para manutenção, em ordem. A localização anterior nunca é apagada."
      >
        {r.movs.length ? (
          <ul className="lista" aria-label="Movimentações">
            {r.movs.map((m) => (
              <li key={m.id} className="item">
                <div className="item-principal">
                  <strong>
                    {PF.dataBR(m.data)} — {nomeDe(PD.TIPOS_MOVIMENTACAO, m.tipo)}
                  </strong>
                  <small>
                    {[m.origem && "de " + m.origem, m.destino && "para " + m.destino, m.responsavel, m.motivo]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
                {m.nova ? (
                  <div className="item-acoes">
                    <button
                      type="button"
                      className="botao"
                      aria-label="Remover movimentação (ainda não salva)"
                      onClick={() => mudar({ movs: r.movs.filter((x) => x.id !== m.id) })}
                    >
                      Remover
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="texto-suave">Nenhuma movimentação registrada.</p>
        )}
        {mov ? (
          <div className="bloco-bem-item" role="group" aria-label="Registrar movimentação">
            <strong>Registrar movimentação</strong>
            {mov.erro ? (
              <p className="aviso aviso-erro" role="alert">
                {mov.erro}
              </p>
            ) : null}
            <CampoLista
              rotulo="Tipo *"
              valor={mov.tipo}
              vazio="Selecione"
              opcoes={PD.TIPOS_MOVIMENTACAO}
              aoMudar={(v) => setMov({ ...mov, tipo: v })}
            />
            <CampoData rotulo="Data *" max={hoje} valor={mov.data} aoMudar={(v) => setMov({ ...mov, data: v })} />
            <CampoTexto
              rotulo="Origem"
              dica="Preenchida com a localização atual; ela continua guardada."
              valor={mov.origem}
              aoMudar={(v) => setMov({ ...mov, origem: v })}
            />
            <CampoTexto
              rotulo="Destino"
              placeholder="Para onde vai"
              valor={mov.destino}
              aoMudar={(v) => setMov({ ...mov, destino: v })}
            />
            <CampoTexto
              rotulo="Responsável"
              valor={mov.responsavel}
              aoMudar={(v) => setMov({ ...mov, responsavel: v })}
            />
            <CampoTexto rotulo="Motivo" max={200} valor={mov.motivo} aoMudar={(v) => setMov({ ...mov, motivo: v })} />
            <CampoArea rotulo="Observação" valor={mov.obs} aoMudar={(v) => setMov({ ...mov, obs: v })} />
            <div className="botoes">
              <button type="button" className="botao" onClick={() => setMov(null)}>
                Cancelar
              </button>
              <button type="button" className="botao botao-cheio" onClick={registrar}>
                Registrar
              </button>
            </div>
          </div>
        ) : (
          <div className="botoes">
            <button
              type="button"
              className="botao"
              onClick={() =>
                setMov({
                  tipo: "",
                  data: hoje,
                  origem: resumoLocal(),
                  destino: "",
                  responsavel: r.responsaveis.length ? nomesSelecionados : resp("nome"),
                  motivo: "",
                  obs: "",
                  erro: "",
                })
              }
            >
              Registrar movimentação
            </button>
          </div>
        )}
      </Secao>
    </Bloco>
  );
}
