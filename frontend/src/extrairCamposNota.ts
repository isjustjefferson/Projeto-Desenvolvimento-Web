import { apenasDigitos, validarCpfCnpj } from './helpers';
import { extrairValorCentavos } from './ocr';
import { extrairChaveNFe, tipoDaChave } from './qrcode';
import type { FormaPagamento, TipoDocumentoFiscal } from './types';

export interface CamposNota {
  descricao?: string;
  valorCentavos?: number;
  fornecedor?: string;
  documento?: string;
  numeroNota?: string;
  serie?: string;
  dataEmissao?: string;
  tipoDoc?: TipoDocumentoFiscal;
  chaveNFe?: string;
  formaPagamento?: FormaPagamento;
}

const rotuloFornecedor =
  /^(?:(?:nome|raz[aã]o social) (?:do fornecedor|do emitente)|raz[aã]o social|fornecedor|emitente)(?=$|[\s:])/i;
const inicioDestinatario =
  /^(?:(?:dados|identifica[cç][aã]o) (?:do |da )?)?(?:destinat[aá]rio|consumidor|cliente|tomador)\b/i;
const rotuloDocumentoEmitente =
  /^(?:(?:cpf|cnpj)\s+(?:(?:do|da)\s+)?(?:emitente|fornecedor|loja)|(?:emitente|fornecedor)\s+(?:cpf|cnpj))(?=$|[\s:])/i;
const rotuloNumeroNota =
  /^(?:n(?:[úu]mero|[º°o.]|\b)\s*(?:(?:da|do)\s+)?(?:nota(?: fiscal)?|nf[cs]?[- ]?e)|(?:nota fiscal(?: eletr[oô]nica)?|nf[cs]?[- ]?e)\s+n(?:[úu]mero|[º°o.]|\b))(?=$|[\s:])/i;
const rotuloEmissao =
  /^(?:data (?:de |da )?emiss[aã]o|data\/hora (?:de )?emiss[aã]o|emitid[ao] em|emiss[aã]o)(?=$|[\s:])/i;
const rotuloPagamento =
  /^(?:(?:forma|meio) de pagamento|pagamento)(?=$|[\s:])/i;

function valoresRotulados(linhas: readonly string[], rotulo: RegExp): string[] {
  return linhas.flatMap((linha, i) => {
    const rotuloLido = linha.match(rotulo);
    if (!rotuloLido) return [];
    const valor = linha.slice(rotuloLido[0].length).replace(/^\s*:?\s*/, '');
    return [valor || linhas[i + 1] || ''];
  });
}

function valorUnico<T>(candidatos: readonly (T | undefined)[]): T | undefined {
  const distintos = new Set(candidatos.filter((valor) => valor !== undefined));
  return distintos.size === 1 ? distintos.values().next().value : undefined;
}

function nomeFornecedor(texto: string): string | undefined {
  const nome = texto.split(/\s+(?:CNPJ|CPF|I\.?E\.?)\s*:/i)[0].trim();
  if (nome.length < 3 || nome.length > 200 || !/\p{L}/u.test(nome))
    return undefined;
  if (
    /^(?:cnpj|cpf|nota fiscal|danfe|data|endere[cç]o|rua|avenida|n[aã]o informado)\b/i.test(
      nome,
    )
  ) {
    return undefined;
  }
  return nome;
}

function documentoValido(texto: string): string | undefined {
  if (/\b(?:destinat[aá]rio|consumidor|cliente|tomador)\b/i.test(texto))
    return undefined;
  const encontrado = texto.match(
    /^(?:\d{2}[.\s]?\d{3}[.\s]?\d{3}[/\s]?\d{4}[-\s]?\d{2}|\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2})(?=$|[ \t,;])/,
  );
  return encontrado && validarCpfCnpj(encontrado[0])
    ? apenasDigitos(encontrado[0])
    : undefined;
}

