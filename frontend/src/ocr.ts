// O texto do PaddleOCR pode separar o rótulo, a moeda e o valor em linhas consecutivas.
const linhaTotal = /^[ \t]*(?:(?:valor[ \t]+)?total(?:[ \t]+(?:geral|a pagar|da nota))?|valor a pagar)[ \t]*:?[ \t]*(?:\r?\n[ \t]*)?(?:R\$[ \t]*(?:\r?\n[ \t]*)?)?(\d+(?:\.\d{3})*,\d{2}|\d+\.\d{2})[ \t]*$/gim;

export function extrairValorCentavos(texto: string): number | null {
  const valores = new Set<number>();
  for (const [, valor] of texto.matchAll(linhaTotal)) {
    const numero = Number(valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor);
    if (numero > 0 && numero <= 10_000_000) valores.add(Math.round(numero * 100));
  }
  return valores.size === 1 ? ([...valores][0] ?? null) : null;
}
