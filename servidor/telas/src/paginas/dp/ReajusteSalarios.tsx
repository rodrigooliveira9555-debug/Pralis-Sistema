import { formatarNomeSistema, podeGravarDocumento, podeLerDocumento, ReajusteSalarios as R } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo } from "../../componentes/Campos";
import { Tela } from "../../moldura/Tela";
import { useSessao } from "../../sessao/sessao";
import { HistoricoSalarios } from "./HistoricoSalarios";
import { LinhaCargo, type Cargo } from "./LinhaSalario";

// DES - Atualização Salários Dissídio Coletivo (Gestão de Pessoas, bloco 03c). Pedido do Rodrigo (conversa de 03/12/2026, §12):
// tela única, informa a vigência, preenche cargo por cargo e o Enter confirma e pula para o próximo. Fica onde a tela antiga
// ficava: DES › Cadastros Geral Colaboradores. Grava no documento de salários (fonte única; o site lê o salário vigente dele).

type Documento = { chave: string; valor: string; versao: number };
type Dados = { cargos: Cargo[]; bruto: unknown[]; historico: R.AtualizacaoSalarial[]; versao: number };
type Estado =
  | { situacao: "carregando" }
  | { situacao: "pronta"; dados: Dados }
  | { situacao: "erro"; mensagem: string; semAcesso: boolean };

const hojeLocal = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};

async function carregarDados(): Promise<Dados> {
  const [{ cargos }, { documentos }] = await Promise.all([
    chamarApi<{ cargos: Cargo[] }>("/cargos"),
    chamarApi<{ documentos: Documento[] }>(`/documentos?chaves=${R.CHAVE_SALARIOS}`),
  ]);
  const doc = documentos.find((d) => d.chave === R.CHAVE_SALARIOS);
  // Grava por cima do documento inteiro: os itens que a conta ignora (fora do formato) são mantidos como estão.
  const bruto: unknown = doc ? JSON.parse(doc.valor) : [];
  if (!Array.isArray(bruto))
    throw new Error("O documento de salários está fora do formato. Avise o suporte antes de gravar.");
  return {
    cargos: cargos.map((c) => ({ ...c, nome: formatarNomeSistema(c.nome) })),
    bruto,
    historico: R.lerHistorico(doc?.valor),
    versao: doc?.versao ?? 0,
  };
}