function numeroFiscal(texto: string, limite: number): string | undefined {
  const encontrado = texto.match(/^(\d+(?:\.\d{3})*)(?=$|[\s,;])/);
  const numero = encontrado ? apenasDigitos(encontrado[0]) : '';
  return numero && numero.length <= limite ? numero : undefined;
}

function dataFiscal(texto: string): string | undefined {
  const brasileira = texto.match(
    /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?=$|\s)/,
  );
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?=$|[T\s])/);
  const partes = iso?.slice(1) ?? brasileira?.slice(1).reverse();
  if (!partes) return undefined;
  const [ano, mes, dia] = partes.map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() + 1 !== mes ||
    data.getUTCDate() !== dia
  ) {
    return undefined;
  }
  return data.toISOString().slice(0, 10);
}

function tipoPorCabecalho(
  linhas: readonly string[],
): TipoDocumentoFiscal | undefined {
  const cabecalho = linhas.slice(0, 8).join('\n');
  if (/\bnfc[- ]?e\b|nota fiscal de consumidor eletr[oô]nica/i.test(cabecalho))
    return 'NFCE';
  if (
    /\bnfs[- ]?e\b|nota fiscal de servi[cç]o(?:s)? eletr[oô]nica/i.test(
      cabecalho,
    )
  )
    return 'NFSE';
  if (/\bnf[- ]?e\b|nota fiscal eletr[oô]nica/i.test(cabecalho)) return 'NFE';
  if (/^cupom fiscal\b/im.test(cabecalho)) return 'CUPOM_FISCAL';
  if (/^recibo\b/im.test(cabecalho)) return 'RECIBO';
  if (/^(?:boleto|comprovante de pagamento)\b/im.test(cabecalho))
    return 'BOLETO_COMPROVANTE';
}

function formasDePagamento(
  linhas: readonly string[],
): FormaPagamento | undefined {
  const valores = valoresRotulados(linhas, rotuloPagamento);
  const tipos: Record<string, FormaPagamento> = {
    pix: 'PIX',
    dinheiro: 'DINHEIRO',
    cartao: 'CARTAO',
    faturado: 'FATURADO',
  };
  return valorUnico(
    valores.map((valor) => {
      const semAcento = valor
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase();
      const forma = semAcento.match(
        /^(pix|dinheiro|cartao|faturado)(?: (?:de )?(?:credito|debito))?(?:\s+(?:r\$\s*)?\d+(?:\.\d{3})*,\d{2})?$/,
      );
      return forma ? tipos[forma[1]] : undefined;
    }),
  );
}

