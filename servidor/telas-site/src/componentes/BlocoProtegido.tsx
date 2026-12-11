import { Component, type ReactNode } from "react";

// Um bloco da ficha que quebra (resposta do servidor num formato que a tela não espera, por exemplo o site já novo e a API ainda
// no deploy anterior) não apaga a ficha inteira: só ele vira um aviso, com "Tentar de novo", e o resto segue funcionando.

type Props = { titulo: string; children: ReactNode };

export class BlocoProtegido extends Component<Props, { falhou: boolean }> {
  override state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  override componentDidCatch(erro: unknown) {
    console.error("Bloco da ficha não abriu: " + this.props.titulo, erro);
  }

  override render() {
    if (!this.state.falhou) return this.props.children;
    return (
      <section className="profiles-section" aria-label={this.props.titulo}>
        <h3>{this.props.titulo}</h3>
        <div className="profiles-error" role="alert">
          {"Esta parte não abriu. O resto da ficha continua funcionando. "}
          <button className="btn secondary" type="button" onClick={() => this.setState({ falhou: false })}>
            Tentar de novo
          </button>
        </div>
      </section>
    );
  }
}
