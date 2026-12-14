import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator.js';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator.js';
import type { UsuarioInterno } from '../dados/seed.js';
import { CondominiosService } from './condominios.service.js';
import { CriarCondominioDto, DefinirGestorDto } from './dto/condominios.dto.js';

@Controller('condominios')
export class CondominiosController {
  constructor(private readonly condominios: CondominiosService) {}

  // Lista pública usada na entrada de prestadores (sem código de convite).
  @Get('publicos')
  listarPublicos() {
    return this.condominios.listarPublicos();
  }

  // O síndico precisa do código para convidar moradores; só vê o do próprio.
  @Get('meu')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('SINDICO')
  meu(@UsuarioAtual() autenticado: UsuarioInterno) {
    return this.condominios.obterDoSindico(autenticado);
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  listar() {
    return this.condominios.listar();
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  criar(@Body() dto: CriarCondominioDto) {
    return this.condominios.criar(dto);
  }

  @Patch(':id/gestor')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMINISTRADOR')
  definirGestor(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DefinirGestorDto,
  ) {
    return this.condominios.definirGestor(id, dto);
  }
}