export function ReajusteSalariosTela() {
  const perfil = useSessao();
  const podeLer = podeLerDocumento(perfil, R.CHAVE_SALARIOS);
  const podeGravar = podeGravarDocumento(perfil, R.CHAVE_SALARIOS);
  const hoje = useMemo(hojeLocal, []);
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [inicio, setInicio] = useState("");
  const [observacao, setObservacao] = useState("");
  const [percentual, setPercentual] = useState("");
  const [valores, setValores] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [errosPorCargo, setErrosPorCargo] = useState<Record<string, string>>({});
  const [confirmando, setConfirmando] = useState<R.AtualizacaoSalarial | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [feito, setFeito] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [ordemAZ, setOrdemAZ] = useState(false);
  const campos = useRef<Array<HTMLInputElement | null>>([]);
  const salvarRef = useRef<HTMLButtonElement | null>(null);

  const carregar = useCallback(async () => {
    if (!podeLer) {
      setEstado({ situacao: "erro", mensagem: "", semAcesso: true });
      return;
    }
    try {
      setEstado({ situacao: "pronta", dados: await carregarDados() });
    } catch (e) {
      setEstado({
        situacao: "erro",
        mensagem: e instanceof Error ? e.message : "Não foi possível falar com o servidor.",
        semAcesso: e instanceof ErroApi && e.status === 403,
      });
    }
  }, [podeLer]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const dados = estado.situacao === "pronta" ? estado.dados : null;
  const dataVigente = /^\d{4}-\d{2}-\d{2}$/.test(inicio) ? inicio : hoje;
  const avisosData = dados ? R.avisosDaData(inicio, hoje, dados.historico) : [];
  // Busca e A–Z vieram da tela antiga (header-normalize.js). Enter segue a ordem que está na tela.
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    const lista = (dados?.cargos ?? []).filter(
      (c) => !termo || `${c.nome} ${c.cbo ?? ""}`.toLocaleLowerCase("pt-BR").includes(termo),
    );
    return ordemAZ
      ? [...lista].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base", numeric: true }))
      : lista;
  }, [dados, busca, ordemAZ]);

  const mudarValor = (chave: string, texto: string) => {
    setValores((v) => ({ ...v, [chave]: texto }));
    setConfirmando(null);
    setErrosPorCargo((erros) => {
      const resto = { ...erros };
      delete resto[chave];
      return resto;
    });
  };

  // Enter confirma o valor e pula para o próximo cargo; no último, vai para "Salvar atualização".
  const aoTeclar = (indice: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    (campos.current[indice + 1] ?? salvarRef.current)?.focus();
  };

  function preencherPercentual() {
    if (!dados) return;
    const centesimos = R.lerPercentual(percentual);
    if (centesimos === null) {
      setErro("Percentual inválido: use de 0,01 a 100 (ex.: 5,5).");
      return;
    }
    setErro(null);
    const novos = { ...valores };
    for (const c of dados.cargos) {
      const vigente = R.salarioVigente(dados.historico, c.chave, c.nome, dataVigente);
      if (vigente && !novos[c.chave]?.trim())
        novos[c.chave] = R.formatarCentavos(R.aplicarPercentual(vigente.centavos, centesimos));
    }
    setValores(novos);
    setConfirmando(null);
  }

  function conferir() {
    if (!dados) return;
    setFeito(null);
    const r = R.validarReajuste({
      inicio,
      hoje,
      observacao,
      historico: dados.historico,
      linhas: dados.cargos.map((c) => ({ chave: c.chave, nome: c.nome, texto: valores[c.chave] ?? "" })),
    });
    if (!r.ok) {
      setErro(r.erro);
      setErrosPorCargo(r.errosPorCargo);
      setConfirmando(null);
      return;
    }
    setErro(null);
    setErrosPorCargo({});
    setConfirmando(r.atualizacao);
  }

  async function gravar() {
    if (!dados || !confirmando) return;
    setOcupado(true);
    try {
      const valor = JSON.stringify([...dados.bruto, confirmando]);
      await chamarApi("/documentos", {
        metodo: "PUT",
        corpo: { itens: [{ chave: R.CHAVE_SALARIOS, valor, versaoBase: dados.versao }] },
      });
      const n = confirmando.values.length;
      setFeito(`Atualização de ${R.dataBr(confirmando.start)} gravada: ${n} ${n === 1 ? "cargo" : "cargos"}.`);
      setValores({});
      setInicio("");
      setObservacao("");
      setPercentual("");
      setConfirmando(null);
      await carregar();
    } catch (e) {
      setConfirmando(null);
      setErro(
        e instanceof ErroApi && e.status === 409
          ? "Outro aparelho gravou salários agora. Toque em Recarregar e confira antes de gravar de novo."
          : e instanceof Error
            ? e.message
            : "Não foi possível gravar. Tente de novo.",
      );
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela
      origem="despesas"
      titulo="DES - Atualização Salários Dissídio Coletivo"
      subtitulo="Nova tabela de salários por cargo, com início de vigência"
    >
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <p>
            {estado.semAcesso
              ? 'Você não tem acesso aos salários. Peça a permissão "Editar cargos e salários do DP" ao administrador.'
              : `${estado.mensagem} Confira a internet e tente de novo.`}
          </p>
          {estado.semAcesso ? null : (
            <button type="button" className="botao" onClick={() => void carregar()}>
              Tentar de novo
            </button>
          )}
        </div>
      ) : (
        <div className="bloco">
          {podeGravar ? (
            <section aria-labelledby="reajuste-vigencia">
              <h2 id="reajuste-vigencia" className="secao-titulo">
                Vigência
              </h2>
              <div className="campo-linha">
                <Campo rotulo="Início da vigência" dica="Data em que a nova tabela começa a valer">
                  {(p) => (
                    <input
                      {...p}
                      type="date"
                      value={inicio}
                      onChange={(e) => (setInicio(e.target.value), setConfirmando(null))}
                    />
                  )}
                </Campo>
                <Campo rotulo="Motivo (opcional)" dica="Ex.: convenção coletiva 2027">
                  {(p) => (
                    <input {...p} maxLength={120} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                  )}
                </Campo>
              </div>
              {avisosData.map((a) => (
                <p key={a} className="aviso aviso-alerta" role="status">
                  {a}
                </p>
              ))}
              <div className="campo-linha">
                <Campo
                  rotulo="Percentual (opcional)"
                  dica="Preenche os cargos vazios: salário atual × percentual, em centavos"
                >
                  {(p) => (
                    <input
                      {...p}
                      inputMode="decimal"
                      placeholder="5,5"
                      value={percentual}
                      onChange={(e) => setPercentual(e.target.value)}
                    />
                  )}
                </Campo>
                <button type="button" className="botao" onClick={preencherPercentual}>
                  Preencher vazios
                </button>
              </div>
            </section>
          ) : (
            <p className="aviso aviso-alerta">
              Você só vê os salários. Para lançar uma atualização, peça a permissão de editar.
            </p>
          )}

          <section aria-labelledby="reajuste-cargos">
            <h2 id="reajuste-cargos" className="secao-titulo">
              Novo salário por cargo
            </h2>
            <p className="texto-suave">
              Cargo em branco continua com o salário de antes. Enter confirma e vai para o próximo cargo.
            </p>
            <div className="campo-linha">
              <Campo rotulo="Buscar cargo" dica="O valor digitado fica guardado mesmo com o cargo escondido">
                {(p) => <input {...p} type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />}
              </Campo>
              <button type="button" className="botao" aria-pressed={ordemAZ} onClick={() => setOrdemAZ((o) => !o)}>
                {ordemAZ ? "Ordem do cadastro" : "Ordenar A–Z"}
              </button>
            </div>
            {visiveis.length === 0 ? <p className="texto-suave">Nenhum cargo com "{busca.trim()}".</p> : null}
            <ul className="lista" aria-label="Novo salário por cargo">
              {visiveis.map((c, i) => (
                <LinhaCargo
                  key={c.chave}
                  cargo={c}
                  vigente={R.salarioVigente(estado.dados.historico, c.chave, c.nome, dataVigente)}
                  texto={valores[c.chave] ?? ""}
                  aviso={errosPorCargo[c.chave]}
                  editavel={podeGravar}
                  aoMudar={(t) => mudarValor(c.chave, t)}
                  aoTeclar={aoTeclar(i)}
                  campo={(el) => {
                    campos.current[i] = el;
                  }}
                />
              ))}
            </ul>
          </section>

          {erro ? (
            <div className="aviso aviso-erro" role="alert">
              <p>{erro}</p>
              {erro.startsWith("Outro aparelho") ? (
                <button type="button" className="botao" onClick={() => (setErro(null), void carregar())}>
                  Recarregar
                </button>
              ) : null}
            </div>
          ) : null}
          {feito ? (
            <p className="aviso aviso-ok" role="status">
              {feito}
            </p>
          ) : null}

          {podeGravar ? (
            confirmando ? (
              <div
                className="aviso aviso-alerta reajuste-confirmar"
                role="alertdialog"
                aria-labelledby="reajuste-pergunta"
              >
                <p id="reajuste-pergunta">
                  Gravar {confirmando.values.length} {confirmando.values.length === 1 ? "cargo" : "cargos"} a partir de{" "}
                  {R.dataBr(confirmando.start)}? Depois de gravada, a atualização não muda.
                </p>
                <div className="item-acoes">
                  <button type="button" className="botao" onClick={() => setConfirmando(null)}>
                    Voltar
                  </button>
                  <button type="button" className="botao botao-cheio" disabled={ocupado} onClick={() => void gravar()}>
                    {ocupado ? "Gravando…" : "Sim, gravar"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="item-acoes reajuste-acoes">
                <button ref={salvarRef} type="button" className="botao botao-cheio" onClick={conferir}>
                  Salvar atualização
                </button>
              </div>
            )
          ) : null}

          <HistoricoSalarios historico={estado.dados.historico} />
        </div>
      )}
    </Tela>
  );
}
