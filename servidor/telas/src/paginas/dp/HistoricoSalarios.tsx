import { ReajusteSalarios as R } from "@cicluz/shared";

// Atualizações já gravadas, da mais nova para a mais antiga. Só leitura: o que foi gravado não muda (decisão do Marco, 03/12/2026).
export function HistoricoSalarios({ historico }: { historico: R.AtualizacaoSalarial[] }) {
  const lista = [...historico].map((item, ordem) => ({ item, ordem })).reverse();
  return (
    <section aria-labelledby="reajuste-historico">
      <h2 id="reajuste-historico" className="secao-titulo">
        Atualizações registradas
      </h2>
      {lista.length === 0 ? (
        <p className="texto-suave">Nenhuma atualização gravada ainda.</p>
      ) : (
        <ul className="lista" aria-label="Atualizações registradas">
          {lista.map(({ item, ordem }) => (
            <li key={ordem} className="item">
              <details className="reajuste-historico">
                <summary>
                  <strong>{R.dataBr(item.start)}</strong>
                  <small>
                    {item.note ? `${item.note} · ` : ""}
                    {item.values.length} {item.values.length === 1 ? "cargo" : "cargos"}
                  </small>
                </summary>
                <ul className="reajuste-historico-valores">
                  {item.values.map((v, i) => (
                    <li key={i}>
                      <span>{v.nome}</span>
                      <span>{R.reaisDe(Math.round(v.valor * 100))}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
