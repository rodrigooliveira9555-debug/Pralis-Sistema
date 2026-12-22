import { AgendaExibicao as E, AgendaRegras as R } from "@cicluz/shared";
import { useState } from "react";
import { EscolhaNaArvore } from "../../componentes/Arvore";
import { CampoData } from "../../ds/Etapas";
import { CampoHora } from "../../ds/Hora";
import { CampoTexto, Desenho, ICONE, Linha, LinhaChave, Nota, Quadro } from "../../ds/Pecas";
import { JanelaAtividades, LinhasInteracao, OPCOES_HORA_FORA } from "./Atividades";
import { PainelAvaliacao, type Avaliar } from "./Avaliacao";
import { NOS_DAS_TELAS, tituloDaTela, useCadastros } from "./cadastros";
import { JanelaArquivos, type Conversa } from "./Conversa";
import { formularioDe, useAgendaAberta, type Formulario, type Item } from "./dados";
import { SeletorDeLugar } from "./Lugar";
import { CampoNumero, JanelaAcao, Leva, LinhaBotao, LinhaPilulas, Pilulas, Selecao, TRACO } from "./pecas";

// Editor do compromisso em React (parte A2, 22/12/2026; era editar() de dist/agenda/telas.js), com os mesmos campos e regras: a tela e a
// área primeiro (P-58), quando e a repetição, fora do expediente, organização, pessoas, atividades, local, conversa, avaliação e excluir.
// Só leitura para quem não edita, sem internet e na cópia de uma rotina da área (quem muda é o modelo).

