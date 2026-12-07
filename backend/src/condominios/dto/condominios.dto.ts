import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import type { Role } from '../../contrato.js';

const PAPEIS_ENTRADA: Role[] = ['CONDOMINO', 'PRESTADOR'];

export class CriarCondominioDto {
  @IsString()
  @IsNotEmpty({ message: 'Informe o nome do condomínio.' })
  @MaxLength(160)
  nome!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  codigoConvite?: string;
}

export class DefinirGestorDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  usuarioId?: number;

  @IsOptional()
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email?: string;

  @IsOptional()
  @IsBoolean()
  criarSeNaoExistir?: boolean;
}

export class EntrarCondominioDto {
  @IsIn(PAPEIS_ENTRADA, { message: 'Tipo de entrada inválido.' })
  tipo!: 'CONDOMINO' | 'PRESTADOR';

  @IsOptional()
  @IsString()
  @MaxLength(32)
  codigoConvite?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  condominioId?: number;
}

export class AprovarSolicitacaoDto {
  @IsIn(PAPEIS_ENTRADA, { message: 'Papel inválido. Use CONDOMINO ou PRESTADOR.' })
  papel!: 'CONDOMINO' | 'PRESTADOR';

  @IsOptional()
  @IsString()
  @MaxLength(80)
  especialidade?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'Informe um setor válido.' })
  setor?: string;
}

export class RecusarSolicitacaoDto {
  @IsOptional()
  @IsString()
  @MaxLength(280)
  motivo?: string;
}