function fornecedorPorCabecalho(linhas: readonly string[]): string | undefined {
  const comerciario =
    /^(?:loja|supermercado|comercial|distribuidora|mercado|farm[aá]cia)\b/i;
  const indiceDocumento = linhas
    .slice(0, 8)
    .findIndex((linha) =>
      /^(?:nota(?: fiscal)?|danfe|cupom fiscal|recibo)(?:\s|$)/i.test(linha),
    );
  const inicio = linhas.slice(0, indiceDocumento > 0 ? indiceDocumento : 5);
  const candidatos = inicio
    .filter(
      (linha) =>
        (comerciario.test(linha) && /\s+\p{L}/u.test(linha)) ||
        /\s(?:ltda|eireli|epp|s\/a)\.?$/i.test(linha),
    )
    .map(nomeFornecedor);
  if (candidatos.some(Boolean)) return valorUnico(candidatos);
  if (
    indiceDocumento > 1 &&
    comerciario.test(inicio[0]) &&
    inicio.every((linha) => /^[\p{L} &'’-]+$/u.test(linha))
  ) {
    // Uma foto pode gerar uma linha de OCR por palavra do cabeçalho.
    return nomeFornecedor(inicio.join(' '));
  }
}

function nomesNaListaDeItens(linhas: readonly string[]): string[] {
  const inicio = linhas.findIndex((linha) =>
    /^(?:itens|produtos)(?: da nota)?$/i.test(linha),
  );
  if (inicio < 0) return [];
  const fim = linhas.findIndex(
    (linha, indice) => indice > inicio && /^(?:valor )?total\b/i.test(linha),
  );
  if (fim < 0) return [];
  const grupos: string[] = [];
  const palavras: string[] = [];
  for (const linha of linhas.slice(inicio + 1, fim)) {
    if (/^(?:r\$\s*)?\d+(?:\.\d{3})*,\d{2}$/i.test(linha)) {
      const nome = palavras.join(' ');
      if (nome.length >= 3) grupos.push(nome);
      palavras.length = 0;
    } else if (
      /^\p{L}[\p{L}0-9 '&./-]*$/u.test(linha) &&
      !/^(?:x|sub\s*total|descontos?|qtd|valor|unidade)\b/i.test(linha)
    ) {
      palavras.push(linha);
    }
  }
  return grupos;
}

export function extrairCamposNota(resultado: {
  texto: string;
  itens: ReadonlyArray<{ descricao: string }>;
}): CamposNota {
  const linhas = resultado.texto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter(Boolean);
  const inicio = linhas.findIndex((linha) => inicioDestinatario.test(linha));
  const linhasEmitente = inicio < 0 ? linhas : linhas.slice(0, inicio);
  const nomeRotulado = valoresRotulados(linhasEmitente, rotuloFornecedor).map(
    nomeFornecedor,
  );
  const fornecedor = nomeRotulado.some(Boolean)
    ? valorUnico(nomeRotulado)
    : fornecedorPorCabecalho(linhasEmitente);

  const documentoRotulado = valoresRotulados(
    linhas,
    rotuloDocumentoEmitente,
  ).map(documentoValido);
  const documento = documentoRotulado.some(Boolean)
    ? valorUnico(documentoRotulado)
    : valorUnico(
        valoresRotulados(linhasEmitente.slice(0, 12), /^cnpj(?=$|[\s:])/i).map(
          documentoValido,
        ),
      );

  const candidatasChave = linhas.flatMap((linha, i) => {
    const rotulo = linha.match(/^chave de acesso(?=$|[\s:])/i);
    if (!rotulo) return [];
    const resto = linha.slice(rotulo[0].length).replace(/^\s*:?\s*/, '');
    const blocos: string[] = [];
    if (resto) blocos.push(resto);
    for (const bloco of linhas.slice(i + 1, i + 3)) {
      if (
        !/^[\d \t]+$/.test(bloco) ||
        apenasDigitos(blocos.join(' ')).length >= 44
      )
        break;
      blocos.push(bloco);
    }
    const textoChave = blocos.join(' ');
    const chave = /^[\d \t]+$/.test(textoChave)
      ? extrairChaveNFe(textoChave)
      : null;
    return chave && tipoDaChave(chave) ? [chave] : [];
  });
  const chaveNFe = valorUnico(candidatasChave);
  const nomes = resultado.itens
    .map((item) => item.descricao.trim().replace(/\s+/g, ' '))
    .filter(Boolean);
  const descricao =
    [...new Set(nomes.length > 0 ? nomes : nomesNaListaDeItens(linhas))]
      .join(', ')
      .slice(0, 500) || undefined;

  return {
    descricao,
    valorCentavos: extrairValorCentavos(linhas.join('\n')) ?? undefined,
    fornecedor,
    documento,
    numeroNota: valorUnico(
      valoresRotulados(linhas, rotuloNumeroNota).map((valor) =>
        numeroFiscal(valor, 15),
      ),
    ),
    serie: valorUnico(
      valoresRotulados(linhas, /^s[eé]rie(?=$|[\s:])/i).map((valor) =>
        numeroFiscal(valor, 3),
      ),
    ),
    dataEmissao: valorUnico(
      valoresRotulados(linhas, rotuloEmissao).map(dataFiscal),
    ),
    tipoDoc:
      (chaveNFe ? tipoDaChave(chaveNFe) : tipoPorCabecalho(linhas)) ??
      undefined,
    chaveNFe,
    formaPagamento: formasDePagamento(linhas),
  };
}