export function Editor(p: {
  item: Item | null;
  base: Formulario;
  naoLidas: number;
  aoFechar: () => void;
  aoAvisar: (texto: string) => void;
  aoConversar: (c: Conversa) => void;
  aoAvaliar: (p: Avaliar) => void;
}) {
  const a = useAgendaAberta();
  const cadastros = useCadastros();
  const atual = p.item;
  const [f, setF] = useState<Formulario>(() => (atual ? formularioDe(atual) : p.base));
  // O item chega sempre atual (a nota registrada aparece na hora); salvar usa a versão de quando abriu: se outra pessoa mudou nesse meio
  // tempo, o servidor avisa em vez de a gravação passar por cima.
  const [versaoAoAbrir] = useState(atual?.versao ?? 0);
  const [janela, setJanela] = useState<"" | "pessoas" | "atividades" | "local" | "arquivos" | "excluir">("");
  const mudar = (m: Partial<Formulario>) => setF((x) => ({ ...x, ...m }));
  const ac = atual?.acesso ?? { gestor: true, editar: true, concluir: true, excluir: true };
  const copia = Boolean(atual?.rotinaModeloId);
  const soLeitura = !ac.editar || a.somenteLeitura || copia;
  const gestorId = atual?.criadoPor ?? a.usuarioId;
  const podeRotina = a.podeMarcarRotina && !copia && !atual?.origemId;
  const responsaveis = f.pessoas.filter((x) => x.responsavel).map((x) => a.nomePessoa(x.id));
  const feitas = f.subtarefas.filter((s) => s.concluida).length;
  const listas = a.listas.filter((l) => l.membro || l.podeGerir || l.id === f.listaId);
  // Já há avaliação registrada: o tipo não muda.
  const travaAvaliacao = !ac.gestor || Boolean(atual?.avaliacao.notas.length);

  async function salvar(): Promise<string> {
    const r = await a.salvar(atual ? { ...atual, versao: versaoAoAbrir } : null, f);
    if (r.erro) return r.erro;
    p.aoAvisar(atual ? "Compromisso salvo." : "Compromisso criado.");
    return "";
  }
  return (
    <JanelaAcao
      titulo={!atual ? "Novo compromisso" : soLeitura ? "Compromisso" : "Editar compromisso"}
      subtitulo={
        copia
          ? "Sua cópia da rotina da área: você conclui aqui; mudar é no modelo, com o gestor."
          : soLeitura
            ? "Você pode ver" + (ac.concluir ? " e concluir" : "") + " este compromisso; editar é com o gestor."
            : undefined
      }
      fazer={soLeitura ? undefined : atual ? "Salvar compromisso" : "Criar compromisso"}
      aoFechar={p.aoFechar}
      aoFazer={salvar}
    >
      <fieldset className="ag-travavel" disabled={soLeitura}>
        <Quadro titulo="Tela e área">
          <Linha icone={TRACO.tela} rotulo="Tela">
            <EscolhaNaArvore
              rotulo="Tela"
              titulo="Tela do compromisso"
              nos={NOS_DAS_TELAS}
              valor={f.vinculoTela}
              vazio="Nenhuma"
              textoDoValor={
                f.vinculoTela ? tituloDaTela(f.vinculoTela) || f.vinculoTitulo || "Tela do sistema" : undefined
              }
              limpar
              // Tarefa criada pela própria tela não troca de tela.
              desabilitado={soLeitura || Boolean(atual?.vinculoRef)}
              aoEscolher={(v) => mudar({ vinculoTela: v, vinculoTitulo: v ? tituloDaTela(v).slice(0, 120) : "" })}
            />
          </Linha>
          <Linha icone={TRACO.local[0] ?? ""} rotulo="Área">
            <EscolhaNaArvore
              rotulo="Área"
              titulo="Área / Setor"
              nos={cadastros.areas}
              valor={f.areaId}
              vazio="Nenhuma"
              textoDoValor={
                f.areaId && !cadastros.areas.some((n) => n.id === f.areaId) ? "Área não encontrada" : undefined
              }
              limpar
              desabilitado={soLeitura}
              semNos="Nenhuma área em DES - Área / Setor."
              aoEscolher={(v) => mudar({ areaId: v })}
            />
          </Linha>
          {podeRotina || f.rotinaArea ? (
            <LinhaChave
              icone={TRACO.repetir}
              rotulo="Rotina da área"
              ligada={f.rotinaArea}
              aoMudar={(v) => podeRotina && mudar({ rotinaArea: v })}
            />
          ) : null}
          {f.rotinaArea && cadastros.cargos.length ? (
            <LinhaPilulas
              icone={ICONE.pessoa}
              titulo="Cargos"
              rotulo="Cargos da rotina"
              opcoes={cadastros.cargos.map((c) => ({ id: c.id, texto: c.nome }))}
              marcadas={f.rotinaCargoIds}
              desabilitado={!podeRotina}
              aoTocar={(id) =>
                mudar({
                  rotinaCargoIds: f.rotinaCargoIds.includes(id)
                    ? f.rotinaCargoIds.filter((x) => x !== id)
                    : [...f.rotinaCargoIds, id],
                })
              }
            />
          ) : null}
        </Quadro>
      </fieldset>
      <Nota>
        {f.rotinaArea
          ? "Cada pessoa da área e das subáreas" +
            (f.rotinaCargoIds.length ? " com um dos cargos marcados" : " (nenhum cargo marcado = todos)") +
            " recebe a sua cópia e conclui a dela; este é o modelo e não se conclui." +
            (atual?.rotinaArea
              ? " Hoje: " + atual.rotinaPessoas + (atual.rotinaPessoas === 1 ? " pessoa." : " pessoas.")
              : "")
          : atual?.vinculoRef
            ? "Criada pela própria tela: conclui sozinha quando o que ela pede é feito."
            : f.vinculoTela
              ? "As ações que contam ficam em cada atividade (Atividades › seta). Ao abrir a tela no dia, aparece o aviso."
              : "Escolha a tela em que a tarefa é feita. A área liga o compromisso ao DES - Área / Setor."}
      </Nota>
      {atual?.vinculoTela ? (
        <a className="ag-abrir-tela" href={"/index.html" + atual.vinculoTela}>
          Abrir a tela{atual.vinculoTitulo ? ": " + atual.vinculoTitulo : ""}
        </a>
      ) : null}
      <fieldset className="ag-travavel" disabled={soLeitura}>
        <Quadro titulo="O quê">
          <CampoTexto
            icone={TRACO.lista}
            rotulo="Título"
            obrigatorio
            exemplo="Ex.: Conferir o estoque"
            maximo={200}
            valor={f.titulo}
            aoMudar={(v) => mudar({ titulo: v })}
          />
          <CampoTexto
            icone={ICONE.documento}
            rotulo="Notas"
            exemplo="Opcional"
            maximo={2000}
            valor={f.notas}
            aoMudar={(v) => mudar({ notas: v })}
          />
          <CampoTexto
            icone={TRACO.link}
            rotulo="Endereço na internet"
            exemplo="https://"
            maximo={500}
            valor={f.url}
            aoMudar={(v) => mudar({ url: v })}
          />
        </Quadro>
        <Quadro titulo="Quando">
          <CampoData rotulo="Data" valor={f.data} aoMudar={(v) => mudar({ data: v })} />
          <CampoHora rotulo="Início" valor={f.hora} aoMudar={(v) => mudar({ hora: v })} />
          <CampoHora rotulo="Término" valor={f.horaFim} aoMudar={(v) => mudar({ horaFim: v })} />
          <Selecao
            icone={TRACO.sino}
            rotulo="Alerta"
            opcoes={E.ALERTAS as unknown as readonly (readonly [string, string])[]}
            valor={f.alerta === null ? "" : String(f.alerta)}
            aoMudar={(v) => mudar({ alerta: v === "" ? null : Number(v) })}
          />
          <LinhasRepeticao valor={f.repeticao} aoMudar={(v) => mudar({ repeticao: v })} />
        </Quadro>
      </fieldset>
      {f.repeticao ? (
        <p className="ds-nota" role="status">
          Repete: {E.resumoRepeticao(f.repeticao)}
        </p>
      ) : null}
      <fieldset className="ag-travavel" disabled={soLeitura}>
        <Quadro titulo="Fora do expediente">
          <LinhasInteracao valor={f} vazio="Segue a configuração da pessoa" aoMudar={mudar} />
          <Selecao
            icone={ICONE.relogio}
            rotulo="Hora fora do expediente"
            vazio="Não definida"
            opcoes={OPCOES_HORA_FORA}
            valor={f.horaForaTipo}
            aoMudar={(v) => mudar({ horaForaTipo: v })}
          />
        </Quadro>
      </fieldset>
      <Nota>
        Se pode concluir e conversar fora do expediente (e até quanto tempo), e como conta essa hora. As atividades
        seguem estas escolhas, a não ser que tenham as suas. A hora é só registro: aparece no Desempenho e não vai para
        a folha.
      </Nota>
      <fieldset className="ag-travavel" disabled={soLeitura}>
        <Quadro titulo="Organização">
          <Selecao
            icone={TRACO.lista}
            rotulo="Lista"
            opcoes={listas.map((l) => [l.id, l.nome])}
            valor={f.listaId}
            aoMudar={(v) => mudar({ listaId: v })}
          />
          {a.colunas.length ? (
            <Selecao
              icone={ICONE.pasta}
              rotulo="Coluna do Kanban"
              opcoes={a.colunas.map((c) => [c.id, c.nome])}
              valor={a.colunas.some((c) => c.id === f.colunaId) ? f.colunaId : (a.colunas[0]?.id ?? "")}
              aoMudar={(v) => mudar({ colunaId: v })}
            />
          ) : null}
          <Selecao
            icone={TRACO.bandeira}
            rotulo="Prioridade"
            opcoes={R.PRIORIDADES as readonly (readonly [string, string])[]}
            valor={f.prioridade}
            aoMudar={(v) => mudar({ prioridade: v })}
          />
          <CampoTexto
            icone={TRACO.numero}
            rotulo="Etiquetas"
            exemplo="Ex.: Loja, Estoque"
            valor={f.etiquetas}
            aoMudar={(v) => mudar({ etiquetas: v })}
          />
          <LinhaChave
            icone={TRACO.bandeira}
            rotulo="Sinalizar"
            ligada={f.sinalizado}
            aoMudar={(v) => mudar({ sinalizado: v })}
          />
        </Quadro>
      </fieldset>
      <Quadro titulo="Detalhes">
        <Leva
          icone={ICONE.pessoa}
          rotulo="Pessoas"
          resumo={
            responsaveis.length
              ? responsaveis.join(", ")
              : f.pessoas.length
                ? f.pessoas.length + (f.pessoas.length === 1 ? " pessoa" : " pessoas")
                : "Só o gestor"
          }
          aoTocar={() => setJanela("pessoas")}
        />
        <Leva
          icone={ICONE.check}
          rotulo="Atividades"
          resumo={f.subtarefas.length ? feitas + " de " + f.subtarefas.length + " feitas" : "Nenhuma"}
          aoTocar={() => setJanela("atividades")}
        />
        <Leva
          icone={TRACO.local[0] ?? ""}
          rotulo="Local"
          resumo={f.local || (f.localizacao?.lat !== undefined ? "No mapa" : "Nenhum")}
          aoTocar={() => setJanela("local")}
        />
      </Quadro>
      {atual ? (
        <Quadro titulo="Conversa">
          <Leva
            icone={TRACO.chat}
            rotulo="Mensagens"
            resumo={p.naoLidas ? p.naoLidas + (p.naoLidas > 1 ? " novas" : " nova") : "Abrir o chat"}
            aoTocar={() => p.aoConversar({ item: atual })}
          />
          <Leva
            icone={ICONE.documento}
            rotulo="Arquivos e evidências"
            resumo="Ver"
            aoTocar={() => setJanela("arquivos")}
          />
        </Quadro>
      ) : null}
      <Quadro titulo="Avaliação">
        <Selecao
          icone={TRACO.estrela}
          rotulo="Tipo de avaliação"
          opcoes={R.TIPOS_AVALIACAO as unknown as readonly (readonly [string, string])[]}
          valor={f.avaliacaoTipo}
          desabilitado={soLeitura || travaAvaliacao}
          aoMudar={(v) => mudar({ avaliacaoTipo: v })}
        />
      </Quadro>
      <Nota>
        {travaAvaliacao && ac.gestor
          ? "Já há avaliação registrada: o tipo não muda."
          : "Depois de concluído, o gestor avalia a execução de cada responsável e cada um se autoavalia."}
      </Nota>
      {atual?.concluida && atual.avaliacao.tipo ? <PainelAvaliacao item={atual} aoAvaliar={p.aoAvaliar} /> : null}
      {atual && ac.excluir && !a.somenteLeitura ? (
        <Quadro titulo="Excluir">
          <LinhaBotao perigo texto="Excluir compromisso" aoTocar={() => setJanela("excluir")} />
        </Quadro>
      ) : null}
      {atual ? (
        <Nota>
          {"Criado em " +
            E.dataCurta(atual.criadoEm.slice(0, 10)) +
            (atual.criadoPor ? " por " + a.nomePessoa(atual.criadoPor) : "") +
            (atual.concluida ? " · concluído em " + E.dataCurta(atual.concluidaEm.slice(0, 10)) : "")}
        </Nota>
      ) : null}

      {janela === "pessoas" ? (
        <JanelaPessoas
          valor={f.pessoas}
          gestorId={gestorId}
          titulo={f.titulo}
          podeMudar={ac.gestor && !soLeitura}
          aoFechar={() => setJanela("")}
          aoAplicar={(pessoas) => {
            // Tirar quem é executor de uma atividade é bloqueado (Rodrigo, 27/11/2026); supervisor que sai deixa de ser.
            const ficam = new Set([gestorId, ...pessoas.map((x) => x.id)]);
            const presa = f.subtarefas.find((s) => s.executorId && !ficam.has(s.executorId));
            if (presa)
              return a.nomePessoa(presa.executorId) + ' é executor de "' + presa.titulo + '"; troque o executor antes.';
            mudar({
              pessoas,
              subtarefas: f.subtarefas.map((s) => ({
                ...s,
                supervisorIds: s.supervisorIds.filter((id) => ficam.has(id)),
              })),
            });
            return "";
          }}
        />
      ) : null}
      {janela === "atividades" ? (
        <JanelaAtividades
          valor={f.subtarefas}
          cadastros={cadastros}
          soLeitura={soLeitura}
          do={{
            titulo: f.titulo,
            data: f.data,
            gestorId,
            membros: [gestorId, ...f.pessoas.map((x) => x.id)],
            tela: f.vinculoTela,
            horaForaTipo: f.horaForaTipo,
            interacaoFora: f.interacaoFora,
            interacaoForaMinutos: f.interacaoForaMinutos,
          }}
          aoAplicar={(subtarefas) => mudar({ subtarefas })}
          aoFechar={() => setJanela("")}
        />
      ) : null}
      {janela === "local" ? (
        <SeletorDeLugar
          titulo={f.titulo}
          local={f.local}
          localizacao={f.localizacao}
          soLeitura={soLeitura}
          aoAplicar={(local, localizacao) => mudar({ local, localizacao })}
          aoFechar={() => setJanela("")}
        />
      ) : null}
      {janela === "arquivos" && atual ? <JanelaArquivos item={atual} aoFechar={() => setJanela("")} /> : null}
      {janela === "excluir" && atual ? (
        <JanelaAcao
          titulo="Excluir compromisso"
          fazer="Excluir"
          perigo
          aoFechar={() => setJanela("")}
          aoFazer={async () => {
            const r = await a.excluir(atual);
            if (r.erro) return r.erro;
            p.aoAvisar("Compromisso excluído.");
            p.aoFechar();
            return "";
          }}
        >
          <p>
            {'Excluir "' +
              atual.titulo +
              '"?' +
              (R.temRepeticao(atual) ? " As próximas repetições também deixam de existir." : "") +
              " Não dá para desfazer."}
          </p>
        </JanelaAcao>
      ) : null}
    </JanelaAcao>
  );
}

