/** A lista de conferência: uma linha por dado preenchido (o nome e o valor). Revisão dos Dados da Empresa e documento do contrato. */
export function Revisao({ linhas }: { linhas: [string, string][] }) {
  return (
    <dl className="compras-revisao">
      {linhas
        .filter(([, v]) => v)
        .map(([rotulo, valor]) => (
          <div key={rotulo} className="compras-revisao-linha">
            <dt>{rotulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
    </dl>
  );
}
