import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BadgeCheck,
  Copy,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
  Trash2,
  UserRoundPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  useAlterarCargo,
  useCriarUsuario,
  useExcluirUsuario,
  useUsuarios,
} from '../hooks/useUsuarios';
import { mensagemDeErro } from '../api/client';
import { gerarTokenReset } from '../api/usuarios';
import { roleColor, roleLabel } from '../helpers';
import { pode } from '../rbac';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Role, Usuario } from '../types';

const roles: Role[] = ['CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR'];

// Cargos que o admin pode atribuir a um condômino (o base "Condômino" é o padrão)
const cargosPromoviveis: Role[] = ['PRESTADOR', 'SINDICO', 'ADMINISTRADOR'];

type TipoAcao = 'atribuir' | 'remover' | 'excluir';

interface PedidoConfirmacao {
  tipo: TipoAcao;
  alvo: Usuario;
  role?: Role;
}

function textoConfirmacao(p: PedidoConfirmacao): {
  titulo: string;
  mensagem: string;
  rotulo: string;
} {
  switch (p.tipo) {
    case 'atribuir':
      return {
        titulo: 'Alterar perfil',
        mensagem: `Alterar o perfil de ${p.alvo.nome} de "${
          roleLabel[p.alvo.role]
        }" para "${roleLabel[p.role ?? 'CONDOMINO']}"?`,
        rotulo: 'Alterar',
      };
    case 'remover':
      return {
        titulo: 'Remover cargo',
        mensagem: `Remover o cargo de ${p.alvo.nome}? O perfil voltará a ser "Condômino".`,
        rotulo: 'Remover',
      };
    default:
      return {
        titulo: 'Excluir conta',
        mensagem: `Excluir a conta de ${p.alvo.nome}? Esta ação não pode ser desfeita.`,
        rotulo: 'Excluir',
      };
  }
}

