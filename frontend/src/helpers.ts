import type {
  Categoria,
  CategoriaDespesa,
  FormaPagamento,
  PagoPor,
  Prioridade,
  Role,
  Status,
  StatusDespesa,
  StatusOrcamento,
  TipoAnexo,
} from './types';

export const statusLabel: Record<Status, string> = {
  AGUARDANDO_APROVACAO: 'Aguardando Aprovação',
  REVISADO: 'Revisado',
  AGUARDANDO_ACEITE: 'Aguardando aceite do prestador',
  RECUSADO_PELO_PRESTADOR: 'Recusado pelo prestador',
  EM_ANDAMENTO: 'Em Andamento',
  CONCLUIDO: 'Concluído',
  RECUSADO: 'Recusado',
};

export const statusDespesaLabel: Record<StatusDespesa, string> = {
  PENDENTE: 'Pendente',
  APROVADA: 'Aprovada',
  REJEITADA: 'Rejeitada',
};

export const statusDespesaColor: Record<StatusDespesa, string> = {
  PENDENTE: 'ring-1 ring-inset bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  APROVADA: 'ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
  REJEITADA: 'ring-1 ring-inset bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25',
};

export const statusOrcamentoLabel: Record<StatusOrcamento, string> = {
  PENDENTE: 'Pendente',
  APROVADO: 'Aprovado',
  REJEITADO: 'Rejeitado',
};

export const statusOrcamentoColor: Record<StatusOrcamento, string> = {
  PENDENTE: 'ring-1 ring-inset bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  APROVADO: 'ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
  REJEITADO: 'ring-1 ring-inset bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25',
};

export const categoriaDespesaLabel: Record<CategoriaDespesa, string> = {
  MATERIAL: 'Material',
  MAO_DE_OBRA: 'Mão de obra',
  SERVICO_TERCEIRO: 'Serviço terceiro',
  DESLOCAMENTO: 'Deslocamento',
  OUTROS: 'Outros',
};

export const formaPagamentoLabel: Record<FormaPagamento, string> = {
  DINHEIRO: 'Dinheiro',
  PIX: 'PIX',
  CARTAO: 'Cartão',
  FATURADO: 'Faturado',
};

export const pagoPorLabel: Record<PagoPor, string> = {
  TECNICO: 'Prestador',
  EMPRESA: 'Empresa',
};

export const tipoAnexoLabel: Record<TipoAnexo, string> = {
  NOTA_FISCAL: 'Nota Fiscal',
  RECIBO: 'Recibo',
  COMPROVANTE_PAGAMENTO: 'Comprovante de Pagamento',
  OUTRO: 'Outro',
};

export const tipoDocumentoFiscalLabel: Record<
  'NFE' | 'NFSE' | 'NFCE' | 'CUPOM_FISCAL' | 'RECIBO' | 'BOLETO_COMPROVANTE' | 'OUTRO',
  string
> = {
  NFE: 'NF-e (NFe)',
  NFSE: 'NFS-e',
  NFCE: 'NFC-e',
  CUPOM_FISCAL: 'Cupom Fiscal',
  RECIBO: 'Recibo',
  BOLETO_COMPROVANTE: 'Comprovante/Boleto',
  OUTRO: 'Outro',
};

export const statusColor: Record<Status, string> = {
  AGUARDANDO_APROVACAO: 'ring-1 ring-inset bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  REVISADO: 'ring-1 ring-inset bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/25',
  AGUARDANDO_ACEITE: 'ring-1 ring-inset bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/25',
  RECUSADO_PELO_PRESTADOR: 'ring-1 ring-inset bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/25',
  EM_ANDAMENTO: 'ring-1 ring-inset bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/25',
  CONCLUIDO: 'ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
  RECUSADO: 'ring-1 ring-inset bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25',
};

export const prioridadeLabel: Record<Prioridade, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

export const prioridadeColor: Record<Prioridade, string> = {
  BAIXA: 'ring-1 ring-inset bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
  MEDIA: 'ring-1 ring-inset bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  ALTA: 'ring-1 ring-inset bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/25',
  CRITICA: 'ring-1 ring-inset bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25',
};

export const roleLabel: Record<Role, string> = {
  CONDOMINO: 'Condômino',
  PRESTADOR: 'Prestador de Serviços',
  SINDICO: 'Síndico',
  ADMINISTRADOR: 'Administrador',
};

export const roleColor: Record<Role, string> = {
  CONDOMINO: 'ring-1 ring-inset bg-surface-muted text-muted ring-line',
  PRESTADOR: 'ring-1 ring-inset bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/25',
  SINDICO: 'ring-1 ring-inset bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  ADMINISTRADOR: 'ring-1 ring-inset bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/25',
};

export const categoriaLabel: Record<Categoria, string> = {
  ELETRICA: 'Elétrica',
  HIDRAULICA: 'Hidráulica',
  CLIMATIZACAO: 'Climatização',
  MOBILIARIO: 'Mobiliário',
  ESTRUTURAL: 'Estrutural',
  OUTROS: 'Outros',
};

export function formatarData(iso?: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function tempoRelativo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 60) return `${min} min atrás`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `${horas} h atrás`;
  const dias = Math.floor(horas / 24);
  return `${dias} dia${dias > 1 ? 's' : ''} atrás`;
}

