import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ChamadoEntity } from './chamado.entity.js';
import { UsuarioEntity } from './usuario.entity.js';

@Entity('chamado_candidaturas')
export class ChamadoCandidaturaEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'integer', name: 'chamado_id', nullable: false })
  chamadoId!: number;

  @ManyToOne(() => ChamadoEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chamado_id' })
  chamado!: ChamadoEntity;

  @Column({ type: 'integer', name: 'prestador_id', nullable: false })
  prestadorId!: number;

  @ManyToOne(() => UsuarioEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'prestador_id' })
  prestador!: UsuarioEntity;

  @Column({ type: 'timestamptz', name: 'criado_em', nullable: false, default: () => 'now()' })
  criadoEm!: Date;
}
