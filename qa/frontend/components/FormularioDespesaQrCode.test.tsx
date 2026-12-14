import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { FormularioDespesa } from '../../../frontend/src/components/FormularioDespesa';

// Chave de NFC-e (modelo 65 nos dígitos 21-22)
const CHAVE = '35261112345678000190650010000001231000012345';
const QR_NFCE = `https://www.nfce.fazenda.sp.gov.br/qrcode?p=${CHAVE}|2|1|1|ABC123`;

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// A câmera é substituída por um botão que simula a leitura do texto informado
const leitura = vi.hoisted(() => ({ texto: '' }));
vi.mock('../../../frontend/src/components/LeitorQrCode', () => ({
  LeitorQrCode: ({ onLido }: { onLido: (t: string) => void }) => (
    <button type="button" onClick={() => onLido(leitura.texto)}>
      simular leitura
    </button>
  ),
}));

function renderFormulario() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <FormularioDespesa chamadoId={27} salvando={false} onSalvar={vi.fn()} />
    </QueryClientProvider>,
  );
  return {
    usuario: userEvent.setup(),
    tipoDoc: () =>
      screen.getByLabelText<HTMLSelectElement>(
        'Tipo de documento fiscal (opcional)',
      ),
    chave: () => screen.queryByLabelText<HTMLInputElement>(/Chave de acesso/),
  };
}

beforeEach(() => {
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

describe('FormularioDespesa — QR Code pela câmera', () => {
  it('preenche a chave e o tipo de documento a partir do QR da NFC-e', async () => {
    leitura.texto = QR_NFCE;
    const { usuario, tipoDoc, chave } = renderFormulario();

    await usuario.click(
      screen.getByRole('button', { name: /Ler QR Code com a câmera/ }),
    );
    await usuario.click(
      screen.getByRole('button', { name: 'simular leitura' }),
    );

    expect(tipoDoc().value).toBe('NFCE');
    expect(chave()?.value).toBe(CHAVE.replace(/(\d{4})(?=\d)/g, '$1 '));
    expect(toast.success).toHaveBeenCalled();
    // o leitor fecha depois de ler
    expect(
      screen.queryByRole('button', { name: 'simular leitura' }),
    ).not.toBeInTheDocument();
  });

  it('avisa quando o QR lido não é de nota fiscal', async () => {
    leitura.texto = 'https://exemplo.com.br/promocao';
    const { usuario, tipoDoc, chave } = renderFormulario();

    await usuario.click(
      screen.getByRole('button', { name: /Ler QR Code com a câmera/ }),
    );
    await usuario.click(
      screen.getByRole('button', { name: 'simular leitura' }),
    );

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/não traz a chave de acesso/),
    );
    expect(tipoDoc().value).toBe('');
    expect(chave()).not.toBeInTheDocument();
  });
});
