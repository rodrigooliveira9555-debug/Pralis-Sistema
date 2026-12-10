import { useRef } from "react";
import { ARQUIVO_MAX_BYTES, EXEMPLO_MAX_DIAS, type ImportacoesResposta } from "@cicluz/shared/dp/ponto-respostas.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoData, Tabela, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePonto } from "./controle.ts";
import * as R from "./regras.ts";
import { SecaoRelogios } from "./Relogios.tsx";
import { Secao, Vazio } from "./Visoes.tsx";

// Importações do ponto: escolher o relógio e subir o AFD baixado dele (Portaria 671; qualquer relógio), gerar e apagar o exemplo
// simulado, o cadastro de relógios e a lista do que já entrou. O relógio REP-P com API entra depois como outra fonte no servidor
// (ponto-fontes.ts), sem mudar esta tela.

const NOTA =
  'Escolha o relógio e importe o arquivo AFD baixado dele (leiaute da Portaria 671). Cada batida é gravada como veio e nunca muda; importar o mesmo arquivo de novo não duplica. O dia em que o arquivo foi gerado só conta até a hora da geração. "Gerar exemplo" cria batidas simuladas para testar, marcadas como arquivo de exemplo, que podem ser apagadas.';

export function Importacoes({ ctl, d }: { ctl: ControlePonto; d: ImportacoesResposta }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const { resultado, enviando, relogioId } = ctl.loja.ler();
  const ativos = d.relogios.filter((r) => r.ativo);
  const escolhido = ativos.some((r) => r.id === relogioId) ? relogioId : (ativos[0]?.id ?? "");
  return (
    <>
      <div className="form-note">{NOTA}</div>
      {d.podeImportar ? (
        <div className="people-banner-tools">
          <label className="compras-campo">
            <span className="compras-rotulo">Relógio do arquivo</span>
            <select
              aria-label="Relógio do arquivo"
              value={escolhido}
              disabled={!ativos.length}
              onChange={(x) => ctl.mudar({ relogioId: x.currentTarget.value })}
            >
              {ativos.length ? null : <option value="">Cadastre um relógio</option>}
              {ativos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome + (r.localNome ? " · " + r.localNome : "")}
                </option>
              ))}
            </select>
          </label>
          <Botao desligado={enviando || !escolhido} onClick={() => arquivo.current?.click()}>
            {enviando ? "Importando…" : "Importar AFD"}
          </Botao>
          <Botao secundario onClick={() => ctl.mudar({ janela: { tipo: "exemplo" } })}>
            Gerar exemplo
          </Botao>
          <Botao secundario desligado={!d.temExemplo} onClick={() => ctl.mudar({ janela: { tipo: "apagar" } })}>
            Apagar exemplo
          </Botao>
          <input
            ref={arquivo}
            type="file"
            accept=".txt,text/plain"
            hidden
            aria-label="Arquivo AFD do relógio"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (f) void ctl.importarArquivo(f, ARQUIVO_MAX_BYTES, escolhido);
            }}
          />
        </div>
      ) : (
        <p className="profiles-note">Importar o ponto é de quem edita colaboradores.</p>
      )}
      {resultado ? (
        <Secao titulo={"Resultado — " + resultado.importacao.arquivoNome}>
          <p className="profiles-note" role="status">
            {R.resumoImportacao(resultado.importacao)}
          </p>
          {resultado.avisoTrailer ? <p className="people-alert">{resultado.avisoTrailer}</p> : null}
          {resultado.erros.length ? (
            <ul className="compras-lista">
              {resultado.erros.map((x) => (
                <li key={x.linha} className="compras-linha">
                  Linha {x.linha}: {x.motivo}
                </li>
              ))}
            </ul>
          ) : null}
        </Secao>
      ) : null}
      <SecaoRelogios ctl={ctl} d={d} />
      <Secao
        titulo="Arquivos importados"
        conta={d.importacoes.length}
        descricao={d.importacoes.length + " importação(ões)"}
      >
        {d.importacoes.length ? (
          <Tabela cabecalho={["Quando", "Origem", "Arquivo", "Relógio", "Período", "Resultado", "Por"]}>
            {d.importacoes.map((i) => (
              <tr key={i.id}>
                <td>{R.quando(i.importadoEm)}</td>
                <td>
                  <span className={"compras-situacao tom-" + (i.origem === "exemplo" ? "atencao" : "positivo")}>
                    {R.ROTULO_ORIGEM[i.origem]}
                  </span>
                </td>
                <td>{i.arquivoNome}</td>
                <td>{i.relogioNome ?? "REP " + i.repNumero}</td>
                <td>{R.periodo(i)}</td>
                <td>{R.resumoImportacao(i)}</td>
                <td>{i.importadoPorNome}</td>
              </tr>
            ))}
          </Tabela>
        ) : (
          <Vazio titulo="Nenhum arquivo importado." texto="Importe o AFD do relógio ou gere um exemplo para testar." />
        )}
      </Secao>
    </>
  );
}

export function JanelaExemplo({ ctl, hoje }: { ctl: ControlePonto; hoje: string }) {
  const de = useCampoData(R.andarDia(hoje, -6));
  const ate = useCampoData(hoje);
  return (
    <Janela
      titulo="Gerar exemplo de ponto"
      rotuloSalvar="Gerar exemplo"
      aoFechar={() => ctl.mudar({ janela: null })}
      salvar={() => {
        const a = de.iso();
        const b = ate.iso();
        if (!a || !b) return "Informe as duas datas.";
        return ctl.gerarExemplo(a, b);
      }}
    >
      <p className="profiles-note">
        {"Cria batidas simuladas (até " +
          EXEMPLO_MAX_DIAS +
          " dias) para os colaboradores ativos com posto e horário, com casos de atraso, esquecimento e batida a mais. Ficam marcadas como arquivo de exemplo."}
      </p>
      <CampoData nome="De *" campo={de} />
      <CampoData nome="Até *" campo={ate} />
    </Janela>
  );
}

export function JanelaApagar({ ctl }: { ctl: ControlePonto }) {
  return (
    <Janela
      titulo="Apagar o exemplo"
      rotuloSalvar="Apagar exemplo"
      aoFechar={() => ctl.mudar({ janela: null })}
      salvar={() => ctl.apagarExemplo()}
    >
      <p className="profiles-note">
        Saem todas as batidas, importações e ajustes do arquivo de exemplo. O que veio do relógio não é tocado.
      </p>
    </Janela>
  );
}
