// Peças das telas de pessoas do DP (Simples, Completo, Cadastro Colaborador, Admissão, Período de Teste e Demissão), enriquecidas em
// 10/12/2026 (pedido do Marco: "mais ricas, profissionais, com mais elementos e fáceis de usar"). A linha da lista e o número em
// âmbar são os de componentes/LinhaLista.tsx; aqui ficam a barra de progresso do bonequinho dos uniformes (.boneco-progresso) e o
// filtro "Mostrar". Nenhum visual novo.

/** Barra de progresso (a do bonequinho dos uniformes) com "N de M" ao lado. */
export function Barra({
  feitos,
  total,
  rotulo,
  texto,
}: {
  feitos: number;
  total: number;
  rotulo: string;
  texto?: string;
}) {
  const pct = total > 0 ? Math.round((Math.min(feitos, total) / total) * 100) : 0;
  const t = texto ?? feitos + " de " + total;
  return (
    <span className="dp-progresso">
      <span
        className="boneco-progresso"
        role="progressbar"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(feitos, total)}
        aria-valuetext={t}
      >
        <span style={{ width: pct + "%" }} className={pct === 100 ? "is-cheia" : undefined} />
      </span>
      <small>{t}</small>
    </span>
  );
}

/** Escolha "Mostrar" das listas (select do site), com a contagem de cada opção no texto. */
export function Mostrar<T extends string>({
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  rotulo: string;
  valor: T;
  opcoes: { valor: T; texto: string; total: number }[];
  aoMudar: (v: T) => void;
}) {
  return (
    <label className="dp-mostrar">
      {rotulo}
      <select aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.currentTarget.value as T)}>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto + " (" + o.total + ")"}
          </option>
        ))}
      </select>
    </label>
  );
}
