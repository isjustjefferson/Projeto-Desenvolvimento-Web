import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CondominioEntity } from './condominio.entity.js';
import { UsuarioEntity } from './usuario.entity.js';

export type StatusSolicitacao = 'PENDENTE' | 'APROVADA' | 'RECUSADA';
export type PapelSolicitacao = 'CONDOMINO' | 'PRESTADOR' | 'SINDICO' | 'ADMINISTRADOR';

const PAPEIS: PapelSolicitacao[] = ['CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR'];

@Entity('solicitacoes_entrada')
export class SolicitacaoEntradaEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer', name: 'usuario_id', nullable: false })
  usuarioId!: number;

  @ManyToOne(() => UsuarioEntity)
  @JoinColumn({ name: 'usuario_id' })
  usuario!: UsuarioEntity;

  @Column({ type: 'integer', name: 'condominio_id', nullable: false })
  condominioId!: number;

  @ManyToOne(() => CondominioEntity)
  @JoinColumn({ name: 'condominio_id' })
  condominio!: CondominioEntity;

  @Column({
    type: 'enum',
    enum: ['PENDENTE', 'APROVADA', 'RECUSADA'],
    name: 'status',
    nullable: false,
    default: 'PENDENTE',
  })
  status!: StatusSolicitacao;

  @Column({ type: 'enum', enum: PAPEIS, name: 'papel_solicitado', nullable: true })
  papelSolicitado!: PapelSolicitacao | null;

  @Column({ type: 'enum', enum: PAPEIS, name: 'papel_atribuido', nullable: true })
  papelAtribuido!: PapelSolicitacao | null;

  @Column({ type: 'integer', name: 'respondido_por_id', nullable: true })
  respondidoPorId!: number | null;

  @ManyToOne(() => UsuarioEntity, { nullable: true })
  @JoinColumn({ name: 'respondido_por_id' })
  respondidoPor!: UsuarioEntity | null;

  @Column({ type: 'timestamptz', name: 'criado_em', nullable: false, default: () => 'now()' })
  criadoEm!: Date;

  @Column({ type: 'timestamptz', name: 'respondido_em', nullable: true })
  respondidoEm!: Date | null;
}