/** Repetir: as opções do Lembretes, a personalizada (a cada N dias, semanas, meses ou anos, nos dias escolhidos) e o fim. */
function LinhasRepeticao({
  valor,
  aoMudar,
}: {
  valor: Formulario["repeticao"];
  aoMudar: (v: Formulario["repeticao"]) => void;
}) {
  const r = valor ?? {
    tipo: "nunca",
    intervalo: 1,
    unidade: "semana",
    diasSemana: [],
    fim: { tipo: "nunca", data: "", vezes: 0 },
  };
  const mudar = (m: Partial<typeof r>) => {
    const novo = { ...r, ...m };
    aoMudar(novo.tipo === "nunca" ? null : novo);
  };
  return (
    <>
      <Selecao
        icone={TRACO.repetir}
        rotulo="Repetir"
        opcoes={R.REPETICOES as readonly (readonly [string, string])[]}
        valor={r.tipo}
        aoMudar={(v) => mudar({ tipo: v })}
      />
      {r.tipo === "personalizada" ? (
        <>
          <CampoNumero
            rotulo="A cada"
            min={1}
            max={99}
            valor={r.intervalo}
            aoMudar={(v) => mudar({ intervalo: v ?? 1 })}
          />
          <Selecao
            icone={ICONE.calendario}
            rotulo="Unidade"
            opcoes={[
              ["dia", "dia(s)"],
              ["semana", "semana(s)"],
              ["mes", "mês(es)"],
              ["ano", "ano(s)"],
            ]}
            valor={r.unidade}
            aoMudar={(v) => mudar({ unidade: v })}
          />
          {r.unidade === "semana" ? (
            <LinhaPilulas
              icone={ICONE.calendario}
              titulo="Nos dias"
              rotulo="Dias da semana"
              opcoes={E.DIAS_CURTOS.map((d, i) => ({ id: String(i), texto: d.slice(0, 1), nome: E.DIAS_LONGOS[i] }))}
              marcadas={r.diasSemana.map(String)}
              aoTocar={(id) =>
                mudar({
                  diasSemana: r.diasSemana.includes(Number(id))
                    ? r.diasSemana.filter((x) => x !== Number(id))
                    : [...r.diasSemana, Number(id)],
                })
              }
            />
          ) : null}
        </>
      ) : null}
      {r.tipo !== "nunca" ? (
        <Selecao
          icone={TRACO.repetir}
          rotulo="Fim da repetição"
          opcoes={[
            ["nunca", "Nunca"],
            ["data", "Em uma data"],
            ["vezes", "Depois de algumas vezes"],
          ]}
          valor={r.fim.tipo}
          aoMudar={(v) => mudar({ fim: { ...r.fim, tipo: v, vezes: v === "vezes" ? r.fim.vezes || 5 : r.fim.vezes } })}
        />
      ) : null}
      {r.tipo !== "nunca" && r.fim.tipo === "data" ? (
        <CampoData rotulo="Termina em" valor={r.fim.data} aoMudar={(v) => mudar({ fim: { ...r.fim, data: v } })} />
      ) : null}
      {r.tipo !== "nunca" && r.fim.tipo === "vezes" ? (
        <CampoNumero
          rotulo="Quantas vezes"
          min={1}
          max={365}
          valor={r.fim.vezes}
          aoMudar={(v) => mudar({ fim: { ...r.fim, vezes: v ?? 1 } })}
        />
      ) : null}
    </>
  );
}

