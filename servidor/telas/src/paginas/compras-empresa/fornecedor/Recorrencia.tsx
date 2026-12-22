import { Clientes, Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { Janela } from "../../../componentes/Arvore";
import { Campo } from "../../../componentes/Campos";
import { CampoData, CampoLista, CampoNumero } from "../../patrimonio/campos";

// "Tipo de recorrência" do contrato e o painel "Recorrência personalizada" (16/11/2026, Rodrigo), no estilo da repetição do Calendário e dos
// Lembretes. Só descreve a repetição: não gera pagamento nem lançamento. Era dist/compras/recorrencia.js (o cadastro de cliente ainda a usa).
type Contrato = Fornecedores.Contrato;
type Config = NonNullable<Contrato["recorrenciaPersonalizada"]>;
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_LONGOS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];
const TERMINA = [
  ["nunca", "Nunca"],
  ["data", "Em uma data"],
  ["ocorrencias", "Após X ocorrências"],
] as const;
const PADRAO: Config = { intervalo: 1, unidade: "dia", termina: { tipo: "nunca" } };

export function CampoRecorrencia(p: {
  valor: string;
  personalizada: Config | null | undefined;
  aoMudar: (recorrencia: string, personalizada: Config | null | undefined) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const lista: (readonly [string, string])[] = [...Clientes.RECORRENCIAS_CONTRATO];
  // Valor antigo que não está na lista continua aparecendo até ser trocado.
  const antiga = p.valor && !lista.some(([id]) => id === p.valor);
  if (antiga) lista.push([p.valor, Clientes.RECORRENCIAS_CLIENTE.find(([id]) => id === p.valor)?.[1] ?? p.valor]);
  return (
    <>
      <CampoLista
        rotulo="Tipo de recorrência"
        valor={p.valor}
        vazio="Selecione"
        opcoes={lista}
        dica={
          p.valor === "personalizado" && p.personalizada
            ? "Personalizado — " + F.resumoRecorrenciaPersonalizada(p.personalizada)
            : undefined
        }
        aoMudar={(v) => (v === "personalizado" ? setAberto(true) : p.aoMudar(v, p.personalizada))}
      />
      {p.valor === "personalizado" ? (
        <div className="item-acoes">
          <button type="button" className="botao" onClick={() => setAberto(true)}>
            Editar recorrência personalizada
          </button>
        </div>
      ) : null}
      {aberto ? (
        <Personalizada
          atual={p.personalizada ?? PADRAO}
          aoFechar={() => setAberto(false)}
          aoSalvar={(c) => {
            p.aoMudar("personalizado", c);
            setAberto(false);
          }}
        />
      ) : null}
    </>
  );
}

function Personalizada(p: { atual: Config; aoFechar: () => void; aoSalvar: (c: Config) => void }) {
  const m0 = p.atual.mensal;
  const [cada, setCada] = useState(String(p.atual.intervalo || 1));
  const [unidade, setUnidade] = useState(p.atual.unidade || "dia");
  const [dias, setDias] = useState<number[]>(p.atual.diasSemana ?? []);
  const [mensal, setMensal] = useState({
    modo: m0?.modo || "dia",
    dia: m0?.dia ? String(m0.dia) : "",
    posicao: m0?.posicao || "1",
    diaSemana: String(m0?.diaSemana ?? 1),
  });
  const t0 = p.atual.termina;
  const [termina, setTermina] = useState({
    tipo: t0.tipo || "nunca",
    data: t0.data ?? "",
    vezes: t0.ocorrencias ? String(t0.ocorrencias) : "",
  });
  const [erro, setErro] = useState("");
  const config: Config = {
    intervalo: Number(cada),
    unidade,
    termina: {
      tipo: termina.tipo,
      ...(termina.tipo === "data" ? { data: termina.data } : {}),
      ...(termina.tipo === "ocorrencias" && termina.vezes ? { ocorrencias: Number(termina.vezes) } : {}),
    },
    ...(unidade === "semana" ? { diasSemana: [...dias].sort((a, b) => a - b) } : {}),
    ...(unidade === "mes"
      ? {
          mensal:
            mensal.modo === "dia"
              ? { modo: "dia", ...(mensal.dia ? { dia: Number(mensal.dia) } : {}) }
              : { modo: "posicao", posicao: mensal.posicao, diaSemana: Number(mensal.diaSemana) },
        }
      : {}),
  };
  const falta = Clientes.validarRecorrenciaPersonalizada(config);
  return (
    <Janela
      titulo="Recorrência personalizada"
      aberta
      aoFechar={p.aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={p.aoFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="botao botao-cheio"
            onClick={() => (falta ? setErro(falta) : p.aoSalvar(config))}
          >
            Salvar recorrência
          </button>
        </>
      }
    >
      <CampoNumero rotulo="Repetir a cada" inteiro valor={cada} aoMudar={(v) => setCada(v.slice(0, 3))} />
      <CampoLista rotulo="Unidade" valor={unidade} opcoes={Clientes.UNIDADES_REPETICAO} aoMudar={setUnidade} />
      {unidade === "semana" ? (
        <div className="campo" role="group" aria-label="Repetir nos dias">
          <span className="rotulo">Repetir nos dias</span>
          <div className="botoes">
            {DIAS.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-pressed={dias.includes(i)}
                aria-label={DIAS_LONGOS[i]}
                className={dias.includes(i) ? "botao botao-cheio" : "botao"}
                onClick={() => setDias(dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i])}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {unidade === "mes" ? (
        <>
          <CampoLista
            rotulo="Repetir no mês por"
            valor={mensal.modo}
            opcoes={[
              ["dia", "Dia do mês"],
              ["posicao", "Dia da semana"],
            ]}
            aoMudar={(modo) => setMensal({ ...mensal, modo })}
          />
          {mensal.modo === "dia" ? (
            <CampoLista
              rotulo="Dia do mês"
              valor={mensal.dia}
              vazio="Dia"
              opcoes={Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)] as const)}
              aoMudar={(dia) => setMensal({ ...mensal, dia })}
            />
          ) : (
            <>
              <CampoLista
                rotulo="Posição no mês"
                valor={mensal.posicao}
                opcoes={Clientes.POSICOES_MES}
                aoMudar={(posicao) => setMensal({ ...mensal, posicao })}
              />
              <CampoLista
                rotulo="Dia da semana"
                valor={mensal.diaSemana}
                opcoes={DIAS_LONGOS.map((d, i) => [String(i), d] as const)}
                aoMudar={(diaSemana) => setMensal({ ...mensal, diaSemana })}
              />
            </>
          )}
        </>
      ) : null}
      <CampoLista
        rotulo="Termina"
        valor={termina.tipo}
        opcoes={TERMINA}
        aoMudar={(tipo) => setTermina({ ...termina, tipo })}
      />
      {termina.tipo === "data" ? (
        <CampoData rotulo="Data de término" valor={termina.data} aoMudar={(data) => setTermina({ ...termina, data })} />
      ) : null}
      {termina.tipo === "ocorrencias" ? (
        <Campo rotulo="Quantidade de ocorrências">
          {(a) => (
            <input
              {...a}
              inputMode="numeric"
              value={termina.vezes}
              onChange={(e) => setTermina({ ...termina, vezes: e.target.value.replace(/\D/g, "").slice(0, 4) })}
            />
          )}
        </Campo>
      ) : null}
      <p className="texto-suave" role="status">
        Resumo: {falta || F.resumoRecorrenciaPersonalizada(config)}
      </p>
      {erro && falta ? (
        <p className="campo-aviso" role="alert">
          {falta}
        </p>
      ) : null}
    </Janela>
  );
}
