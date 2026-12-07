import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('condominios')
export class CondominioEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  id!: number;

  @Column({ type: 'varchar', length: 160, name: 'nome', nullable: false })
  nome!: string;

  @Column({ type: 'varchar', length: 32, name: 'codigo_convite', nullable: false, unique: true })
  codigoConvite!: string;

  @Column({ type: 'boolean', name: 'ativo', nullable: false, default: true })
  ativo!: boolean;

  @Column({ type: 'timestamptz', name: 'criado_em', nullable: false, default: () => 'now()' })
  criadoEm!: Date;
}
