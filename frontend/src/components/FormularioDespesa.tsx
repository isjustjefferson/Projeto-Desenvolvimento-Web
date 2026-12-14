import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import {
  CameraIcon,
  CaretDownIcon,
  UploadSimpleIcon,
} from './icones';
import type { CriarDespesaInput } from '../api/despesas';
import type { ResultadoOcr } from '../api/ocr';
import { extrairCamposNota } from '../extrairCamposNota';
import {
  apenasDigitos,
  categoriaDespesaLabel,
  dataLocalIso,
  formaPagamentoLabel,
  formatarChaveNFe,
  formatarCpfCnpj,
  pagoPorLabel,
  validarCpfCnpj,
} from '../helpers';
import { comprimirImagemArquivo, lerComoDataUrl } from '../imagem';
import { extrairChaveNFe, lerQrCodeDeImagem, tipoDaChave } from '../qrcode';
import type {
  CategoriaDespesa,
  FormaPagamento,
  PagoPor,
  TipoDocumentoFiscal,
} from '../types';
import { AnaliseOcrRascunho } from './AnaliseOcrRascunho';
import { CampoMoeda } from './CampoMoeda';
import { LeitorQrCode } from './LeitorQrCode';

type Anexo = NonNullable<CriarDespesaInput['anexos']>[number];
type AnexoArquivo = Omit<Anexo, 'tipoDocumentoFiscal' | 'chaveNFe'>;
type AnexoLocal = { id: number; dados: AnexoArquivo };

const categoriasDespesa: CategoriaDespesa[] = [
  'MATERIAL',
  'MAO_DE_OBRA',
  'SERVICO_TERCEIRO',
  'DESLOCAMENTO',
  'OUTROS',
];

// Limites iguais aos validados pelo backend (CriarDespesaDto)
const MAX_DESCRICAO = 500;
const MAX_FORNECEDOR = 200;
const MAX_DIGITOS_NOTA = 15;
const MAX_DIGITOS_SERIE = 3;
const DIGITOS_CHAVE_NFE = 44;
const MAX_ANEXOS = 5;
const MAX_BYTES_ANEXO = 5 * 1024 * 1024;
const TIPOS_ANEXO = ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'];

// Só NF-e e NFC-e têm chave de acesso de 44 dígitos
const TEM_CHAVE: TipoDocumentoFiscal[] = ['NFE', 'NFCE'];

interface Props {
  chamadoId: number;
  salvando: boolean;
  onSalvar: (input: CriarDespesaInput) => void | Promise<void>;
}