function LinhaMorador({
  m,
  pedirConfirmacao,
  podePromover,
  aoGerarToken,
}: {
  m: Usuario;
  pedirConfirmacao: (pedido: PedidoConfirmacao) => void;
  podePromover: boolean;
  aoGerarToken: (usuario: Usuario) => void;
}) {
  const [novoCargo, setNovoCargo] = useState<Role>(
    m.role === 'CONDOMINO' ? 'PRESTADOR' : m.role,
  );
  const promovido = m.role !== 'CONDOMINO';

  const atribuir = () => {
    if (novoCargo === m.role) return;
    pedirConfirmacao({ tipo: 'atribuir', alvo: m, role: novoCargo });
  };

  const remover = () => {
    pedirConfirmacao({ tipo: 'remover', alvo: m });
  };

  const apagar = () => {
    pedirConfirmacao({ tipo: 'excluir', alvo: m });
  };

  return (
    <tr className="hover:bg-gray-50">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          {m.foto ? (
            <img
              src={m.foto}
              alt="Foto"
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
              {m.nome.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <div className="font-medium text-gray-800">{m.nome}</div>
            <div className="text-xs text-gray-400">{m.email}</div>
          </div>
        </div>
      </td>
      <td data-label="Perfil" className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${roleColor[m.role]}`}
        >
          {promovido && <BadgeCheck className="h-3 w-3" />}
          {roleLabel[m.role]}
        </span>
        {!promovido && (
          <div className="mt-1 text-[11px] text-gray-400">cargo base</div>
        )}
      </td>
      <td data-label="Detalhe" className="px-4 py-3 text-gray-500">
        {m.unidade || m.setor || '—'}
      </td>
      <td data-label="Status" className="px-4 py-3">
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            m.ativo ? 'bg-emerald-500 text-white' : 'bg-gray-500 text-white'
          }`}
        >
          {m.ativo ? 'Ativo' : 'Inativo'}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {podePromover && <div className="flex items-center gap-1.5">
            <select
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/40"
              value={novoCargo}
              onChange={(e) => setNovoCargo(e.target.value as Role)}
            >
              {cargosPromoviveis.map((r) => (
                <option key={r} value={r}>
                  {roleLabel[r]}
                </option>
              ))}
            </select>
            <button
              onClick={atribuir}
              disabled={novoCargo === m.role}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500 hover:text-white hover:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
              title="Atribuir cargo"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Atribuir
            </button>
          </div>}
          {podePromover && promovido && (
            <button
              onClick={remover}
              className="flex items-center gap-1.5 rounded-lg border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition hover:bg-amber-500 hover:text-white hover:border-amber-500"
              title="Remover cargo (volta a Condômino)"
            >
              <UserRoundPlus className="h-3.5 w-3.5 rotate-180" /> Remover cargo
            </button>
          )}
          <button
            onClick={() => aoGerarToken(m)}
            className="flex items-center gap-1.5 rounded-lg border border-brand-300 px-2.5 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-500 hover:text-white hover:border-brand-500"
            title="Gerar token de redefinição de senha"
          >
            <KeyRound className="h-3.5 w-3.5" /> Redefinir senha
          </button>
          <button
            onClick={apagar}
            className="flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-500 hover:text-white hover:border-red-500"
            title="Excluir conta"
          >
            <Trash2 className="h-3.5 w-3.5" /> Excluir
          </button>
        </div>
      </td>
    </tr>
  );
}

export function Usuarios() {
  const { usuario } = useAuth();
  const usuariosQuery = useUsuarios();
  const criarUsuario = useCriarUsuario();
  const alterarCargo = useAlterarCargo();
  const excluirUsuario = useExcluirUsuario();
  const [modal, setModal] = useState(false);
  const [nome, setNome] = useState('');
  const [senhaInicial, setSenhaInicial] = useState('');
  const [role, setRole] = useState<Role>('CONDOMINO');
  const [especialidade, setEspecialidade] = useState('');
  const [setor, setSetor] = useState('');
  const [erroCriar, setErroCriar] = useState('');
  const [confirmacao, setConfirmacao] = useState<PedidoConfirmacao | null>(
    null,
  );
  const [confirmando, setConfirmando] = useState(false);
  const [tokenInfo, setTokenInfo] = useState<{ nome: string; token: string } | null>(
    null,
  );

  // Só o Administrador gerencia usuários: cadastra, promove e rebaixa.
  const podeGerenciarUsuarios = usuario
    ? pode(usuario.role, 'gerenciar_usuarios')
    : false;
  const podePromover = usuario ? pode(usuario.role, 'promover_usuarios') : false;
  const lista = usuariosQuery.data ?? [];

  // As mutations já invalidam a lista da página e o diretório: nenhum
  // recarregar() manual depois da ação.
  async function executarConfirmacao() {
    if (!confirmacao) return;
    setConfirmando(true);
    const { tipo, alvo, role } = confirmacao;
    try {
      if (tipo === 'atribuir' && role) {
        await alterarCargo.mutateAsync({ id: alvo.id, role });
      } else if (tipo === 'remover') {
        await alterarCargo.mutateAsync({ id: alvo.id, role: 'CONDOMINO' });
      } else {
        await excluirUsuario.mutateAsync(alvo.id);
      }
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Operação não concluída.'));
      setConfirmando(false);
      return;
    }

    setConfirmando(false);
    setConfirmacao(null);
    if (tipo === 'atribuir' && role) {
      toast.success(`${alvo.nome} agora é ${roleLabel[role]}.`);
    } else if (tipo === 'remover') {
      toast.success(`Cargo removido de ${alvo.nome}.`);
    } else {
      toast.success(`Conta de ${alvo.nome} excluída.`);
    }
  }

  if (!podeGerenciarUsuarios) {
    return (
      <div className="card flex flex-col items-center gap-2 py-12 text-center">
        <Lock className="h-8 w-8 text-gray-400" />
        <p className="text-gray-500">
          Acesso restrito ao perfil Administrador.
        </p>
        <Link to="/" className="btn-secondary">
          Voltar ao início
        </Link>
      </div>
    );
  }

  async function gerarToken(u: Usuario) {
    try {
      const res = await gerarTokenReset(u.id);
      setTokenInfo({ nome: u.nome, token: res.token });
      toast.success('Token de redefinição gerado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível gerar o token.'));
    }
  }

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    if (new TextEncoder().encode(senhaInicial).length > 72) {
      setErroCriar('A senha inicial deve ter no máximo 72 bytes.');
      return;
    }
    setErroCriar('');
    const nomeNovo = nome.trim();
    const email = `${nomeNovo.toLowerCase().replace(/\s+/g, '.')}@predial.com`;
    try {
      await criarUsuario.mutateAsync({
        nome: nomeNovo,
        email,
        senha: senhaInicial,
        role,
        especialidade,
        setor,
      });
    } catch (err) {
      setErroCriar(mensagemDeErro(err, 'Não foi possível criar o usuário.'));
      return;
    }

    setModal(false);
    setNome('');
    setSenhaInicial('');
    setRole('CONDOMINO');
    setEspecialidade('');
    setSetor('');
    toast.success(`${nomeNovo} foi criado como ${roleLabel[role]}.`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Shield className="h-6 w-6 text-brand-600" /> Usuários e Perfis
          </h1>
          <p className="text-sm text-gray-500">
            Gestão de perfis e permissões de acesso (RBAC).
          </p>
        </div>
        <button onClick={() => setModal(true)} className="btn-primary">
          <UserRoundPlus className="h-4 w-4" /> Novo usuário
        </button>
      </div>

      {usuariosQuery.isError && (
        <div className="rounded-lg bg-red-500 px-3 py-2 text-sm text-white">
          {mensagemDeErro(
            usuariosQuery.error,
            'Não foi possível carregar os usuários.',
          )}
        </div>
      )}

      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="tabela-responsiva w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs text-gray-500">
                <th className="px-4 py-3 font-semibold">Usuário</th>
                <th className="px-4 py-3 font-semibold">Perfil</th>
                <th className="px-4 py-3 font-semibold">Detalhe</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {usuariosQuery.isPending ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                    Carregando usuários…
                  </td>
                </tr>
              ) : (
                lista.map((u) => (
                  <LinhaMorador
                    key={u.id}
                    m={u}
                    podePromover={podePromover}
                    aoGerarToken={(alvo) => void gerarToken(alvo)}
                    pedirConfirmacao={(pedido) => setConfirmacao(pedido)}
                  />
                ))
              )}
              {!usuariosQuery.isPending && lista.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                    Nenhum usuário cadastrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-800">
          <Users className="h-4 w-4" /> Resumo de permissões
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">Condômino</strong>
            <p className="text-xs text-gray-500">
              Cria chamados (sem prioridade) e acompanha os próprios chamados.
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">Prestador de Serviços</strong>
            <p className="text-xs text-gray-500">
              Vê todos os chamados em aberto (com filtro opcional pela especialidade), candidata-se e executa os serviços atribuídos.
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">Síndico</strong>
            <p className="text-xs text-gray-500">
              Faz triagem, aprova chamados, seleciona prestadores, acompanha despesas e vê o dashboard e os relatórios.
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">Administrador</strong>
            <p className="text-xs text-gray-500">
              Tudo o que o síndico faz e, só ele, cadastra, promove e rebaixa usuários.
            </p>
          </div>
        </div>
      </div>

      {confirmacao && (
        <ConfirmDialog
          open
          titulo={textoConfirmacao(confirmacao).titulo}
          mensagem={textoConfirmacao(confirmacao).mensagem}
          rotuloConfirmar={textoConfirmacao(confirmacao).rotulo}
          carregando={confirmando}
          aoConfirmar={() => void executarConfirmacao()}
          aoCancelar={() => {
            if (!confirmando) setConfirmacao(null);
          }}
        />
      )}

      <Modal
        open={modal}
        onClose={() => {
          setSenhaInicial('');
          setModal(false);
        }}
        title="Novo usuário"
      >
        <form onSubmit={adicionar} className="space-y-4">
          <div>
            <label className="label">Nome</label>
            <input
              className="input"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Maria Oliveira"
              required
            />
          </div>
          <div>
            <label className="label">Perfil</label>
            <select
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
            >
              {(podePromover ? roles : ['CONDOMINO' as Role]).map((r) => (
                <option key={r} value={r}>{roleLabel[r]}</option>
              ))}
            </select>
          </div>
          {role === 'PRESTADOR' ? (
            <div>
              <label className="label">Especialidade</label>
              <input
                className="input"
                value={especialidade}
                onChange={(e) => setEspecialidade(e.target.value)}
                placeholder="Ex: Elétrica"
              />
            </div>
          ) : (
            <div>
              <label className="label">Setor / Unidade</label>
              <input
                className="input"
                value={setor}
                onChange={(e) => setSetor(e.target.value)}
                placeholder="Ex: Administração"
              />
            </div>
          )}
          <div>
            <label className="label" htmlFor="usuario-senha-inicial">Senha inicial</label>
            <input
              id="usuario-senha-inicial"
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
              value={senhaInicial}
              onChange={(e) => setSenhaInicial(e.target.value)}
            />
            <p className="mt-1 text-xs text-gray-500">Use pelo menos 12 caracteres.</p>
          </div>
          {erroCriar && (
            <div className="rounded-lg bg-red-500 px-3 py-2 text-sm text-white">
              {erroCriar}
            </div>
          )}
          <button
            type="submit"
            className="btn-primary w-full"
            disabled={criarUsuario.isPending}
          >
            {criarUsuario.isPending ? 'Criando…' : 'Criar usuário'}
          </button>
        </form>
      </Modal>

      <Modal
        open={tokenInfo !== null}
        onClose={() => setTokenInfo(null)}
        title="Token de redefinição"
      >
        {tokenInfo && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Entregue este token a <strong>{tokenInfo.nome}</strong>. Ele
              redefine a senha em “Esqueci minha senha” e expira em 1 hora.
            </p>
            <code className="block break-all rounded-lg bg-gray-50 p-3 text-xs text-gray-700">
              {tokenInfo.token}
            </code>
            <button
              className="btn-primary w-full"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(tokenInfo.token);
                  toast.success('Token copiado.');
                } catch {
                  toast.error('Não foi possível copiar automaticamente.');
                }
              }}
            >
              <Copy className="h-4 w-4" /> Copiar token
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
