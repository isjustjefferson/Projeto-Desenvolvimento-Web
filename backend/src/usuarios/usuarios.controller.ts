import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator.js';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import type { UsuarioInterno } from '../dados/seed.js';
import { AlterarRoleDto, CriarUsuarioDto, DesvincularUsuarioDto, EditarDetalheDto } from './dto/usuarios.dto.js';
import { UsuariosService } from './usuarios.service.js';

@Controller('usuarios')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMINISTRADOR')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  @Roles('ADMINISTRADOR', 'SINDICO')
  listar(@UsuarioAtual() autenticado: UsuarioInterno) {
    return this.usuarios.listar(autenticado);
  }

  // Qualquer usuário autenticado pode ver o resumo (nomes/prestadores),
  // restrito aos membros do próprio condomínio (exceto administrador).
  @Get('resumo')
  @Roles('CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR')
  listarResumo(@UsuarioAtual() autenticado: UsuarioInterno) {
    return this.usuarios.listarResumo(autenticado);
  }

  @Post()
  @Roles('ADMINISTRADOR', 'SINDICO')
  criar(
    @Body() dto: CriarUsuarioDto,
    @UsuarioAtual() autenticado: UsuarioInterno,
  ) {
    return this.usuarios.criar(dto, autenticado);
  }

  @Patch(':id/role')
  alterarRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AlterarRoleDto,
    @UsuarioAtual() autenticado: UsuarioInterno,
  ) {
    return this.usuarios.alterarRole(id, dto, autenticado.id);
  }

  @Patch(':id/detalhe')
  editarDetalhe(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EditarDetalheDto,
  ) {
    return this.usuarios.editarDetalhe(id, dto.detalhe);
  }

  @Post(':id/token-reset')
  @Roles('ADMINISTRADOR', 'SINDICO')
  gerarTokenReset(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() autenticado: UsuarioInterno,
  ) {
    return this.usuarios.gerarTokenReset(id, autenticado);
  }

  @Get(':id/desvinculacao-impacto')
  @Roles('ADMINISTRADOR', 'SINDICO')
  impactoDesvinculacao(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() autenticado: UsuarioInterno,
  ) {
    return this.usuarios.impactoDesvinculacao(id, autenticado);
  }

  @Post(':id/desvincular')
  @Roles('ADMINISTRADOR', 'SINDICO')
  desvincular(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DesvincularUsuarioDto,
    @UsuarioAtual() autenticado: UsuarioInterno,
  ) {
    return this.usuarios.desvincular(id, autenticado, !!dto.forcar);
  }

  @Delete(':id')
  excluir(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() autenticado: UsuarioInterno,
  ) {
    return this.usuarios.excluir(id, autenticado.id);
  }
}