// Formulário de "Adicionar despesa": cada campo já aceita só o formato que a API
// espera (valor em centavos, documento e nota só com dígitos, data até hoje).
export function FormularioDespesa({ chamadoId, salvando, onSalvar }: Props) {
  const id = useId();
  const [categoria, setCategoria] = useState<CategoriaDespesa>('MATERIAL');
  const [descricao, setDescricao] = useState('');
  const [valorCentavos, setValorCentavos] = useState(0);
  const [fornecedor, setFornecedor] = useState('');
  const [documento, setDocumento] = useState('');
  const [numeroNota, setNumeroNota] = useState('');
  const [serie, setSerie] = useState('');
  const [dataEmissao, setDataEmissao] = useState('');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento | ''>('');
  const [pagoPor, setPagoPor] = useState<PagoPor | ''>('');
  const [tipoDoc, setTipoDoc] = useState<TipoDocumentoFiscal | ''>('');
  const tipoDocAtual = useRef<TipoDocumentoFiscal | ''>('');
  const [chaveNFe, setChaveNFe] = useState('');
  const chaveAtual = useRef('');
  const [anexos, setAnexos] = useState<AnexoLocal[]>([]);
  const [preenchimentoAberto, setPreenchimentoAberto] = useState(false);
  const proximoAnexoId = useRef(0);
  const [preparandoAnexo, setPreparandoAnexo] = useState(false);
  const preparoEmAndamento = useRef(false);
  const [lendoQr, setLendoQr] = useState(false);
  const [erro, setErro] = useState('');

  const hoje = dataLocalIso();
  const temChave = tipoDoc !== '' && TEM_CHAVE.includes(tipoDoc);
  const podeSalvar =
    Boolean(descricao.trim()) && valorCentavos > 0 && !salvando && !preparandoAnexo;

  const atualizarTipoDoc = useCallback((tipo: TipoDocumentoFiscal | '') => {
    tipoDocAtual.current = tipo;
    setTipoDoc(tipo);
  }, []);

  const atualizarChave = useCallback((valor: string) => {
    const chaveFormatada = formatarChaveNFe(valor);
    chaveAtual.current = chaveFormatada;
    setChaveNFe(chaveFormatada);
  }, []);

  // Preenche tipo de documento e chave a partir do texto de um QR Code. Sem
  // `avisar`, um QR que não é de nota é ignorado em silêncio (foto anexada).
  function aplicarQrCode(texto: string, avisar = true) {
    const chave = extrairChaveNFe(texto);
    const tipo = chave ? tipoDaChave(chave) : null;
    if (!chave || !tipo) {
      if (avisar) {
        toast.error('Este QR Code não traz a chave de acesso de uma NF-e ou NFC-e.');
      }
      return;
    }
    atualizarTipoDoc(tipo);
    atualizarChave(chave);
    toast.success('Chave de acesso preenchida pelo QR Code da nota.');
  }

  async function adicionarAnexo(arquivo: File) {
    if (preparoEmAndamento.current || salvando) return;
    const mime = arquivo.type || 'application/octet-stream';
    if (!TIPOS_ANEXO.includes(mime)) {
      toast.error('Tipo de arquivo não permitido.');
      return;
    }
    if (anexos.length >= MAX_ANEXOS) {
      toast.error('Máximo de 5 anexos por despesa.');
      return;
    }
    const ehImagem = mime.startsWith('image/');
    if (!ehImagem && arquivo.size > MAX_BYTES_ANEXO) {
      toast.error('O PDF excede o limite de 5 MB.');
      return;
    }
    preparoEmAndamento.current = true;
    setPreparandoAnexo(true);
    try {
      const anexo = arquivo.size > MAX_BYTES_ANEXO
        ? await comprimirImagemArquivo(arquivo)
        : arquivo;
      if (anexo.size > MAX_BYTES_ANEXO) {
        toast.error('Não foi possível reduzir a foto para 5 MB. Tente tirar outra.');
        return;
      }
      const conteudo = await lerComoDataUrl(anexo);
      const anexoId = proximoAnexoId.current++;
      setAnexos((prev) => [
        ...prev,
        {
          id: anexoId,
          dados: {
            tipo: ehImagem ? 'COMPROVANTE_PAGAMENTO' : 'NOTA_FISCAL',
            nomeArquivo: anexo.name,
            mimeType: anexo.type,
            tamanhoBytes: anexo.size,
            conteudo,
          },
        },
      ]);

      if (ehImagem && !apenasDigitos(chaveAtual.current)) {
        void lerQrCodeDeImagem(anexo).then((texto) => {
          if (texto && !apenasDigitos(chaveAtual.current)) aplicarQrCode(texto, false);
        });
      }
    } catch {
      toast.error(ehImagem ? 'Não foi possível preparar a foto. Tente tirar outra.' : 'Não foi possível ler o PDF.');
    } finally {
      preparoEmAndamento.current = false;
      setPreparandoAnexo(false);
    }
  }

  const registrarResultado = useCallback((anexoId: number, resultado: ResultadoOcr) => {
    const {
      descricao, valorCentavos, fornecedor, documento, numeroNota, serie,
      dataEmissao, formaPagamento, tipoDoc, chaveNFe,
    } = extrairCamposNota(resultado);
    const ocrExtraidoEm = new Date().toISOString();
    setAnexos((prev) =>
      prev.map((anexo) => anexo.id === anexoId ? {
        ...anexo,
        dados: {
          ...anexo.dados,
          valorTotalCentavos: valorCentavos,
          textoOcr: resultado.texto,
          ocrExtraidoEm,
        },
      } : anexo),
    );
    if (descricao) setDescricao((atual) => atual.trim() ? atual : descricao.slice(0, MAX_DESCRICAO));
    if (valorCentavos) setValorCentavos((atual) => atual || valorCentavos);
    if (fornecedor) setFornecedor((atual) => atual.trim() ? atual : fornecedor.slice(0, MAX_FORNECEDOR));
    if (documento && validarCpfCnpj(documento)) {
      setDocumento((atual) => atual || formatarCpfCnpj(documento));
    }
    if (numeroNota) setNumeroNota((atual) => atual || apenasDigitos(numeroNota, MAX_DIGITOS_NOTA));
    if (serie) setSerie((atual) => atual || apenasDigitos(serie, MAX_DIGITOS_SERIE));
    if (dataEmissao && dataEmissao <= dataLocalIso()) {
      setDataEmissao((atual) => atual || dataEmissao);
    }
    if (formaPagamento) setFormaPagamento((atual) => atual || formaPagamento);
    if (tipoDoc && !tipoDocAtual.current) atualizarTipoDoc(tipoDoc);
    if (chaveNFe && tipoDaChave(chaveNFe) === tipoDocAtual.current && !apenasDigitos(chaveAtual.current)) {
      atualizarChave(chaveNFe);
    }
  }, [atualizarChave, atualizarTipoDoc]);

  // Devolve a mensagem do primeiro problema encontrado, ou '' se está tudo certo
  function validar(): string {
    const digitosDocumento = apenasDigitos(documento).length;
    if (
      digitosDocumento > 0 &&
      digitosDocumento !== 11 &&
      digitosDocumento !== 14
    ) {
      return 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) completo.';
    }
    if (digitosDocumento > 0 && !validarCpfCnpj(documento)) {
      return 'CPF/CNPJ inválido. Confira os dígitos informados.';
    }
    if (dataEmissao && dataEmissao > hoje) {
      return 'A data de emissão não pode ser no futuro.';
    }
    const digitosChave = apenasDigitos(chaveNFe);
    if (temChave && digitosChave) {
      if (digitosChave.length !== DIGITOS_CHAVE_NFE) {
        return 'A chave de acesso deve ter 44 dígitos.';
      }
      if (anexos.length === 0) {
        return 'Anexe a nota para registrar a chave de acesso.';
      }
    }
    return '';
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!podeSalvar || preparoEmAndamento.current) return;
    const problema = validar();
    setErro(problema);
    if (problema) return;

    const chave = temChave ? apenasDigitos(chaveNFe) || undefined : undefined;
    await onSalvar({
      categoria,
      descricao: descricao.trim(),
      valorCentavos,
      fornecedor: fornecedor.trim() || undefined,
      cnpj: documento || undefined,
      numeroNota: numeroNota || undefined,
      serie: serie || undefined,
      dataEmissao: dataEmissao || undefined,
      formaPagamento: formaPagamento || undefined,
      pagoPor: pagoPor || undefined,
      // O tipo de documento e a chave valem para todos os anexos desta despesa
      anexos: anexos.map(({ dados }) => ({
        ...dados,
        tipoDocumentoFiscal: tipoDoc || undefined,
        chaveNFe: chave,
      })),
    });
  }

  return (
    <form onSubmit={(e) => void salvar(e)} className="space-y-3" noValidate>
      <section className="rounded-lg border border-line p-3">
        <button
          type="button"
          className="btn-secondary w-full justify-between"
          aria-expanded={preenchimentoAberto}
          aria-controls={`${id}-preenchimento`}
          onClick={() => setPreenchimentoAberto((aberto) => !aberto)}
        >
          Preenchimento automático
          <CaretDownIcon aria-hidden="true" className={preenchimentoAberto ? 'h-4 w-4 rotate-180' : 'h-4 w-4'} />
        </button>
        <div id={`${id}-preenchimento`} className="mt-2" hidden={!preenchimentoAberto}>
          <label className="btn-secondary inline-flex cursor-pointer !px-2 !py-1 text-xs">
            <UploadSimpleIcon className="h-3 w-3" /> Adicionar foto ou PDF
            <input
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              disabled={preparandoAnexo || salvando}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void adicionarAnexo(f);
                e.target.value = '';
              }}
            />
          </label>
          {preparandoAnexo && <p role="status" className="mt-1 text-xs text-muted">Preparando anexo…</p>}
          {anexos.length > 0 && (
            <div className="mt-2 space-y-1">
              {anexos.map(({ id: anexoId, dados: a }) => (
                <div key={anexoId} className="space-y-1 rounded bg-surface-muted px-2 py-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate">{a.nomeArquivo}</span>
                    <button
                      type="button"
                      onClick={() => setAnexos((prev) => prev.filter((anexo) => anexo.id !== anexoId))}
                      className="shrink-0 text-red-500 dark:text-red-400"
                    >
                      Remover
                    </button>
                  </div>
                  {a.mimeType.startsWith('image/') && (
                    <AnaliseOcrRascunho
                      chamadoId={chamadoId}
                      anexoId={anexoId}
                      foto={a}
                      onResultado={registrarResultado}
                    />
                  )}
                  {a.ocrExtraidoEm && <p role="status">Confira os dados da nota antes de salvar.</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      <div>
        <label htmlFor={`${id}-categoria`} className="label">
          Categoria
        </label>
        <select
          id={`${id}-categoria`}
          className="input"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value as CategoriaDespesa)}
        >
          {categoriasDespesa.map((c) => (
            <option key={c} value={c}>
              {categoriaDespesaLabel[c]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-descricao`} className="label">
          Descrição
        </label>
        <input
          id={`${id}-descricao`}
          className="input"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          maxLength={MAX_DESCRICAO}
          placeholder="Ex: Compra de fios e disjuntor"
        />
      </div>
      <div>
        <label htmlFor={`${id}-valor`} className="label">
          Valor (R$)
        </label>
        <CampoMoeda
          id={`${id}-valor`}
          value={valorCentavos}
          onChange={setValorCentavos}
          placeholder="R$ 0,00"
        />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-fornecedor`} className="label">
            Fornecedor
          </label>
          <input
            id={`${id}-fornecedor`}
            className="input"
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
            maxLength={MAX_FORNECEDOR}
            placeholder="Ex: Casa das Ferragens Ltda"
          />
        </div>
        <div>
          <label htmlFor={`${id}-documento`} className="label">
            CPF/CNPJ do fornecedor
          </label>
          <input
            id={`${id}-documento`}
            className="input"
            inputMode="numeric"
            value={documento}
            onChange={(e) => setDocumento(formatarCpfCnpj(e.target.value))}
            placeholder="000.000.000-00 ou 00.000.000/0000-00"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={`${id}-nota`} className="label">
            Nº da nota
          </label>
          <input
            id={`${id}-nota`}
            className="input"
            inputMode="numeric"
            value={numeroNota}
            onChange={(e) =>
              setNumeroNota(apenasDigitos(e.target.value, MAX_DIGITOS_NOTA))
            }
            placeholder="Ex: 123456"
          />
        </div>
        <div>
          <label htmlFor={`${id}-serie`} className="label">
            Série
          </label>
          <input
            id={`${id}-serie`}
            className="input"
            inputMode="numeric"
            value={serie}
            onChange={(e) =>
              setSerie(apenasDigitos(e.target.value, MAX_DIGITOS_SERIE))
            }
            placeholder="Ex: 1"
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-data`} className="label">
          Data de emissão
        </label>
        <input
          id={`${id}-data`}
          type="date"
          className="input"
          value={dataEmissao}
          max={hoje}
          onChange={(e) => setDataEmissao(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-pagamento`} className="label">
            Forma de pagamento
          </label>
          <select
            id={`${id}-pagamento`}
            className="input"
            value={formaPagamento}
            onChange={(e) =>
              setFormaPagamento(e.target.value as FormaPagamento | '')
            }
          >
            <option value="">Não informar</option>
            {(Object.keys(formaPagamentoLabel) as FormaPagamento[]).map((f) => (
              <option key={f} value={f}>
                {formaPagamentoLabel[f]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-pago-por`} className="label">
            Pago por
          </label>
          <select
            id={`${id}-pago-por`}
            className="input"
            value={pagoPor}
            onChange={(e) => setPagoPor(e.target.value as PagoPor | '')}
          >
            <option value="">Não informar</option>
            {(Object.keys(pagoPorLabel) as PagoPor[]).map((p) => (
              <option key={p} value={p}>
                {pagoPorLabel[p]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <span className="label">QR Code da nota (NFC-e)</span>
        {lendoQr ? (
          <LeitorQrCode
            onLido={(texto) => {
              setLendoQr(false);
              aplicarQrCode(texto);
            }}
            onFechar={() => setLendoQr(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setLendoQr(true)}
            className="btn-secondary w-full"
          >
            <CameraIcon className="h-4 w-4" /> Ler QR Code com a câmera
          </button>
        )}
        <p className="mt-1 text-xs text-muted">
          Sem câmera? Anexe uma foto da nota abaixo: o QR Code é lido da imagem.
        </p>
      </div>
      <div>
        <label htmlFor={`${id}-tipo-doc`} className="label">
          Tipo de documento fiscal (opcional)
        </label>
        <select
          id={`${id}-tipo-doc`}
          className="input"
          value={tipoDoc}
          onChange={(e) =>
            atualizarTipoDoc(e.target.value as TipoDocumentoFiscal | '')
          }
        >
          <option value="">Não classificar</option>
          <option value="NFE">NF-e (NFe)</option>
          <option value="NFSE">NFS-e</option>
          <option value="NFCE">NFC-e</option>
          <option value="CUPOM_FISCAL">Cupom Fiscal</option>
          <option value="RECIBO">Recibo</option>
          <option value="BOLETO_COMPROVANTE">Comprovante/Boleto</option>
          <option value="OUTRO">Outro</option>
        </select>
      </div>
      {temChave && (
        <div>
          <label htmlFor={`${id}-chave`} className="label">
            Chave de acesso (44 dígitos)
          </label>
          <input
            id={`${id}-chave`}
            className="input font-mono text-xs"
            inputMode="numeric"
            value={chaveNFe}
            onChange={(e) => atualizarChave(e.target.value)}
            placeholder="0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 0000"
          />
          <p className="mt-1 text-xs text-muted">
            Fica registrada junto com os anexos da nota.
          </p>
        </div>
      )}
      {erro && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          {erro}
        </div>
      )}
      <button
        type="submit"
        className="btn-primary w-full"
        disabled={!podeSalvar}
      >
        {salvando ? 'Salvando…' : 'Salvar despesa'}
      </button>
    </form>
  );
}
