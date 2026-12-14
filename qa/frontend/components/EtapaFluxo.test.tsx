import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Status } from '../../../frontend/src/types';
import { EtapaFluxo } from '../../../frontend/src/components/EtapaFluxo';

function estados(status: Status) {
  render(<EtapaFluxo status={status} />);
  return screen
    .getAllByRole('listitem')
    .map((item) => `${item.textContent}:${item.getAttribute('data-estado')}`);
}

describe('EtapaFluxo', () => {
  it('marca a triagem como etapa atual de um chamado recém-aberto', () => {
    expect(estados('AGUARDANDO_APROVACAO')).toEqual([
      'Abertura:feita',
      'Triagem:atual',
      'Atendimento:pendente',
      'Conclusão:pendente',
    ]);
    expect(screen.getByText('Triagem').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
  });

  it('dá todas as etapas como feitas quando concluído', () => {
    expect(estados('CONCLUIDO').every((e) => e.endsWith(':feita'))).toBe(true);
  });

  it('para na triagem quando o chamado é recusado', () => {
    expect(estados('RECUSADO')).toEqual([
      'Abertura:feita',
      'Triagem:parada',
      'Atendimento:pendente',
      'Conclusão:pendente',
    ]);
  });

  it('para no atendimento quando o prestador recusa', () => {
    expect(estados('RECUSADO_PELO_PRESTADOR')[2]).toBe('Atendimento:parada');
  });
});
