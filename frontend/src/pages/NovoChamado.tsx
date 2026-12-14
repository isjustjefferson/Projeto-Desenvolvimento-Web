import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ImageSquareIcon,
  WarningCircleIcon,
  XIcon,
} from '../components/icones';
import { useCriarChamado } from '../hooks/useChamados';
import { mensagemDeErro } from '../api/client';
import { comprimirImagem } from '../imagem';
import { categoriaLabel } from '../helpers';
import type { Categoria } from '../types';

const categorias = Object.keys(categoriaLabel) as Categoria[];

export function NovoChamado() {
  const navigate = useNavigate();
  const criarChamado = useCriarChamado();

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState<Categoria>('ELETRICA');
  const [predio, setPredio] = useState('');
  const [andar, setAndar] = useState('');
  const [sala, setSala] = useState('');
  const [foto, setFoto] = useState('');
  const [fotoNome, setFotoNome] = useState('');
  const [erro, setErro] = useState('');

  // RN do condômino: ele NÃO define prioridade (o síndico define na aprovação)

  async function onArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    setFotoNome(arquivo.name);
    setErro('');
    try {
      setFoto(await comprimirImagem(arquivo));
    } catch {
      setErro('Não foi possível processar a imagem selecionada.');
    } finally {
      input.value = '';
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    if (!titulo.trim() || !descricao.trim() || !predio.trim()) {
      setErro('Preencha título, descrição e prédio.');
      return;
    }
    try {
      const chamado = await criarChamado.mutateAsync({
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        categoria,
        local: {
          predio: predio.trim(),
          andar: andar.trim() || undefined,
          sala: sala.trim() || undefined,
        },
        foto: foto || undefined,
      });
      toast.success(`Chamado #${chamado.id} aberto com sucesso.`);
      navigate(`/chamados/${chamado.id}`);
    } catch (err) {
      setErro(mensagemDeErro(err, 'Não foi possível abrir o chamado.'));
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div>
        <h1 className="page-title">Novo Chamado</h1>
        <p className="text-sm text-muted">
          Descreva o problema. Ele ficará aguardando aprovação do síndico.
        </p>
      </div>

      <form onSubmit={enviar} className="card space-y-4">
        <div>
          <label className="label">Título do problema</label>
          <input
            className="input"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ex: Tomada sem energia"
            required
          />
        </div>

        <div>
          <label className="label">Categoria</label>
          <select
            className="input"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value as Categoria)}
          >
            {categorias.map((c) => (
              <option key={c} value={c}>{categoriaLabel[c]}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Local</label>
          <div className="grid grid-cols-3 gap-2">
            <input
              className="input"
              placeholder="Bloco/Torre"
              value={predio}
              onChange={(e) => setPredio(e.target.value)}
              required
            />
            <input
              className="input"
              placeholder="Andar"
              value={andar}
              onChange={(e) => setAndar(e.target.value)}
              required
            />
            <input
              className="input"
              placeholder="Lugar"
              value={sala}
              onChange={(e) => setSala(e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label className="label">Foto (opcional)</label>
          {foto ? (
            <div className="relative overflow-hidden rounded-lg border border-line">
              <img
                src={foto}
                alt={fotoNome}
                className="h-40 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setFoto('');
                  setFotoNome('');
                }}
                className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-xs text-white hover:bg-black/80"
              >
                <XIcon className="h-3.5 w-3.5" /> Remover
              </button>
              <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[11px] text-white">
                {fotoNome}
              </span>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong px-4 py-8 text-center transition hover:border-brand-400 hover:bg-surface-muted">
              <ImageSquareIcon className="h-8 w-8 text-muted" />
              <span className="text-sm font-medium text-muted">
                Clique para anexar uma foto
              </span>
              <span className="text-xs text-muted">
                JPG ou PNG (armazenado no servidor da demonstração)
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onArquivo}
              />
            </label>
          )}
        </div>

        <div>
          <label className="label">Descrição do problema</label>
          <textarea
            className="input min-h-[100px]"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Descreva o que está acontecendo para facilitar o atendimento."
            required
          />
        </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <WarningCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            A prioridade será conferida pelo síndico durante a triagem.
          </span>
        </div>

        {erro && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {erro}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={criarChamado.isPending}
          >
            {criarChamado.isPending ? 'Abrindo…' : 'Abrir chamado'}
          </button>
        </div>
      </form>
    </div>
  );
}
