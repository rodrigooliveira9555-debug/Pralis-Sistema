import { LinhaLista, ValorResumo } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { site } from "../../site/globais.ts";
import type { Painel } from "./painel.ts";

// Topo da Capacitação (pedido do Marco, 10/12/2026): o passo a passo e o resumo em números, como no DES - PGR / Riscos.

const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

export function ComoFunciona({ aberto, aoAlternar }: { aberto: boolean; aoAlternar: () => void }) {
  return (
    <SecaoLista
      titulo="Como funciona"
      corpoId="capacitacao-como-funciona"
      escondido={!aberto}
      acao={
        <button
          className="btn secondary"
          type="button"
          aria-expanded={aberto}
          aria-controls="capacitacao-como-funciona"
          onClick={aoAlternar}
        >
          {aberto ? "Esconder o passo a passo" : "Ver o passo a passo"}
        </button>
      }
    >
      <LinhaLista
        icone="video"
        titulo="1. Cadastre o treinamento"
        texto="O título, o link do vídeo (YouTube, Drive…), para quais cargos (nenhum marcado = todos) e o quiz de múltipla escolha."
      />
      <LinhaLista
        icone="nota"
        titulo="2. Lance quem fez"
        texto="A pessoa assiste ao vídeo e responde o quiz aqui no aparelho. O servidor corrige e guarda a nota; a tela não mostra a resposta certa antes."
      />
      <LinhaLista
        icone="pessoa"
        titulo="3. Acompanhe quem falta"
        texto="Quem deve fazer são os colaboradores ativos com o cargo do treinamento. A nota fica na pasta do colaborador, em Capacitação."
        direita={
          <button className="btn secondary" type="button" onClick={() => site().showCollaborators?.()}>
            Abrir os colaboradores
          </button>
        }
      />
    </SecaoLista>
  );
}

/** Resumo em números (como o do Quadro de Lotação e do PGR): o âmbar marca o que pede atenção. */
export function Resumo({ p, total, semPessoas }: { p: Painel; total: number; semPessoas: boolean }) {
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="video"
        titulo="Treinamentos ativos"
        texto={
          plural(total, "treinamento cadastrado", "treinamentos cadastrados") + ". O inativo não entra em quem falta."
        }
        direita={<ValorResumo valor={p.ativos + " de " + total} />}
      />
      <LinhaLista
        icone="pessoa"
        titulo="Pessoas que já fizeram"
        texto="Colaboradores com ao menos um quiz lançado."
        direita={<ValorResumo valor={p.pessoasQueFizeram} />}
      />
      <LinhaLista
        icone="alerta"
        titulo="Treinamentos por fazer"
        texto={
          semPessoas
            ? "Não deu para ler os colaboradores agora."
            : p.pendentes
              ? "Treinamentos do cargo ainda não feitos, somando " + plural(p.faltas.length, "pessoa", "pessoas") + "."
              : "Todos os ativos fizeram os treinamentos do cargo."
        }
        direita={<ValorResumo valor={semPessoas ? "—" : p.pendentes} alerta={p.pendentes > 0} />}
      />
      <LinhaLista
        icone="nota"
        titulo="Nota média"
        texto="De 0 a 100, pela última nota de cada pessoa em cada treinamento."
        direita={<ValorResumo valor={p.media ?? "—"} />}
      />
    </SecaoLista>
  );
}
