import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Categoria,
  Chamado,
  Status,
  Usuario,
} from "../../../frontend/src/types";
import type { FiltrosChamados } from "../../../frontend/src/api/chamados";
import { ChamadosLista } from "../../../frontend/src/pages/ChamadosLista";

const estado = vi.hoisted(() => ({
  usuario: null as Usuario | null,
  chamados: [] as Chamado[],
}));

vi.mock("../../../frontend/src/context/AuthContext", () => ({
  useAuth: () => ({ usuario: estado.usuario }),
}));

vi.mock("../../../frontend/src/hooks/useChamados", () => ({
  useChamados: (filtros: FiltrosChamados = {}) => {
    const filtrados = estado.chamados
      .filter((c) => !filtros.status || c.status === filtros.status)
      .filter((c) => !filtros.categoria || c.categoria === filtros.categoria)
      .filter((c) => {
        if (!filtros.q) return true;
        const termo = filtros.q.toLowerCase();
        return (
          c.titulo.toLowerCase().includes(termo) ||
          c.descricao.toLowerCase().includes(termo)
        );
      })
      .slice()
      .sort((a, b) => {
        const diff =
          new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime();
        return filtros.ordem === "desc" ? -diff : diff;
      });
    const limite = filtros.limite ?? 6;
    const totalPaginas = Math.max(1, Math.ceil(filtrados.length / limite));
    const pagina = Math.min(Math.max(1, filtros.pagina ?? 1), totalPaginas);
    const inicio = (pagina - 1) * limite;
    return {
      data: {
        chamados: filtrados.slice(inicio, inicio + limite),
        paginacao: {
          pagina,
          limite,
          total: filtrados.length,
          totalPaginas,
        },
      },
      isPending: false,
      error: null,
    };
  },
}));

vi.mock("../../../frontend/src/hooks/useUsuarios", () => ({
  useDiretorio: () => ({
    usuarios: [],
    nomeUsuario: (id: number) => `Usuário ${id}`,
  }),
}));

function criarChamado(
  id: number,
  status: Status = "EM_ANDAMENTO",
  categoria: Categoria = "ELETRICA",
): Chamado {
  const data = new Date(Date.UTC(2026, 0, 1, 0, id)).toISOString();
  return {
    id,
    titulo: `Chamado ${id}`,
    descricao: `Descrição ${id}`,
    categoria,
    local: { predio: "Bloco A" },
    status,
    prioridade: "MEDIA",
    criadoPorId: 1,
    prestadorId: null,
    criadoEm: data,
    atualizadoEm: data,
    historico: [],
  };
}

const sindico: Usuario = {
  id: 5,
  nome: "Ricardo",
  email: "ricardo@predial.com",
  role: "SINDICO",
  ativo: true,
};

function renderLista(url = "/chamados") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ChamadosLista />
    </MemoryRouter>,
  );
}

const titulos = () =>
  screen
    .getAllByRole("link", { name: /Chamado \d+/ })
    .map((l) => within(l).getByText(/^Chamado \d+$/).textContent);

// Node 25+ expõe globalThis.localStorage indefinido sem --localstorage-file,
// impedindo o jsdom de sobrescrevê-lo automaticamente no Vitest 3.
if (typeof globalThis.localStorage?.clear !== "function") {
  const dados = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return dados.size;
    },
    clear: () => dados.clear(),
    getItem: (chave) => dados.get(chave) ?? null,
    key: (indice) => [...dados.keys()][indice] ?? null,
    removeItem: (chave) => {
      dados.delete(chave);
    },
    setItem: (chave, valor) => {
      dados.set(chave, String(valor));
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
}

beforeEach(() => {
  estado.usuario = sindico;
  estado.chamados = [];
  localStorage.clear();
});

describe("ChamadosLista — paginação dinâmica", () => {
  it("combina limites 12 e 24 com filtro de categoria e alternância lista/cards", async () => {
    const usuario = userEvent.setup();
    estado.chamados = [
      ...Array.from({ length: 15 }, (_, i) =>
        criarChamado(i + 1, "EM_ANDAMENTO", "HIDRAULICA"),
      ),
      ...Array.from({ length: 15 }, (_, i) =>
        criarChamado(i + 16, "EM_ANDAMENTO", "ELETRICA"),
      ),
    ];
    renderLista();

    const seletorLimite = screen.getByLabelText("Itens por página");
    const seletorCategoria = screen.getByDisplayValue("Categoria: todas");

    await usuario.selectOptions(seletorLimite, "12");
    await usuario.click(screen.getByRole("button", { name: /Próxima/ }));
    expect(screen.getByText(/Página 2 de 3 · 30 chamados/)).toBeInTheDocument();

    // Filtrar por Hidráulica reseta para a página 1 mantendo o limite de 12
    await usuario.selectOptions(seletorCategoria, "HIDRAULICA");
    expect(titulos()).toHaveLength(12);
    expect(titulos()[0]).toBe("Chamado 15");
    expect(screen.getByText(/Página 1 de 2 · 15 chamados/)).toBeInTheDocument();
    expect(screen.getByText("Descrição 15")).toBeInTheDocument();

    // Avança para a página 2 (3 itens restantes) e alterna entre lista e cards sem perder página/recorte
    await usuario.click(screen.getByRole("button", { name: /Próxima/ }));
    expect(titulos()).toEqual(["Chamado 3", "Chamado 2", "Chamado 1"]);
    expect(screen.getByText(/Página 2 de 2 · 15 chamados/)).toBeInTheDocument();

    await usuario.click(
      screen.getByRole("button", { name: "Visualização em lista" }),
    );
    expect(titulos()).toEqual(["Chamado 3", "Chamado 2", "Chamado 1"]);
    expect(screen.queryByText("Descrição 3")).not.toBeInTheDocument();
    expect(screen.getByText(/Página 2 de 2 · 15 chamados/)).toBeInTheDocument();

    // Trocar para 24 por página em modo lista comporta os 15 filtrados em 1 página e oculta paginação
    await usuario.selectOptions(seletorLimite, "24");
    expect(titulos()).toHaveLength(15);
    expect(screen.queryByText("Descrição 15")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Próxima/ }),
    ).not.toBeInTheDocument();

    // Voltar para cards restaura as descrições mantendo os 15 itens filtrados
    await usuario.click(
      screen.getByRole("button", { name: "Visualização em cards" }),
    );
    expect(titulos()).toHaveLength(15);
    expect(screen.getByText("Descrição 15")).toBeInTheDocument();
  });
});