/** Pessoas e permissões: o gestor escolhe quem participa e o que cada um pode. Quem não está aqui não vê o compromisso. */
function JanelaPessoas(p: {
  valor: Formulario["pessoas"];
  gestorId: string;
  titulo: string;
  podeMudar: boolean;
  aoAplicar: (v: Formulario["pessoas"]) => string;
  aoFechar: () => void;
}) {
  const a = useAgendaAberta();
  const [lista, setLista] = useState(() => R.normalizarPessoas(p.valor));
  const livres = a.pessoas.filter((x) => x.id !== p.gestorId && !lista.some((y) => y.id === x.id));
  const opcoes = [{ id: "responsavel", texto: "Responsável" }, ...R.PERMISSOES.map(([id, texto]) => ({ id, texto }))];
  type Chave = "responsavel" | "ver" | "editar" | "concluir" | "excluir";
  function alternar(id: string, chave: Chave) {
    setLista(
      lista.map((x) => {
        if (x.id !== id) return x;
        const ligada = !x[chave];
        // Quem não vê não faz nada; quem faz algo também vê.
        if (chave === "ver" && !ligada)
          return { ...x, ver: false, editar: false, concluir: false, excluir: false, responsavel: false };
        return { ...x, [chave]: ligada, ...(ligada ? { ver: true } : {}) };
      }),
    );
  }
  return (
    <JanelaAcao
      titulo="Pessoas e permissões"
      subtitulo={p.titulo || "Compromisso"}
      fazer={p.podeMudar ? "Aplicar" : undefined}
      aoFechar={p.aoFechar}
      aoFazer={() => p.aoAplicar(R.normalizarPessoas(lista))}
    >
      <Quadro titulo="Gestor">
        <Linha icone={ICONE.pessoa} rotulo="Gestor">
          <span className="ag-valor">{p.gestorId ? a.nomePessoa(p.gestorId) : "Quem criar o compromisso"}</span>
        </Linha>
      </Quadro>
      <Nota>
        O gestor (quem criou) escolhe quem participa e o que cada um pode fazer; quem não está aqui não vê o
        compromisso.
      </Nota>
      <Quadro titulo="Quem participa">
        {lista.length ? null : (
          <Linha icone={ICONE.pessoa} rotulo="Ninguém além do gestor">
            {null}
          </Linha>
        )}
        {lista.map((x) => (
          <div key={x.id} className="ds-linha ag-pessoa">
            <span className="ds-linha-icone">
              <Desenho d={ICONE.pessoa} />
            </span>
            <span className="ds-rotulo">{a.nomePessoa(x.id)}</span>
            {p.podeMudar ? (
              <button
                type="button"
                className="ds-redondo"
                aria-label={"Tirar " + a.nomePessoa(x.id) + " do compromisso"}
                onClick={() => setLista(lista.filter((y) => y.id !== x.id))}
              >
                <Desenho d={TRACO.lixeira} tamanho={18} />
              </button>
            ) : null}
            <Pilulas
              rotulo={"Permissões de " + a.nomePessoa(x.id)}
              opcoes={opcoes}
              marcadas={opcoes.filter((o) => x[o.id as Chave]).map((o) => o.id)}
              desabilitado={!p.podeMudar}
              aoTocar={(k) => alternar(x.id, k as Chave)}
            />
          </div>
        ))}
        {p.podeMudar && livres.length ? (
          <Selecao
            icone={TRACO.mais}
            rotulo="Adicionar como responsável"
            vazio="Escolha a pessoa"
            opcoes={livres.map((x) => [x.id, x.nome])}
            valor=""
            aoMudar={(id) => id && setLista([...lista, R.pessoaResponsavel(id)])}
          />
        ) : null}
      </Quadro>
    </JanelaAcao>
  );
}
