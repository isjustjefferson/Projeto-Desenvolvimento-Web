import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { Dashboard } from './pages/Dashboard';
import { ChamadosLista } from './pages/ChamadosLista';
import { NovoChamado } from './pages/NovoChamado';
import { ChamadoDetalhe } from './pages/ChamadoDetalhe';
import { Usuarios } from './pages/Usuarios';
import { RelatoriosDespesas } from './pages/RelatoriosDespesas';
import { EntrarPage } from './pages/EntrarPage';
import { SolicitacoesPage } from './pages/SolicitacoesPage';
import { CondominiosPage } from './pages/CondominiosPage';
import { NotFound } from './pages/NotFound';
import type { Role } from './types';

function Carregando() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center bg-canvas">
      <span className="sr-only">Carregando…</span>
      <span aria-hidden="true" className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-brand-600" />
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { usuario, carregando } = useAuth();
  const location = useLocation();
  if (carregando) return <Carregando />;
  if (!usuario) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <>{children}</>;
}

export function PublicOnly({ children }: { children: ReactNode }) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <Carregando />;
  if (usuario) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

// Restringe uma rota a perfis específicos (espelha as regras de @Roles do backend)
export function RequireRoles({
  roles,
  children,
}: {
  roles: Role[];
  children: ReactNode;
}) {
  const { usuario, carregando } = useAuth();
  if (carregando) return <Carregando />;
  if (!usuario || !roles.includes(usuario.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <RegisterPage />
          </PublicOnly>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnly>
            <ForgotPasswordPage />
          </PublicOnly>
        }
      />
      <Route
        path="/reset-password"
        element={
          <PublicOnly>
            <ForgotPasswordPage />
          </PublicOnly>
        }
      />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route
          path="chamados"
          element={
            <RequireRoles roles={['CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR']}>
              <ChamadosLista />
            </RequireRoles>
          }
        />
        <Route
          path="chamados/novo"
          element={
            <RequireRoles roles={['CONDOMINO', 'SINDICO', 'ADMINISTRADOR']}>
              <NovoChamado />
            </RequireRoles>
          }
        />
        <Route
          path="chamados/:id"
          element={
            <RequireRoles roles={['CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR']}>
              <ChamadoDetalhe />
            </RequireRoles>
          }
        />
        <Route
          path="relatorios/despesas"
          element={
            <RequireRoles roles={['SINDICO', 'ADMINISTRADOR']}>
              <RelatoriosDespesas />
            </RequireRoles>
          }
        />
        <Route
          path="usuarios"
          element={
            <RequireRoles roles={['SINDICO', 'ADMINISTRADOR']}>
              <Usuarios />
            </RequireRoles>
          }
        />
        <Route
          path="entrar"
          element={
            <RequireRoles roles={['CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR']}>
              <EntrarPage />
            </RequireRoles>
          }
        />
        <Route
          path="solicitacoes"
          element={
            <RequireRoles roles={['SINDICO']}>
              <SolicitacoesPage />
            </RequireRoles>
          }
        />
        <Route
          path="condominios"
          element={
            <RequireRoles roles={['ADMINISTRADOR']}>
              <CondominiosPage />
            </RequireRoles>
          }
        />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
