import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BuildingsIcon,
  CaretRightIcon,
  ChartBarIcon,
  ClipboardTextIcon,
  LifebuoyIcon,
  ListIcon,
  SignOutIcon,
  SquaresFourIcon,
  UserGearIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
} from './icones';
import type { Icon as TipoIcone } from '@phosphor-icons/react';

import { useAuth } from '../context/AuthContext';
import { roleLabel } from '../helpers';
import { pode } from '../rbac';
import { Avatar } from './Avatar';
import { ContaModal } from './ContaModal';
import { ThemeToggle } from './ThemeToggle';
import { toast } from 'sonner';

type Grupo = 'Visão geral' | 'Gestão';

type LinkNav = {
  to: string;
  label: string;
  icon: TipoIcone;
  end: boolean;
  grupo: Grupo;
};

// Declarado fora de Layout: componentes criados durante o render são recriados a
// cada atualização e perderiam o próprio estado.
function NavLista({
  links,
  onClick,
}: {
  links: LinkNav[];
  onClick?: () => void;
}) {
  return (
    <>
      {(['Visão geral', 'Gestão'] as Grupo[]).map((grupo) => {
        const doGrupo = links.filter((l) => l.grupo === grupo);
        if (doGrupo.length === 0) return null;
        return (
          <div key={grupo}>
            <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-subtle">
              {grupo}
            </p>
            <div className="space-y-0.5">
              {doGrupo.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.end}
                    onClick={onClick}
                    className={({ isActive }) =>
                      `group relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition ${
                        isActive
                          ? 'bg-surface-muted font-semibold text-ink-strong'
                          : 'font-medium text-muted hover:bg-surface-muted hover:text-ink-strong'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-500"
                          />
                        )}
                        <Icon
                          weight={isActive ? 'fill' : 'duotone'}
                          className={`h-[18px] w-[18px] shrink-0 ${
                            isActive ? 'text-brand-600 dark:text-brand-400' : ''
                          }`}
                        />
                        {link.label}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}

function Marca() {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-lg">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white">
        <BuildingsIcon className="h-4 w-4" />
      </span>
      <span className="text-sm font-semibold tracking-tight text-ink-strong">
        Gestão Predial
      </span>
    </Link>
  );
}

// Título da tela atual na barra superior.
function telaAtual(caminho: string, links: LinkNav[]) {
  if (caminho === '/chamados/novo') return { grupo: 'Chamados', titulo: 'Novo chamado' };
  const chamado = caminho.match(/^\/chamados\/(\d+)$/);
  if (chamado) return { grupo: 'Chamados', titulo: `Chamado #${chamado[1]}` };
  const link = links.find((l) => (l.end ? caminho === l.to : caminho.startsWith(l.to)));
  return link ? { grupo: link.grupo, titulo: link.label } : null;
}

export function Layout() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuAberto, setMenuAberto] = useState(false);
  const [contaAberta, setContaAberta] = useState(false);

  if (!usuario) return null;

  const todos: (LinkNav & { visivel: boolean })[] = [
    { to: '/', label: 'Dashboard', icon: SquaresFourIcon, grupo: 'Visão geral', visivel: true, end: true },
    { to: '/chamados', label: 'Chamados', icon: LifebuoyIcon, grupo: 'Visão geral', visivel: true, end: false },
    {
      to: '/relatorios/despesas',
      label: 'Relatórios',
      icon: ChartBarIcon,
      grupo: 'Visão geral',
      visivel: pode(usuario.role, 'relatorios'),
      end: false,
    },
    {
      to: '/usuarios',
      label: 'Usuários',
      icon: UsersIcon,
      grupo: 'Gestão',
      visivel: pode(usuario.role, 'gerenciar_usuarios') || pode(usuario.role, 'gerenciar_vinculos_condominio'),
      end: false,
    },
    {
      to: '/solicitacoes',
      label: 'Solicitações',
      icon: ClipboardTextIcon,
      grupo: 'Gestão',
      visivel: usuario.role === 'SINDICO',
      end: false,
    },
    {
      to: '/condominios',
      label: 'Condomínios',
      icon: BuildingsIcon,
      grupo: 'Gestão',
      visivel: usuario.role === 'ADMINISTRADOR',
      end: false,
    },
    {
      to: '/entrar',
      label: 'Entrar em condomínio',
      icon: UserPlusIcon,
      grupo: 'Gestão',
      visivel: usuario.role !== 'ADMINISTRADOR' && !usuario.condominioId,
      end: false,
    },
  ];
  const links = todos.filter((l) => l.visivel);
  const atual = telaAtual(pathname, links);
  const temConta = usuario.role !== 'ADMINISTRADOR';

  const sairDoSistema = async () => {
    const resultado = await sair();
    if (!resultado.ok) {
      toast.error(resultado.erro ?? 'Não foi possível encerrar a sessão.');
      return;
    }
    navigate('/login');
  };

  const abrirConta = () => {
    setMenuAberto(false);
    setContaAberta(true);
  };

  const acaoRodape =
    'flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted transition';

  const menu = (
    <>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <NavLista links={links} onClick={() => setMenuAberto(false)} />
      </nav>
      <div className="border-t border-line p-3">
        <div className="mb-1 flex items-center gap-3 px-2 py-1.5">
          <Avatar nome={usuario.nome} foto={usuario.foto} />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-ink-strong">{usuario.nome}</p>
            <p className="truncate text-xs text-muted">{roleLabel[usuario.role]}</p>
          </div>
        </div>
        {temConta && (
          <button
            onClick={abrirConta}
            className={`${acaoRodape} hover:bg-surface-muted hover:text-ink-strong`}
          >
            <UserGearIcon className="h-[18px] w-[18px]" /> Minha conta
          </button>
        )}
        <button
          onClick={sairDoSistema}
          className={`${acaoRodape} hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400`}
        >
          <SignOutIcon className="h-[18px] w-[18px]" /> Sair
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface md:flex">
        <div className="flex h-14 shrink-0 items-center px-4">
          <Marca />
        </div>
        {menu}
      </aside>

      <div className="flex min-h-screen flex-col md:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-xl md:px-8">
          <button
            className="-ml-1.5 rounded-lg p-2 text-muted transition hover:bg-surface-muted md:hidden"
            onClick={() => setMenuAberto(true)}
            aria-label="Abrir menu"
          >
            <ListIcon className="h-5 w-5" />
          </button>
          <div className="md:hidden">
            <Marca />
          </div>
          {atual && (
            <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
              <span className="text-muted">{atual.grupo}</span>
              <CaretRightIcon className="h-3.5 w-3.5 text-subtle" aria-hidden="true" />
              <span className="truncate font-medium text-ink-strong">{atual.titulo}</span>
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle compacto />
            {temConta && (
              <button
                onClick={abrirConta}
                aria-label="Abrir minha conta"
                className="rounded-full transition hover:opacity-80 md:hidden"
              >
                <Avatar nome={usuario.nome} foto={usuario.foto} />
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 md:px-8 md:py-8">
          {usuario.role !== 'ADMINISTRADOR' && !usuario.condominioId && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <span>
                Você ainda não está vinculado a um condomínio. Solicite entrada
                para começar a usar os chamados.
              </span>
              <Link
                to="/entrar"
                className="font-semibold text-amber-900 underline dark:text-amber-100"
              >
                Solicitar entrada
              </Link>
            </div>
          )}
          {/* A chave por rota reinicia a animação de entrada a cada troca de tela. */}
          <div key={pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>

      {menuAberto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-zinc-950/50 backdrop-blur-[2px]"
            onClick={() => setMenuAberto(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-in-left flex-col border-r border-line bg-surface shadow-pop">
            <div className="flex h-14 shrink-0 items-center justify-between px-4">
              <Marca />
              <button
                onClick={() => setMenuAberto(false)}
                className="rounded-lg p-1.5 text-muted hover:bg-surface-muted"
                aria-label="Fechar menu"
              >
                <XIcon className="h-5 w-5" />
              </button>
            </div>
            {menu}
          </div>
        </div>
      )}
      <ContaModal open={contaAberta} onClose={() => setContaAberta(false)} />
    </div>
  );
}
