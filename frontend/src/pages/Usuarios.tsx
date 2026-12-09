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
import { useDiretorio } from '../hooks/useUsuarios';
import {
  useAlterarCargo,
  useCriarUsuario,
  useExcluirUsuario,
  useImpactoDesvinculacao,
  useDesvincularUsuario,
  useUsuarios,
} from '../hooks/useUsuarios';
import { useAtribuirChamado } from '../hooks/useChamados';
import { mensagemDeErro } from '../api/client';
import { gerarTokenReset } from '../api/usuarios';
import { roleColor, roleLabel, statusColor, statusLabel } from '../helpers';
import { pode } from '../rbac';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Prioridade, Role, Usuario } from '../types';

const roles: Role[] = ['CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR'];

// Cargos que o admin pode atribuir a um condÔö£Ôöñmino (o base "CondÔö£Ôöñmino" Ôö£┬« o padrÔö£├║o)
const cargosPromoviveis: Role[] = ['PRESTADOR', 'SINDICO', 'ADMINISTRADOR'];

type TipoAcao = 'atribuir' | 'remover' | 'excluir' | 'desvincular';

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
        mensagem: `Remover o cargo de ${p.alvo.nome}? O perfil voltarÔö£├¡ a ser "CondÔö£Ôöñmino".`,
        rotulo: 'Remover',
      };
    default:
      return {
        titulo: 'Excluir conta',
        mensagem: `Excluir a conta de ${p.alvo.nome}? Esta aÔö£┬║Ôö£├║o nÔö£├║o pode ser desfeita.`,
        rotulo: 'Excluir',
      };
  }
}

