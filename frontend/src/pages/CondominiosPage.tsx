import { useState } from 'react';
import { toast } from 'sonner';
import { Building2, Plus, ShieldCheck, UserCog } from 'lucide-react';
import {
  useCondominios,
  useCriarCondominio,
  useDefinirGestor,
} from '../hooks/useCondominios';
import { useDiretorio, useDesvincularUsuario, useUsuarios } from '../hooks/useUsuarios';
import { mensagemDeErro } from '../api/client';

export function CondominiosPage() {
  const condominios = useCondominios();
  const criar = useCriarCondominio();
  const definirGestor = useDefinirGestor();
  const { usuarios: usuariosResumo } = useDiretorio();
  const usuariosQuery = useUsuarios();
  const usuarios = usuariosQuery.data ?? usuariosResumo;
  const desvincular = useDesvincularUsuario();

  const [nome, setNome] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erroCriar, setErroCriar] = useState('');
  const [gestorDe, setGestorDe] = useState<number | null>(null);
  const [gestorId, setGestorId] = useState<number | undefined>();

  const lista = condominios.data ?? [];

  const adicionar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroCriar('');
    try {
      const novo = await criar.mutateAsync({
        nome: nome.trim(),
        codigoConvite: codigo.trim() || undefined,
      });
      toast.success(`Condomínio “${novo.nome}” criado. Código: ${novo.codigoConvite}`);
      setNome('');
      setCodigo('');
    } catch (err) {
      setErroCriar(mensagemDeErro(err, 'Não foi possível criar o condomínio.'));
    }
  };

  const confirmarGestor = async (condominioId: number) => {
    if (!gestorId) {
      toast.error('Selecione um usuário.');
      return;
    }
    try {
      const usuario = await definirGestor.mutateAsync({
        condominioId,
        usuarioId: gestorId,
      });
      toast.success(`${usuario.nome} agora é gestor(a) do condomínio.`);
      setGestorDe(null);
      setGestorId(undefined);
    } catch (err) {
      toast.error(mensagemDeErro(err, 'Não foi possível definir o gestor.'));
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <Building2 className="h-6 w-6 text-brand-600" /> Condomínios
        </h1>
        <p className="text-sm text-gray-500">
          Cadastre condomínios, compartilhe o código de convite e defina o
          gestor (síndico) de cada um.
        </p>
      </div>

      <form onSubmit={adicionar} className="card space-y-3">
        <h2 className="flex items-center gap-2 font-semibold text-gray-800">
          <Plus className="h-4 w-4" /> Novo condomínio
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Nome</label>
            <input
              className="input"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Condomínio Jardim"
              required
            />
          </div>
          <div>
            <label className="label">Código de convite (opcional)</label>
            <input
              className="input uppercase"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Gerado automaticamente"
            />
          </div>
        </div>
        {erroCriar && (
          <div className="rounded-lg bg-red-500 px-3 py-2 text-sm text-white">
            {erroCriar}
          </div>
        )}
        <button type="submit" className="btn-primary" disabled={criar.isPending}>
          {criar.isPending ? 'Criando…' : 'Criar condomínio'}
        </button>
      </form>

      {condominios.isError && (
        <div className="rounded-lg bg-red-500 px-3 py-2 text-sm text-white">
          {mensagemDeErro(
            condominios.error,
            'Não foi possível carregar os condomínios.',
          )}
        </div>
      )}

      <div className="space-y-3">
        {condominios.isPending ? (
          <div className="card text-center text-gray-400">Carregando…</div>
        ) : lista.length === 0 ? (
          <div className="card text-center text-gray-400">
            Nenhum condomínio cadastrado.
          </div>
        ) : (
          lista.map((c) => (
            <div key={c.id} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-gray-800">{c.nome}</div>
                  <div className="text-xs text-gray-500">
                    Código de convite:{' '}
                    <code className="font-semibold text-brand-700">
                      {c.codigoConvite}
                    </code>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    c.ativo
                      ? 'bg-emerald-500 text-white'
                      : 'bg-gray-500 text-white'
                  }`}
                >
                  {c.ativo ? 'Ativo' : 'Inativo'}
                </span>
              </div>

              {gestorDe === c.id ? (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[240px] flex-1">
                    <label className="label">Novo gestor</label>
                    <select
                      className="input"
                      value={gestorId ?? ''}
                      onChange={(e) =>
                        setGestorId(
                          e.target.value ? Number(e.target.value) : undefined,
                        )
                      }
                    >
                      <option value="">Selecione…</option>
                      {usuarios
                        .filter((u) => u.role !== 'ADMINISTRADOR')
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nome}
                          </option>
                        ))}
                    </select>
                  </div>
                  <button
                    className="btn-primary"
                    disabled={definirGestor.isPending}
                    onClick={() => void confirmarGestor(c.id)}
                  >
                    <ShieldCheck className="h-4 w-4" /> Confirmar
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setGestorDe(null);
                      setGestorId(undefined);
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-sm text-gray-600">
                    Gestor atual: <strong>{usuarios.find((u) => u.role === 'SINDICO' && (u as any).condominioId === c.id)?.nome ?? 'Nenhum'}</strong>
                  </div>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setGestorDe(c.id);
                      setGestorId(undefined);
                    }}
                  >
                    <UserCog className="h-4 w-4" /> Definir/trocar gestor
                  </button>
                  {usuarios.find((u) => u.role === 'SINDICO' && (u as any).condominioId === c.id) && (
                    <button
                      className="btn-secondary"
                      disabled={desvincular.isPending}
                      onClick={async () => {
                        const gestor = usuarios.find((u) => u.role === 'SINDICO' && (u as any).condominioId === c.id);
                        if (!gestor) return;
                        if (!window.confirm(`Remover ${gestor.nome} como gestor deste condom?nio?`)) return;
                        try {
                          await desvincular.mutateAsync({ id: gestor.id, forcar: false });
                          toast.success('Gestor removido do condom?nio.');
                        } catch (err) {
                          toast.error(mensagemDeErro(err, 'N?o foi poss?vel remover o gestor.'));
                        }
                      }}
                    >
                      Remover gestor
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
