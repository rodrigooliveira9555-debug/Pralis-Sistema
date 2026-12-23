// O formato de CPF, telefone e CEP enquanto a pessoa digita (aceita pela metade).
const digitos = (texto: string, maximo: number) => texto.replace(/\D/g, "").slice(0, maximo);

export function formatCPF(texto: string) {
  return digitos(texto, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function formatPhone(texto: string) {
  const d = digitos(texto, 11);
  if (d.length <= 2) return d ? "(" + d : "";
  if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
  const corte = d.length > 10 ? 7 : 6;
  return "(" + d.slice(0, 2) + ") " + d.slice(2, corte) + "-" + d.slice(corte);
}

export function formatarCep(texto: string) {
  const d = digitos(texto, 8);
  return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
}