export function iniciais(nome: string): string {
  return nome
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const AVATAR_CORES = [
  'bg-brand-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-purple-600',
  'bg-rose-600',
];

export function avatarCor(nome: string): string {
  const soma = nome
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_CORES[soma % AVATAR_CORES.length];
}

const MOEDA = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

// Valores monetários trafegam em centavos (inteiro) para evitar erro de ponto
// flutuante; só a exibição converte para reais. Ausente conta como zero.
export function formatarMoeda(centavos?: number | null): string {
  return MOEDA.format((typeof centavos === 'number' ? centavos : 0) / 100);
}

export function parseMoedaParaCentavos(texto: string): number {
  const limpo = texto.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  const num = Number(limpo);
  if (Number.isNaN(num)) return 0;
  return Math.round(num * 100);
}

// Até R$ 9.999.999.999,99 — acima disso o número perderia precisão.
const MAX_DIGITOS_MOEDA = 12;

// Lê o texto digitado como em caixa eletrônico: cada dígito entra pela direita
// ("1" → R$ 0,01, "1234" → R$ 12,34). Qualquer outro caractere é ignorado.
export function centavosDeDigitos(texto: string): number {
  const digitos = texto.replace(/\D/g, '').slice(0, MAX_DIGITOS_MOEDA);
  return digitos ? Number(digitos) : 0;
}

// Filtro de campos numéricos (nº da nota, série, documentos): mantém só os
// dígitos, cortando no limite quando informado.
export function apenasDigitos(texto: string, limite?: number): string {
  const digitos = texto.replace(/\D/g, '');
  return limite === undefined ? digitos : digitos.slice(0, limite);
}

// Máscara que acompanha a digitação: até 11 dígitos é CPF (000.000.000-00);
// a partir de 12 vira CNPJ (00.000.000/0000-00).
export function formatarCpfCnpj(texto: string): string {
  const d = apenasDigitos(texto, 14);
  if (d.length <= 11) {
    return d
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, '$1.$2.$3/$4-$5');
}

function validarCpf(digitos: string): boolean {
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;

  const calcularDigito = (posicao: number) => {
    let soma = 0;
    for (let i = 0; i < posicao; i += 1) {
      soma += Number(digitos[i]) * (posicao + 1 - i);
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  return (
    calcularDigito(9) === Number(digitos[9]) &&
    calcularDigito(10) === Number(digitos[10])
  );
}

function validarCnpj(digitos: string): boolean {
  if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) return false;

  const calcularDigito = (pesos: number[]) => {
    const soma = pesos.reduce(
      (total, peso, i) => total + Number(digitos[i]) * peso,
      0,
    );
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  return (
    calcularDigito([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) ===
      Number(digitos[12]) &&
    calcularDigito([6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) ===
      Number(digitos[13])
  );
}

// Valida CPF ou CNPJ pelos dígitos verificadores. O campo aceita documento
// formatado; letras e outros símbolos invalidam o valor.
export function validarCpfCnpj(texto: string): boolean {
  if (!/^[\d.\-/\s]*$/.test(texto)) return false;
  const digitos = apenasDigitos(texto);
  if (digitos.length === 11) return validarCpf(digitos);
  if (digitos.length === 14) return validarCnpj(digitos);
  return false;
}

// Chave de acesso da NF-e/NFC-e: 44 dígitos, exibidos em blocos de 4.
export function formatarChaveNFe(texto: string): string {
  return apenasDigitos(texto, 44).replace(/(\d{4})(?=\d)/g, '$1 ');
}

// Data de hoje (ou da data dada) no formato do <input type="date">, no fuso
// local — toISOString() usaria UTC e viraria o dia antes da meia-noite.
export function dataLocalIso(data: Date = new Date()): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export interface SugestaoClassificacao {
  motivos: string[];
  justificativa?: string | null;
}

export interface SugestaoVisivel {
  motivos: string[];
  justificativa?: string;
}

const LIMITE_MOTIVO_CHIP = 80;

function chaveTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function prepararSugestaoClassificacao({
  motivos,
  justificativa,
}: SugestaoClassificacao): SugestaoVisivel {
  const justificativaLimpa = justificativa?.trim() || undefined;
  const chaveJustificativa = justificativaLimpa
    ? chaveTexto(justificativaLimpa)
    : '';
  const vistos = new Set<string>();

  return {
    motivos: motivos
      .map((motivo) => motivo.trim())
      .filter((motivo) => {
        if (!motivo) return false;
        const chave = chaveTexto(motivo);
        if (!chave || vistos.has(chave)) return false;
        vistos.add(chave);
        if (!chaveJustificativa) return true;
        if (chave === chaveJustificativa) return false;
        return motivo.length < LIMITE_MOTIVO_CHIP;
      }),
    justificativa: justificativaLimpa,
  };
}

export interface Pagina<T> {
  itens: T[];
  pagina: number;
  totalPaginas: number;
  total: number;
}

// Paginação no cliente: a API ainda devolve a lista inteira. A página pedida é
// corrigida para o intervalo válido (ex.: após um filtro reduzir a lista).
export function paginar<T>(itens: T[], pagina: number, porPagina: number): Pagina<T> {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (atual - 1) * porPagina;
  return {
    itens: itens.slice(inicio, inicio + porPagina),
    pagina: atual,
    totalPaginas,
    total: itens.length,
  };
}

// Detalhe exibido para o prestador que ainda não tem um (mesmo padrão do backend).
export const DETALHE_PADRAO_PRESTADOR = 'Manutenção';
