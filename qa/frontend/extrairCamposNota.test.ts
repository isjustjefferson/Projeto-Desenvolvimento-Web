import { describe, expect, it } from "vitest";
import { extrairCamposNota } from "../../frontend/src/extrairCamposNota";

describe("extrairCamposNota", () => {
  it("recupera valor, fornecedor e descrição quando o OCR separa palavras e preços em linhas", () => {
    const texto = `LOJA
EXEMPLO
DE
MANUTENCAO
NOTA
FISCAL
FICTICIA
SEM
VALOR
FISCAL
ITENS
R$
LAMPADA LED
25,00
3
X
FITA
ISOLANTE
26,70

1
X
TORNEIRA
34,90
4
BUCHA
DE
FIXACAO
13,00
X
TOTAL
99,60
DOCUMENTO
DE
DEMONSTRACAO`;

    expect(extrairCamposNota({ texto, itens: [] })).toEqual({
      fornecedor: "LOJA EXEMPLO DE MANUTENCAO",
      descricao: "LAMPADA LED, FITA ISOLANTE, TORNEIRA, BUCHA DE FIXACAO",
      valorCentavos: 9960,
    });
  });

  it("extrai dados rotulados do emitente e conserva números com zeros iniciais", () => {
    const texto = `DANFE
Razão Social do Emitente:
Comercial São Bento Ltda.
CNPJ DO EMITENTE: 12.345.678/0001-95
NF-e N° 000.000.123
SÉRIE: 004
DATA DE EMISSÃO: 23/11/2026 09:15:00
DESTINATÁRIO
Razão Social: Cliente de Teste Ltda.
CPF: 529.982.247-25
Forma de pagamento:
Cartão de Crédito
SUBTOTAL: 2.000,00
VALOR TOTAL DA NOTA:
R$
1.234,56
CHAVE DE ACESSO
3526 1112 3456 7800 0190 5500
1000 0001 2310 0001 2345`;

    expect(
      extrairCamposNota({ texto, itens: [{ descricao: "Fita isolante" }] }),
    ).toMatchObject({
      fornecedor: "Comercial São Bento Ltda.",
      documento: "12345678000195",
      numeroNota: "000000123",
      serie: "004",
      dataEmissao: "2026-11-23",
      formaPagamento: "CARTAO",
      valorCentavos: 123456,
      chaveNFe: "35261112345678000190550010000001231000012345",
      tipoDoc: "NFE",
      descricao: "Fita isolante",
    });
  });

  it("usa o CNPJ isolado no cabeçalho da loja e protege contra documento de consumidor", () => {
    const texto = `SUPERMERCADO DO BAIRRO
DOCUMENTO AUXILIAR DA NOTA FISCAL DE CONSUMIDOR ELETRÔNICA
CNPJ:
12.345.678/0001-95
CONSUMIDOR
CNPJ: 11.222.333/0001-81
MÉTODO: PIX
FORMA DE PAGAMENTO: PIX`;

    expect(extrairCamposNota({ texto, itens: [] })).toMatchObject({
      fornecedor: "SUPERMERCADO DO BAIRRO",
      documento: "12345678000195",
      tipoDoc: "NFCE",
      formaPagamento: "PIX",
    });
  });

  it("deixa vazios os campos sem evidência e rejeita datas e totais ambíguos", () => {
    const texto = `DESTINATÁRIO
RAZÃO SOCIAL: Comércio do Destinatário
CNPJ: 12.345.678/0001-95
EMISSÃO: 31/02/2026
Data de pagamento: 05/03/2026
Nº 456
V. UNITÁRIO: 25,00
SUBTOTAL: 25,00
TOTAL DE TRIBUTOS: 2,00
TOTAL: 25,00
TOTAL A PAGAR: 30,00
PIX`;

    expect(extrairCamposNota({ texto, itens: [] })).toEqual({});
    expect(
      extrairCamposNota({
        texto: "SUBTOTAL 40,00\nTRIBUTOS R$ 5,00\n10,00",
        itens: [],
      }),
    ).toEqual({});
  });
});
