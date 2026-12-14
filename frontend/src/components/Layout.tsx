import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { roleLabel, iniciais, avatarCor } from '../helpers';
import { pode } from '../rbac';
import { UserCard } from './UserCard';
import { ContaModal } from './ContaModal';
import { ThemeToggle } from './ThemeToggle';
import { toast } from 'sonner';

type LinkNav = {
  to: string;
  label: string;
  icon: LucideIcon;
  end: boolean;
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
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            onClick={onClick}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-500 text-white'
                  : 'text-muted hover:bg-surface-muted'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            {link.label}
          </NavLink>
        );
      })}
    </>
  );
}

export function Layout() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  const [menuAberto, setMenuAberto] = useState(false);
  const [contaAberta, setContaAberta] = useState(false);

  if (!usuario) return null;

  const links = [
    {
      to: '/',
      label: 'Dashboard',
      icon: LayoutDashboard,
      visivel: true,
      end: true,
    },
    {
      to: '/chamados',
      label: 'Chamados',
      icon: LifeBuoy,
      visivel: true,
      end: false,
    },
    {
      to: '/relatorios/despesas',
      label: 'Relatórios',
      icon: BarChart3,
      visivel: pode(usuario.role, 'relatorios'),
      end: false,
    },
    {
      to: '/usuarios',
      label: 'Usuários',
      icon: Users,
      visivel: pode(usuario.role, 'gerenciar_usuarios') || pode(usuario.role, 'gerenciar_vinculos_condominio'),
      end: false,
    },
    {
      to: '/solicitacoes',
      label: 'Solicitações',
      icon: ClipboardList,
      visivel: usuario.role === 'SINDICO',
      end: false,
    },
    {
      to: '/condominios',
      label: 'Condomínios',
      icon: Building2,
      visivel: usuario.role === 'ADMINISTRADOR',
      end: false,
    },
    {
      to: '/entrar',
      label: 'Entrar em condomínio',
      icon: UserPlus,
      visivel:
        usuario.role !== 'ADMINISTRADOR' && !usuario.condominioId,
      end: false,
    },
  ].filter((l) => l.visivel);

  const sairDoSistema = async () => {
    const resultado = await sair();
    if (!resultado.ok) {
      toast.error(resultado.erro ?? 'Não foi possível encerrar a sessão.');
      return;
    }
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas md:flex-row">
      {/* Sidebar desktop (estática/fixa) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex h-16 items-center gap-2 border-b border-line px-6">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold text-ink-strong">Gestão Predial</span>
        </div>
        <nav className="flex-1 space-y-1 p-4">
          <NavLista links={links} />
        </nav>
        <div className="border-t border-line p-4">
          <div className="mb-3 flex items-center gap-3">
            {usuario.foto ? (
              <img
                src={usuario.foto}
                alt="Foto de perfil"
                className="h-10 w-10 rounded-full object-cover ring-2 ring-brand-500"
              />
            ) : (
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${avatarCor(
                  usuario.nome,
                )}`}
              >
                {iniciais(usuario.nome)}
              </span>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink">
                {usuario.nome}
              </div>
              <div className="text-xs text-muted">
                {roleLabel[usuario.role]}
              </div>
            </div>
          </div>
          {usuario.role !== 'ADMINISTRADOR' && (
            <button
              onClick={() => setContaAberta(true)}
              className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition hover:bg-brand-500 hover:text-white hover:border-brand-500"
            >
              <UserCog className="h-4 w-4" /> Minha conta
            </button>
          )}
          <button
            onClick={sairDoSistema}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition hover:bg-red-500 hover:text-white hover:border-red-500"
          >
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        {/* Navbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:h-16 md:px-6">
          <div className="flex items-center gap-2">
            <button
              className="rounded-lg p-2 text-muted hover:bg-surface-muted md:hidden"
              onClick={() => setMenuAberto(true)}
              aria-label="Abrir menu"
            >
              <Menu className="h-6 w-6" />
            </button>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white md:hidden">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="font-bold text-ink-strong md:hidden">Gestão Predial</span>
            <span className="hidden text-sm text-muted md:block">
              Sistema de Manutenção Predial e Helpdesk
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle compacto />
            <UserCard />
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 md:p-6 md:pb-6">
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
          <Outlet />
        </main>
      </div>

      {/* Menu mobile */}
      {menuAberto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40 dark:bg-black/60"
            onClick={() => setMenuAberto(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-surface shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <span className="font-bold text-ink-strong">Gestão Predial</span>
              <button
                onClick={() => setMenuAberto(false)}
                className="rounded-lg p-1 text-muted hover:bg-surface-muted"
                aria-label="Fechar menu"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              <NavLista links={links} onClick={() => setMenuAberto(false)} />
            </nav>
            <div className="border-t border-line p-4">
              <div className="mb-3 flex items-center gap-3">
                {usuario.foto ? (
                  <img
                    src={usuario.foto}
                    alt="Foto de perfil"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-brand-500"
                  />
                ) : (
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${avatarCor(
                      usuario.nome,
                    )}`}
                  >
                    {iniciais(usuario.nome)}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink">
                    {usuario.nome}
                  </div>
                  <div className="text-xs text-muted">
                    {roleLabel[usuario.role]}
                  </div>
                </div>
              </div>
              {usuario.role !== 'ADMINISTRADOR' && (
                <button
                  onClick={() => {
                    setMenuAberto(false);
                    setContaAberta(true);
                  }}
                  className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition hover:bg-brand-500 hover:text-white hover:border-brand-500"
                >
                  <UserCog className="h-4 w-4" /> Minha conta
                </button>
              )}
              <button
                onClick={sairDoSistema}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition hover:bg-red-500 hover:text-white hover:border-red-500"
              >
                <LogOut className="h-4 w-4" /> Sair
              </button>
            </div>
          </div>
        </div>
      )}
      <ContaModal open={contaAberta} onClose={() => setContaAberta(false)} />
    </div>
  );
}
