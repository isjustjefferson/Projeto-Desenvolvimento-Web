import { vi } from 'vitest';
import type { StoreService } from '../../../backend/src/dados/store.service.js';
import type { ChamadoEntity } from '../../../backend/src/database/entities/chamado.entity.js';
import { HistoricoEntity } from '../../../backend/src/database/entities/historico.entity.js';
import { mapHistoricoToContrato } from '../../../backend/src/database/mappers/historico.mapper.js';

// O aceite só tem implementação com repositórios. Nesta fixture, eles leem e
// gravam no mesmo StoreService usado pelas outras operações da suíte.
export function repositoriosParaRespostaDaIndicacao(store: StoreService) {
  return {
    chamados: {
      async findOne({ where: { id } }: { where: { id: number } }) {
        const chamado = store.getChamadoPorId(id);
        if (!chamado) return null;
        const autor = store.getUsuarioInternoPorId(chamado.criadoPorId)!;
        return {
          ...chamado,
          tecnicoId: chamado.prestadorId ?? null,
          criadoPor: {
            ...autor,
            papel: autor.role,
            criadoEm: new Date(autor.criadoEm ?? chamado.criadoEm),
          },
          foto: null,
          criadoEm: new Date(chamado.criadoEm),
          atualizadoEm: new Date(chamado.atualizadoEm),
          historicos: chamado.historico.map((evento) => ({
            id: evento.id,
            usuarioId: evento.usuarioId,
            deStatus: evento.de ?? null,
            paraStatus: evento.para,
            dataHora: new Date(evento.dataHora),
            observacao: evento.observacao ?? null,
          })),
        };
      },
      create: (chamado: ChamadoEntity) => chamado,
      async save(chamado: ChamadoEntity) {
        const atual = store.getChamadoPorId(chamado.id)!;
        store.salvarChamado({
          ...atual,
          status: chamado.status,
          prioridade: chamado.prioridade,
          prestadorId: chamado.tecnicoId,
          atualizadoEm: chamado.atualizadoEm.toISOString(),
        });
        return chamado;
      },
    },
    historicos: {
      create: (evento: HistoricoEntity) => evento,
      async save(evento: HistoricoEntity) {
        const chamado = store.getChamadoPorId(evento.chamadoId)!;
        const salvo = Object.assign(new HistoricoEntity(), evento, {
          id: store.incProximoIdHistorico(),
        });
        store.salvarChamado({
          ...chamado,
          historico: [mapHistoricoToContrato(salvo), ...chamado.historico],
        });
        return salvo;
      },
    },
  };
}

// A aplicação de teste já foi inicializada sem DataSource. A troca de ambiente
// vale apenas durante a chamada do aceite/recusa, que usa os repositórios acima.
export async function responderComRepositorios<T>(
  responder: () => PromiseLike<T>,
): Promise<T> {
  const nodeEnv = process.env.NODE_ENV;
  const vitest = process.env.VITEST;
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('VITEST', undefined);
  try {
    return await responder();
  } finally {
    vi.stubEnv('NODE_ENV', nodeEnv);
    vi.stubEnv('VITEST', vitest);
  }
}
