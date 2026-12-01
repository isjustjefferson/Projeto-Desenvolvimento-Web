import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dataLocalIso } from "../../../frontend/src/helpers";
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

  it("abre o único controle de anexos antes dos campos da despesa", async () => {
    const { usuario, campo } = renderFormulario();
    const botao = screen.getByRole("button", { name: "Preenchimento automático" });
    const rotulo = screen.getByText("Adicionar foto ou PDF");
    expect(botao.compareDocumentPosition(campo("Descrição"))
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(rotulo).not.toBeVisible();
    await usuario.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(rotulo).toBeVisible();
  });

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

  it("preserva o tipo escolhido e deixa vazia uma chave de modelo diferente", async () => {
    vi.mocked(post).mockResolvedValue({
      habilitado: true,
      trabalho: {
        id: 17, estado: "CONCLUIDO",
        resultado: {
          texto: "Chave de acesso: 35261112345678000190650010000001231000012345\nTOTAL 99,60",
          itens: [],
        },
      },
    });
    const { usuario, campo } = renderFormulario();
    const tipo = campo("Tipo de documento fiscal (opcional)");
    await usuario.selectOptions(tipo, "NFE");
    await usuario.upload(
      await campoDeAnexo(usuario),
      new File(["jpeg"], "nota.jpg", { type: "image/jpeg" }),
    );
    await usuario.click(await screen.findByRole("button", { name: "Ler com PaddleOCR" }));
    await waitFor(() => expect(semNbsp(campo("Valor (R$)").value)).toBe("R$ 99,60"));
    expect(tipo).toHaveValue("NFE");
    expect(campo(/Chave de acesso/)).toHaveValue("");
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

  it("cancela a consulta ao remover a foto sem afetar o próximo anexo", async () => {
    vi.mocked(post).mockResolvedValue({
      habilitado: true,
      trabalho: { id: 17, estado: "PENDENTE", resultado: null },
    });
    vi.mocked(get).mockImplementation((_rota, _schema, signal) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      }),
    );
    const { usuario } = renderFormulario();
    const anexar = await campoDeAnexo(usuario);
    await usuario.upload(anexar, new File(["jpeg"], "primeira.jpg", { type: "image/jpeg" }));
    await usuario.click(await screen.findByRole("button", { name: "Ler com PaddleOCR" }));
    await waitFor(() => expect(get).toHaveBeenCalled());
    const signal = vi.mocked(get).mock.calls[0][2];
    await usuario.upload(anexar, new File(["jpeg"], "segunda.jpg", { type: "image/jpeg" }));
    await screen.findByText("segunda.jpg");

    await usuario.click(screen.getAllByRole("button", { name: "Remover" })[0]);
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText("primeira.jpg")).not.toBeInTheDocument();
    expect(screen.getByText("segunda.jpg")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ler com PaddleOCR" })).toBeEnabled();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("FormularioDespesa — campos", () => {
  it("formata o valor em R$ enquanto digita", async () => {
    const { usuario, campo } = renderFormulario();
    await usuario.type(campo("Valor (R$)"), "15000");
    expect(semNbsp(campo("Valor (R$)").value)).toBe("R$ 150,00");
    expect(campo("Valor (R$)")).toHaveAttribute("inputmode", "numeric");
  });

  it("nº da nota e série aceitam só dígitos, com teclado numérico", async () => {
    const { usuario, campo } = renderFormulario();
    await usuario.type(campo("Nº da nota"), "12a3-4");
    await usuario.type(campo("Série"), "12345");
    expect(campo("Nº da nota").value).toBe("1234");
    expect(campo("Série").value).toBe("123");
    expect(campo("Nº da nota")).toHaveAttribute("inputmode", "numeric");
  });

  it("aplica a máscara de CPF ou CNPJ conforme a quantidade de dígitos", async () => {
    const { usuario, campo } = renderFormulario();
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "12345678901");
    expect(campo("CPF/CNPJ do fornecedor").value).toBe("123.456.789-01");
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "234");
    expect(campo("CPF/CNPJ do fornecedor").value).toBe("12.345.678/9012-34");
  });

  it("não permite data de emissão futura", () => {
    const { campo } = renderFormulario();
    expect(campo("Data de emissão")).toHaveAttribute("max", dataLocalIso());
  });

  it("todo campo de texto tem placeholder", () => {
    renderFormulario();
    const campos = [
      ...document.querySelectorAll(
        'input:not([type="file"]):not([type="date"]), textarea',
      ),
    ];
    expect(campos.length).toBeGreaterThan(0);
    for (const c of campos) expect(c).toHaveAttribute("placeholder");
  });

  it("mostra a chave de acesso só para NF-e e NFC-e", async () => {
    const { usuario, campo } = renderFormulario();
    expect(screen.queryByLabelText(/Chave de acesso/)).not.toBeInTheDocument();

    await usuario.selectOptions(
      campo("Tipo de documento fiscal (opcional)"),
      "NFE",
    );
    await usuario.type(campo(/Chave de acesso/), "12345678");
    expect(campo(/Chave de acesso/).value).toBe("1234 5678");

    await usuario.selectOptions(
      campo("Tipo de documento fiscal (opcional)"),
      "RECIBO",
    );
    expect(screen.queryByLabelText(/Chave de acesso/)).not.toBeInTheDocument();
  });
});

