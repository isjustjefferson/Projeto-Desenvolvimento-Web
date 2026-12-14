import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FormularioDespesa } from "../../../frontend/src/components/FormularioDespesa";
import { ApiError, get, post } from "../../../frontend/src/api/client";

vi.mock("../../../frontend/src/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../frontend/src/api/client")>()),
  get: vi.fn(),
  post: vi.fn(),
}));

const semNbsp = (s: string) => s.replace(/\u00a0/g, " ");

const onSalvar = vi.fn();

async function campoDeAnexo(usuario: ReturnType<typeof userEvent.setup>) {
  const botao = screen.getByRole("button", { name: "Preenchimento automático" });
  if (botao.getAttribute("aria-expanded") === "false") await usuario.click(botao);
  return screen.getByLabelText(/Adicionar foto ou PDF/);
}

function renderFormulario() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <FormularioDespesa chamadoId={27} salvando={false} onSalvar={onSalvar} />
    </QueryClientProvider>,
  );
  return {
    usuario: userEvent.setup(),
    campo: (rotulo: string | RegExp) =>
      screen.getByLabelText<HTMLInputElement>(rotulo),
    salvar: () => screen.getByRole("button", { name: /Salvar despesa/ }),
  };
}

beforeEach(() => {
  onSalvar.mockReset();
  vi.mocked(get).mockReset();
  vi.mocked(post).mockReset();
});

describe("FormularioDespesa — PaddleOCR", () => {
  const caminho = "/chamados/27/despesas/ocr";

  it("analisa antes de salvar, preenche campos vazios e preserva os valores digitados", async () => {
    vi.mocked(post).mockResolvedValue({
      habilitado: true,
      trabalho: { id: 17, estado: "PENDENTE", resultado: null },
    });
    vi.mocked(get).mockResolvedValue({
      habilitado: true,
      trabalho: {
        id: 17, estado: "CONCLUIDO",
        resultado: { texto: "TOTAL\nR$\n99,60", itens: [{ descricao: "Fita isolante", valor: "99,60" }] },
      },
    });
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Material de manutenção");
    await usuario.upload(
      await campoDeAnexo(usuario),
      new File(["jpeg"], "nota.jpg", { type: "image/jpeg" }),
    );
    await usuario.click(await screen.findByRole("button", { name: "Ler com PaddleOCR" }));
    expect(await screen.findByText(/Fita isolante · Valor 99,60/)).toBeInTheDocument();
    expect(campo("Descrição")).toHaveValue("Material de manutenção");
    expect(semNbsp(campo("Valor (R$)").value)).toBe("R$ 99,60");
    expect(post).toHaveBeenCalledWith(
      caminho,
      { mimeType: "image/jpeg", conteudo: "data:image/jpeg;base64,anBlZw==" },
      expect.anything(),
      expect.any(AbortSignal),
    );
    expect(get).toHaveBeenCalledWith(
      caminho + "/17", expect.anything(), expect.any(AbortSignal),
    );
    expect(onSalvar).not.toHaveBeenCalled();

    await usuario.click(salvar());
    expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({
      valorCentavos: 9960,
      anexos: [expect.objectContaining({
        valorTotalCentavos: 9960, textoOcr: "TOTAL\nR$\n99,60",
      })],
    }));
  });

  it("mantém o salvamento manual quando PaddleOCR está indisponível", async () => {
    vi.mocked(post).mockRejectedValue(new ApiError("PaddleOCR indisponível.", 503));
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Compra de fios");
    await usuario.type(campo("Valor (R$)"), "5000");
    await usuario.upload(
      await campoDeAnexo(usuario),
      new File(["jpeg"], "nota.jpg", { type: "image/jpeg" }),
    );
    await usuario.click(await screen.findByRole("button", { name: "Ler com PaddleOCR" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/preencher o valor manualmente/);
    await usuario.click(salvar());
    expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({ valorCentavos: 5000 }));
  });
});

describe("FormularioDespesa — salvar", () => {
  it("envia todos os campos preenchidos no formato da API", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.selectOptions(campo("Categoria"), "MAO_DE_OBRA");
    await usuario.type(campo("Descrição"), "  Troca do disjuntor  ");
    await usuario.type(campo("Valor (R$)"), "25050");
    await usuario.type(campo("Fornecedor"), "Casa das Ferragens");
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "12345678000195");
    await usuario.type(campo("Nº da nota"), "4567");
    await usuario.type(campo("Série"), "1");
    fireEvent.change(campo("Data de emissão"), {
      target: { value: "2026-01-10" },
    });
    await usuario.selectOptions(campo("Forma de pagamento"), "PIX");
    await usuario.selectOptions(campo("Pago por"), "EMPRESA");
    await usuario.click(salvar());

    expect(onSalvar).toHaveBeenCalledWith({
      categoria: "MAO_DE_OBRA",
      descricao: "Troca do disjuntor",
      valorCentavos: 25050,
      fornecedor: "Casa das Ferragens",
      cnpj: "12.345.678/0001-95",
      numeroNota: "4567",
      serie: "1",
      dataEmissao: "2026-01-10",
      formaPagamento: "PIX",
      pagoPor: "EMPRESA",
      anexos: [],
    });
  });

  it("bloqueia CPF e CNPJ com dígito verificador inválido", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Tinta");
    await usuario.type(campo("Valor (R$)"), "5000");
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "52998224726");
    await usuario.click(salvar());

    expect(screen.getByRole("alert")).toHaveTextContent(/CPF\/CNPJ inválido/);
    expect(onSalvar).not.toHaveBeenCalled();

    await usuario.clear(campo("CPF/CNPJ do fornecedor"));
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "12345678000190");
    await usuario.click(salvar());

    expect(screen.getByRole("alert")).toHaveTextContent(/CPF\/CNPJ inválido/);
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it("exige chave com 44 dígitos e um anexo, e envia a chave no anexo", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Fios");
    await usuario.type(campo("Valor (R$)"), "5000");
    await usuario.selectOptions(
      campo("Tipo de documento fiscal (opcional)"),
      "NFE",
    );

    await usuario.type(campo(/Chave de acesso/), "1234");
    await usuario.click(salvar());
    expect(screen.getByRole("alert")).toHaveTextContent(/44 dígitos/);

    await usuario.clear(campo(/Chave de acesso/));
    await usuario.type(campo(/Chave de acesso/), "3".repeat(44));
    await usuario.click(salvar());
    expect(screen.getByRole("alert")).toHaveTextContent(/Anexe a nota/);
    expect(onSalvar).not.toHaveBeenCalled();

    const pdf = new File(["%PDF"], "nota.pdf", { type: "application/pdf" });
    await usuario.upload(await campoDeAnexo(usuario), pdf);
    await screen.findByText("nota.pdf");
    await usuario.click(salvar());

    const enviado = onSalvar.mock.calls[0][0];
    expect(enviado.anexos).toHaveLength(1);
    expect(enviado.anexos[0]).toMatchObject({
      tipo: "NOTA_FISCAL",
      tipoDocumentoFiscal: "NFE",
      chaveNFe: "3".repeat(44),
      nomeArquivo: "nota.pdf",
      mimeType: "application/pdf",
    });
  });
});
