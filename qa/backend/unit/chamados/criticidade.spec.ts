import { describe, expect, it } from 'vitest';
import { classificarChamado } from '../../../../backend/src/chamados/criticidade.js';

describe('Classificação de sinais de incêndio', () => {
  it.each([
    'A luminária pisca sem fumaça ou cheiro de queimado.',
    'A luminária pisca, mas não tem fumaça nem cheiro de queimado.',
    'A luminária pisca sem faíscas, fumaça ou cheiro de queimado.',
    'Não há sinais de fumaça. Não senti cheiro forte de queimado.',
  ])('não pontua sinais negados: %s', (descricao) => {
    const resultado = classificarChamado({ titulo: 'Luminária piscando', categoria: 'ELETRICA', descricao });

    expect(resultado).toMatchObject({ prioridadeSugerida: 'MEDIA', pontuacao: 30 });
    expect(resultado.motivos).toEqual(['Categoria Elétrica (+30)']);
  });

  it.each([
    'Está saindo fumaça da luminária.',
    'A luminária está com cheiro de queimado.',
    'Não há fumaça, mas há cheiro de queimado.',
    'Sem cheiro de queimado. Está saindo fumaça.',
    'Sem fumaça e com cheiro de queimado.',
    'Sem cheiro de queimado no início, mas agora tem cheiro de queimado.',
    'Sem fumaça, cheiro de queimado forte no corredor.',
    'Sem fumaça nem cheiro de queimado, mas houve choque.',
  ])('mantém a prioridade crítica quando há um sinal de risco: %s', (descricao) => {
    const resultado = classificarChamado({ titulo: 'Luminária piscando', categoria: 'ELETRICA', descricao });

    expect(resultado).toMatchObject({ prioridadeSugerida: 'CRITICA', pontuacao: 80 });
  });

  it('mantém a pontuação de uma falta de energia sem sinais de incêndio', () => {
    const resultado = classificarChamado({
      titulo: 'Corredor sem energia', categoria: 'ELETRICA', descricao: 'Sem fumaça nem cheiro de queimado.',
    });

    expect(resultado).toMatchObject({ prioridadeSugerida: 'ALTA', pontuacao: 60 });
    expect(resultado.motivos).toContain('Termo "sem energia" (+30)');
  });
});