describe("FormularioDespesa — salvar", () => {
  it("fica desabilitado sem descrição ou sem valor", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    expect(salvar()).toBeDisabled();
    await usuario.type(campo("Descrição"), "Compra de fios");
    expect(salvar()).toBeDisabled();
    await usuario.type(campo("Valor (R$)"), "1");
    expect(salvar()).toBeEnabled();
  });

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

  it("omite os campos opcionais deixados em branco", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Parafusos");
    await usuario.type(campo("Valor (R$)"), "990");
    await usuario.click(salvar());

    expect(onSalvar).toHaveBeenCalledWith({
      categoria: "MATERIAL",
      descricao: "Parafusos",
      valorCentavos: 990,
      fornecedor: undefined,
      cnpj: undefined,
      numeroNota: undefined,
      serie: undefined,
      dataEmissao: undefined,
      formaPagamento: undefined,
      pagoPor: undefined,
      anexos: [],
    });
  });

  it("reduz a foto acima de 5 MB e espera pelo anexo antes de salvar", async () => {
    const foto = new File([new Uint8Array(6 * 1024 * 1024)], "nota.png", {
      type: "image/png",
    });
    const imagem = { width: 4032, height: 3024, close: vi.fn() };
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValueOnce(imagem).mockRejectedValue(new Error("Sem QR")),
    );
    const desenhar = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: desenhar,
      fillRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    let concluir: BlobCallback | undefined;
    const codificar = vi.spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementation((callback) => { concluir = callback; });
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Compra de materiais");
    await usuario.type(campo("Valor (R$)"), "9960");
    await usuario.upload(await campoDeAnexo(usuario), foto);

    expect(screen.getByRole("status")).toHaveTextContent("Preparando anexo");
    expect(salvar()).toBeDisabled();
    expect(codificar).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.85);
    expect(desenhar).toHaveBeenCalledWith(imagem, 0, 0, 2000, 1500);
    const jpeg = new Blob([new Uint8Array([255, 216, 255, 217])], { type: "image/jpeg" });
    act(() => concluir?.(jpeg));
    expect(await screen.findByText("nota.jpg")).toBeInTheDocument();

    await usuario.click(salvar());
    expect(onSalvar).toHaveBeenCalledWith(expect.objectContaining({
      anexos: [expect.objectContaining({
        nomeArquivo: "nota.jpg",
        mimeType: "image/jpeg",
        tamanhoBytes: jpeg.size,
        conteudo: "data:image/jpeg;base64,/9j/2Q==",
      })],
    }));
  });

  it("bloqueia CPF/CNPJ incompleto", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Tinta");
    await usuario.type(campo("Valor (R$)"), "5000");
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "12345");
    await usuario.click(salvar());

    expect(screen.getByRole("alert")).toHaveTextContent(
      /CPF \(11 dígitos\) ou CNPJ \(14 dígitos\)/,
    );
    expect(onSalvar).not.toHaveBeenCalled();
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

  it("bloqueia CPF e CNPJ com dígitos repetidos", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Tinta");
    await usuario.type(campo("Valor (R$)"), "5000");
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "11111111111");
    expect(campo("CPF/CNPJ do fornecedor").value).toBe("111.111.111-11");
    await usuario.click(salvar());

    expect(screen.getByRole("alert")).toHaveTextContent(/CPF\/CNPJ inválido/);
    expect(onSalvar).not.toHaveBeenCalled();

    await usuario.clear(campo("CPF/CNPJ do fornecedor"));
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "11111111111111");
    expect(campo("CPF/CNPJ do fornecedor").value).toBe("11.111.111/1111-11");
    await usuario.click(salvar());

    expect(screen.getByRole("alert")).toHaveTextContent(/CPF\/CNPJ inválido/);
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it("aceita CPF válido formatado ao salvar", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Serviço autônomo");
    await usuario.type(campo("Valor (R$)"), "8000");
    await usuario.type(campo("CPF/CNPJ do fornecedor"), "52998224725");
    await usuario.click(salvar());

    expect(onSalvar).toHaveBeenCalledWith(
      expect.objectContaining({
        cnpj: "529.982.247-25",
      }),
    );
  });

  it("bloqueia data de emissão futura digitada à mão", async () => {
    const { usuario, campo, salvar } = renderFormulario();
    await usuario.type(campo("Descrição"), "Tinta");
    await usuario.type(campo("Valor (R$)"), "5000");
    fireEvent.change(campo("Data de emissão"), {
      target: { value: "2999-01-01" },
    });
    await usuario.click(salvar());

    expect(screen.getByRole("alert")).toHaveTextContent(
      /não pode ser no futuro/,
    );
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
