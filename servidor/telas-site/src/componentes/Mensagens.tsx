// As duas mensagens de um formulário do site: o que impede gravar e o que foi feito. Ficam sempre na tela, vazias quando não há o que dizer.
export const Erro = ({ texto }: { texto: string }) => (
  <p className="uniforms-wide profiles-error" role="alert">
    {texto}
  </p>
);
export const Aviso = ({ texto }: { texto: string }) => (
  <p className="uniforms-wide profiles-note" role="status">
    {texto}
  </p>
);