function LinhaMorador({
  m,
  pedirConfirmacao,
  podePromover,
  podeDesvincular,
  aoGerarToken,
}: {
  m: Usuario;
  pedirConfirmacao: (pedido: PedidoConfirmacao) => void;
  podePromover: boolean;
  podeDesvincular: boolean;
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
        {m.unidade || m.setor || '├ö├ç├Â'}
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
              title="Remover cargo (volta a CondÔö£Ôöñmino)"
            >
              <UserRoundPlus className="h-3.5 w-3.5 rotate-180" /> Remover cargo
            </button>
          )}
          <button
            onClick={() => aoGerarToken(m)}
            className="flex items-center gap-1.5 rounded-lg border border-brand-300 px-2.5 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-500 hover:text-white hover:border-brand-500"
            title="Gerar token de redefiniÔö£┬║Ôö£├║o de senha"
          >
            <KeyRound className="h-3.5 w-3.5" /> Redefinir senha
          </button>
          {podeDesvincular && m.condominioId && (
            <button
              onClick={() => pedirConfirmacao({ tipo: 'desvincular', alvo: m })}
              className="flex items-center gap-1.5 rounded-lg border border-orange-300 px-2.5 py-1.5 text-xs font-semibold text-orange-600 transition hover:bg-orange-500 hover:text-white hover:border-orange-500"
              title="Remover do condom?nio"
            >
              Remover do condom?nio
            </button>
          )}
          {podePromover && (
            <button
              onClick={apagar}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-500 hover:text-white hover:border-red-500"
              title="Excluir conta"
            >
              <Trash2 className="h-3.5 w-3.5" /> Excluir
            </button>
          )}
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
  const desvincularUsuario = useDesvincularUsuario();
  const impactoDesvinculacao = useImpactoDesvinculacao();
  const atribuirChamado = useAtribuirChamado();
  const { prestadores } = useDiretorio();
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
  const [desvinculoPendente, setDesvinculoPendente] = useState<{ alvo: Usuario; chamados: { id: number; titulo: string; status: string }[] } | null>(null);
  const [realocacao, setRealocacao] = useState<{ usuario: Usuario; chamados: { id: number; titulo: string; status: string }[] } | null>(null);
  const [selecoesRealocacao, setSelecoesRealocacao] = useState<Record<number, { prestadorId?: number; prioridade: Prioridade }>>({});

  // Administrador gerencia usu?rios; s?ndico gerencia v?nculos do pr?prio condom?nio.
  // Administrador gerencia usu?rios; s?ndico gerencia v?nculos do pr?prio condom?nio.
  const podeGerenciarUsuarios = usuario
    ? pode(usuario.role, 'gerenciar_usuarios') || pode(usuario.role, 'gerenciar_vinculos_condominio')
    : false;
  const podePromover = usuario ? pode(usuario.role, 'promover_usuarios') : false;
  const podeDesvincular = usuario ? (pode(usuario.role, 'gerenciar_usuarios') || pode(usuario.role, 'gerenciar_vinculos_condominio')) : false;
  const lista = usuariosQuery.data ?? [];

  // As mutations jÔö£├¡ invalidam a lista da pÔö£├¡gina e o diretÔö£Ôöério: nenhum
  // recarregar() manual depois da aÔö£┬║Ôö£├║o.
  async function executarConfirmacao() {
    if (!confirmacao) return;
    setConfirmando(true);
    const { tipo, alvo, role } = confirmacao;
    try {
      if (tipo === 'atribuir' && role) {
        await alterarCargo.mutateAsync({ id: alvo.id, role });
      } else if (tipo === 'remover') {
        await alterarCargo.mutateAsync({ id: alvo.id, role: 'CONDOMINO' });
      } else if (tipo === 'desvincular') {
        const impacto = await impactoDesvinculacao.mutateAsync(alvo.id);
        if (impacto.chamadosAtivos > 0) {
          setConfirmando(false);
          setConfirmacao(null);
          setDesvinculoPendente({ alvo, chamados: impacto.chamados });
          return;
        }
        const res = await desvincularUsuario.mutateAsync({ id: alvo.id, forcar: false });
        setConfirmando(false);
        setConfirmacao(null);
        toast.success(`${alvo.nome} foi removido do condom?nio.`);
        if (res.chamadosReabertos > 0) {
          setSelecoesRealocacao(Object.fromEntries(res.chamados.map((c) => [c.id, { prioridade: 'MEDIA' as Prioridade }])));
          setRealocacao({ usuario: alvo, chamados: res.chamados });
        }
        return;
      } else {
        await excluirUsuario.mutateAsync(alvo.id);
      }
    } catch (err) {
      toast.error(mensagemDeErro(err, 'OperaÔö£┬║Ôö£├║o nÔö£├║o concluÔö£┬ída.'));
      setConfirmando(false);
      return;
    }

    setConfirmando(false);
    setConfirmacao(null);
    if (tipo === 'atribuir' && role) {
      toast.success(`${alvo.nome} agora Ôö£┬« ${roleLabel[role]}.`);
    } else if (tipo === 'remover') {
      toast.success(`Cargo removido de ${alvo.nome}.`);
    } else {
      toast.success(`Conta de ${alvo.nome} excluÔö£┬ída.`);
    }
  }


  async function confirmarDesvinculoForcado() {
    if (!desvinculoPendente) return;
    setConfirmando(true);
    try {
      const res = await desvincularUsuario.mutateAsync({ id: desvinculoPendente.alvo.id, forcar: true });
      toast.success(`${desvinculoPendente.alvo.nome} foi removido do condom?nio.`);
      const alvo = desvinculoPendente.alvo;
      const chamados = res.chamados.length ? res.chamados : desvinculoPendente.chamados;
      setDesvinculoPendente(null);
      if (chamados.length > 0) {
        setSelecoesRealocacao(Object.fromEntries(chamados.map((c) => [c.id, { prioridade: 'MEDIA' as Prioridade }])));
        setRealocacao({ usuario: alvo, chamados });
      }
    } catch (err) {
      toast.error(mensagemDeErro(err, 'N?o foi poss?vel desvincular o usu?rio.'));
    } finally {
      setConfirmando(false);
    }
  }

  async function realocarChamado(chamadoId: number) {
    const sel = selecoesRealocacao[chamadoId];
    if (!sel?.prestadorId) { toast.error('Selecione um prestador.'); return; }
    try {
      await atribuirChamado.mutateAsync({ chamadoId, prestadorId: sel.prestadorId, prioridade: sel.prioridade });
      toast.success(`Chamado #${chamadoId} atribu?do.`);
      setRealocacao((atual) => {
        if (!atual) return atual;
        const restantes = atual.chamados.filter((c) => c.id !== chamadoId);
        return restantes.length ? { ...atual, chamados: restantes } : null;
      });
    } catch (err) {
      toast.error(mensagemDeErro(err, 'N?o foi poss?vel atribuir o chamado.'));
    }
  }
  if (!podeGerenciarUsuarios) {
    return (
      <div className="card flex flex-col items-center gap-2 py-12 text-center">
        <Lock className="h-8 w-8 text-gray-400" />
        <p className="text-gray-500">
          Acesso restrito ao perfil Administrador ou S?ndico.
        </p>
        <Link to="/" className="btn-secondary">
          Voltar ao in?cio
        </Link>
      </div>
    );
  }

  async function gerarToken(u: Usuario) {
    try {
      const res = await gerarTokenReset(u.id);
      setTokenInfo({ nome: u.nome, token: res.token });
      toast.success('Token de redefiniÔö£┬║Ôö£├║o gerado.');
    } catch (err) {
      toast.error(mensagemDeErro(err, 'NÔö£├║o foi possÔö£┬ível gerar o token.'));
    }
  }

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    if (new TextEncoder().encode(senhaInicial).length > 72) {
      setErroCriar('A senha inicial deve ter no m?ximo 72 bytes.');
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
      setErroCriar(mensagemDeErro(err, 'N?o foi poss?vel criar o usu?rio.'));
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
            <Shield className="h-6 w-6 text-brand-600" /> Usu?rios e Perfis
          </h1>
          <p className="text-sm text-gray-500">
            GestÔö£├║o de perfis e permissÔö£├ües de acesso (RBAC).
          </p>
        </div>
        <button onClick={() => setModal(true)} className="btn-primary">
          <UserRoundPlus className="h-4 w-4" /> Novo usu?rio
        </button>
      </div>

      {usuariosQuery.isError && (
        <div className="rounded-lg bg-red-500 px-3 py-2 text-sm text-white">
          {mensagemDeErro(
            usuariosQuery.error,
            'NÔö£├║o foi possÔö£┬ível carregar os usuÔö£├¡rios.',
          )}
        </div>
      )}

      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="tabela-responsiva w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs text-gray-500">
                <th className="px-4 py-3 font-semibold">Usu?rio</th>
                <th className="px-4 py-3 font-semibold">Perfil</th>
                <th className="px-4 py-3 font-semibold">Detalhe</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">A??es</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {usuariosQuery.isPending ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                    Carregando usu?rios?
                  </td>
                </tr>
              ) : (
                lista.map((u) => (
                  <LinhaMorador
                    key={u.id}
                    m={u}
                    podePromover={podePromover}
                    podeDesvincular={podeDesvincular && u.id !== usuario?.id && (usuario?.role === 'ADMINISTRADOR' || (u.role !== 'SINDICO' && u.role !== 'ADMINISTRADOR'))}
                    aoGerarToken={(alvo) => void gerarToken(alvo)}
                    pedirConfirmacao={(pedido) => setConfirmacao(pedido)}
                  />
                ))
              )}
              {!usuariosQuery.isPending && lista.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-gray-400">
                    Nenhum usuÔö£├¡rio cadastrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-800">
          <Users className="h-4 w-4" /> Resumo de permissÔö£├ües
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">CondÔö£Ôöñmino</strong>
            <p className="text-xs text-gray-500">
              Cria chamados (sem prioridade) e acompanha os prÔö£Ôöéprios chamados.
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">Prestador de ServiÔö£┬║os</strong>
            <p className="text-xs text-gray-500">
              VÔö£┬¼ todos os chamados em aberto (com filtro opcional pela especialidade), candidata-se e executa os serviÔö£┬║os atribuÔö£┬ídos.
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">SÔö£┬índico</strong>
            <p className="text-xs text-gray-500">
              Faz triagem, aprova chamados, seleciona prestadores, acompanha despesas e vÔö£┬¼ o dashboard e os relatÔö£Ôöérios.
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-sm">
            <strong className="text-gray-700">Administrador</strong>
            <p className="text-xs text-gray-500">
              Tudo o que o sÔö£┬índico faz e, sÔö£Ôöé ele, cadastra, promove e rebaixa usuÔö£├¡rios.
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

            <Modal open={desvinculoPendente !== null} onClose={() => { if (!confirmando) setDesvinculoPendente(null); }} title="Chamados ativos do prestador">
        {desvinculoPendente && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600"><strong>{desvinculoPendente.alvo.nome}</strong> possui {desvinculoPendente.chamados.length} chamado(s) ativo(s). Ao confirmar, os chamados ser?o reabertos para triagem (sem prestador) e voc? poder? realoc?-los.</p>
            <ul className="space-y-2">
              {desvinculoPendente.chamados.map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm">
                  <span className="text-gray-700">#{c.id} ? {c.titulo}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusColor[c.status as keyof typeof statusColor] ?? 'bg-gray-500 text-white'}`}>{statusLabel[c.status as keyof typeof statusLabel] ?? c.status}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button className="btn-secondary" disabled={confirmando} onClick={() => setDesvinculoPendente(null)}>Cancelar</button>
              <button className="btn-primary" disabled={confirmando} onClick={() => void confirmarDesvinculoForcado()}>{confirmando ? 'Desvinculando...' : 'Desvincular e reabrir chamados'}</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={realocacao !== null} onClose={() => setRealocacao(null)} title="Realocar chamados reabertos">
        {realocacao && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">Os chamados abaixo ficaram <strong>revisados sem prestador</strong>. Voc? pode atribuir um novo prestador agora ou deixar para depois.</p>
            <div className="space-y-3">
              {realocacao.chamados.map((c) => (
                <div key={c.id} className="rounded-lg border border-gray-200 p-3">
                  <div className="mb-2 text-sm font-medium text-gray-800">#{c.id} ? {c.titulo}</div>
                  <div className="flex flex-wrap gap-2">
                    <select className="input min-w-[180px] flex-1" value={selecoesRealocacao[c.id]?.prestadorId ?? ''} onChange={(e) => setSelecoesRealocacao((st) => ({ ...st, [c.id]: { prioridade: st[c.id]?.prioridade ?? 'MEDIA', prestadorId: e.target.value ? Number(e.target.value) : undefined } }))}>
                      <option value="">Selecione o prestador...</option>
                      {prestadores.filter((p) => p.id !== realocacao.usuario.id).map((p) => (<option key={p.id} value={p.id}>{p.nome}{p.especialidade ? ` (${p.especialidade})` : ''}</option>))}
                    </select>
                    <select className="input w-36" value={selecoesRealocacao[c.id]?.prioridade ?? 'MEDIA'} onChange={(e) => setSelecoesRealocacao((st) => ({ ...st, [c.id]: { ...st[c.id], prioridade: e.target.value as Prioridade } }))}>
                      <option value="BAIXA">Baixa</option>
                      <option value="MEDIA">M?dia</option>
                      <option value="ALTA">Alta</option>
                      <option value="CRITICA">Cr?tica</option>
                    </select>
                    <button className="btn-primary" disabled={atribuirChamado.isPending} onClick={() => void realocarChamado(c.id)}>Atribuir</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end"><button className="btn-secondary" onClick={() => setRealocacao(null)}>Concluir depois</button></div>
          </div>
        )}
      </Modal>

<Modal
        open={modal}
        onClose={() => {
          setSenhaInicial('');
          setModal(false);
        }}
        title="Novo usuÔö£├¡rio"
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
                placeholder="Ex: ElÔö£┬«trica"
              />
            </div>
          ) : (
            <div>
              <label className="label">Setor / Unidade</label>
              <input
                className="input"
                value={setor}
                onChange={(e) => setSetor(e.target.value)}
                placeholder="Ex: AdministraÔö£┬║Ôö£├║o"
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
            {criarUsuario.isPending ? 'Criando├ö├ç┬¬' : 'Criar usuÔö£├¡rio'}
          </button>
        </form>
      </Modal>

      <Modal
        open={tokenInfo !== null}
        onClose={() => setTokenInfo(null)}
        title="Token de redefiniÔö£┬║Ôö£├║o"
      >
        {tokenInfo && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Entregue este token a <strong>{tokenInfo.nome}</strong>. Ele
              redefine a senha em ├ö├ç┬úEsqueci minha senha├ö├ç├ÿ e expira em 1 hora.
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
                  toast.error('NÔö£├║o foi possÔö£┬ível copiar automaticamente.');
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
