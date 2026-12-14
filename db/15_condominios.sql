-- Multi-condomínio: condomínios, vínculo do usuário e solicitações de entrada.
--
-- Ordem:
--   - Banco novo: executar DEPOIS de 02..06 e ANTES do seed (07), para que o
--     seed já grave usuarios/chamados/locais com condominio_id.
--   - Banco existente: executar por último (depois de 14). O bloco de backfill
--     cria um condomínio padrão e associa os dados existentes.
--
-- Reexecutável: usa IF NOT EXISTS e consultas ao catálogo.

-- 1) Enum de status da solicitação de entrada no condomínio.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'solicitacao_status') THEN
        CREATE TYPE solicitacao_status AS ENUM ('PENDENTE', 'APROVADA', 'RECUSADA');
    END IF;
END $$;

-- 2) Condomínios. `papel` continua global em usuarios; o vínculo fica em
--    usuarios.condominio_id (1 condomínio por usuário).
CREATE TABLE IF NOT EXISTS condominios (
    id             integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome           varchar(160) NOT NULL,
    codigo_convite varchar(32)  NOT NULL,
    ativo          boolean      NOT NULL DEFAULT true,
    criado_em      timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT condominios_codigo_convite_unq UNIQUE (codigo_convite)
);

-- 3) Vínculo do usuário com o condomínio.
--    NULL para ADMINISTRADOR e para usuários com entrada ainda pendente.
-- O backfill de usuários só acontece na primeira criação da coluna. Na
-- reaplicação, NULL também representa contas pendentes ou desvinculadas.
DO $$
DECLARE
    v_condominio integer;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_attribute
        WHERE attrelid = 'public.usuarios'::regclass
          AND attname = 'condominio_id' AND NOT attisdropped
    ) THEN
        ALTER TABLE usuarios ADD COLUMN condominio_id integer;

        IF (EXISTS (SELECT 1 FROM chamados) OR EXISTS (SELECT 1 FROM locais)
            OR EXISTS (SELECT 1 FROM usuarios WHERE papel <> 'ADMINISTRADOR'))
           AND NOT EXISTS (SELECT 1 FROM condominios) THEN
            INSERT INTO condominios (nome, codigo_convite)
            VALUES ('Condomínio Principal', 'PRINCIPAL');
        END IF;

        SELECT min(id) INTO v_condominio FROM condominios;
        IF v_condominio IS NOT NULL THEN
            UPDATE usuarios SET condominio_id = v_condominio
                WHERE condominio_id IS NULL AND papel <> 'ADMINISTRADOR';
        END IF;
    END IF;
END $$;

-- 4) Solicitações de entrada:
--    - condômino: informa o código de convite;
--    - prestador: escolhe um condomínio na lista;
--    - gestor aceita e atribui o papel (CONDOMINO/PRESTADOR).
CREATE TABLE IF NOT EXISTS solicitacoes_entrada (
    id                integer            GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id        integer            NOT NULL,
    condominio_id     integer            NOT NULL,
    status            solicitacao_status NOT NULL DEFAULT 'PENDENTE',
    papel_solicitado  papel,
    papel_atribuido   papel,
    respondido_por_id integer,
    criado_em         timestamptz        NOT NULL DEFAULT now(),
    respondido_em     timestamptz
);

-- 5) Isolamento multi-tenant: chamados e locais pertencem a um condomínio.
ALTER TABLE chamados ADD COLUMN IF NOT EXISTS condominio_id integer;
ALTER TABLE locais   ADD COLUMN IF NOT EXISTS condominio_id integer;

-- 6) Chaves estrangeiras.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'usuarios_condominio_fk') THEN
        ALTER TABLE usuarios ADD CONSTRAINT usuarios_condominio_fk
            FOREIGN KEY (condominio_id) REFERENCES condominios (id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chamados_condominio_fk') THEN
        ALTER TABLE chamados ADD CONSTRAINT chamados_condominio_fk
            FOREIGN KEY (condominio_id) REFERENCES condominios (id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'locais_condominio_fk') THEN
        ALTER TABLE locais ADD CONSTRAINT locais_condominio_fk
            FOREIGN KEY (condominio_id) REFERENCES condominios (id) ON DELETE RESTRICT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_entrada_usuario_fk') THEN
        ALTER TABLE solicitacoes_entrada ADD CONSTRAINT solicitacoes_entrada_usuario_fk
            FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_entrada_condominio_fk') THEN
        ALTER TABLE solicitacoes_entrada ADD CONSTRAINT solicitacoes_entrada_condominio_fk
            FOREIGN KEY (condominio_id) REFERENCES condominios (id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'solicitacoes_entrada_respondido_por_fk') THEN
        ALTER TABLE solicitacoes_entrada ADD CONSTRAINT solicitacoes_entrada_respondido_por_fk
            FOREIGN KEY (respondido_por_id) REFERENCES usuarios (id) ON DELETE SET NULL;
    END IF;
END $$;

-- 7) Backfill para bancos existentes. Cria um condomínio padrão quando já há
--    dados e nenhum condomínio cadastrado, depois associa chamados e locais.
--    Os usuários legados foram associados na criação da coluna. Banco novo não cria nada aqui: o seed
--    é quem insere o condomínio de demonstração.
DO $$
DECLARE
    v_existe_dado boolean;
    v_condominio  integer;
BEGIN
    SELECT EXISTS (SELECT 1 FROM chamados)
        OR EXISTS (SELECT 1 FROM locais)
        OR EXISTS (SELECT 1 FROM usuarios WHERE papel <> 'ADMINISTRADOR')
        INTO v_existe_dado;

    IF v_existe_dado AND NOT EXISTS (SELECT 1 FROM condominios) THEN
        INSERT INTO condominios (nome, codigo_convite)
        VALUES ('Condomínio Principal', 'PRINCIPAL');
    END IF;

    SELECT min(id) INTO v_condominio FROM condominios;

    IF v_condominio IS NOT NULL THEN
        UPDATE chamados SET condominio_id = v_condominio WHERE condominio_id IS NULL;
        UPDATE locais   SET condominio_id = v_condominio WHERE condominio_id IS NULL;
    END IF;
END $$;

-- 8) Chamados e locais sempre precisam de condomínio. Só aperta a restrição se
--    não restarem nulos (bancos existentes foram preenchidos no passo 7; bancos
--    novos estão vazios neste ponto).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM chamados WHERE condominio_id IS NULL)
       AND NOT EXISTS (SELECT 1 FROM locais WHERE condominio_id IS NULL) THEN
        ALTER TABLE chamados ALTER COLUMN condominio_id SET NOT NULL;
        ALTER TABLE locais   ALTER COLUMN condominio_id SET NOT NULL;
    END IF;
END $$;

-- 9) Índices e unicidade.
CREATE INDEX IF NOT EXISTS usuarios_condominio_idx  ON usuarios (condominio_id);
CREATE INDEX IF NOT EXISTS chamados_condominio_idx  ON chamados (condominio_id);
CREATE INDEX IF NOT EXISTS locais_condominio_idx    ON locais (condominio_id);
CREATE INDEX IF NOT EXISTS solicitacoes_entrada_condominio_idx ON solicitacoes_entrada (condominio_id);
CREATE INDEX IF NOT EXISTS solicitacoes_entrada_status_idx     ON solicitacoes_entrada (status);

-- Apenas uma solicitação pendente por usuário.
CREATE UNIQUE INDEX IF NOT EXISTS solicitacoes_entrada_pendente_unq
    ON solicitacoes_entrada (usuario_id) WHERE status = 'PENDENTE';

-- No máximo um gestor (SINDICO) por condomínio.
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_gestor_unq
    ON usuarios (condominio_id) WHERE papel = 'SINDICO' AND condominio_id IS NOT NULL;

-- 10) Reconcilia tokens_reset com a entidade TokenResetEntity
--     (db/02_tabelas.sql já cria no formato novo). A recuperação de senha nunca
--     foi implementada, então a tabela antiga está vazia; recriamos apenas se o
--     schema antigo (sem coluna `id`) for detectado.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'tokens_reset'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'tokens_reset' AND column_name = 'id'
    ) THEN
        DROP TABLE tokens_reset;
        CREATE TABLE tokens_reset (
            id         integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            usuario_id integer      NOT NULL,
            token      varchar(128) NOT NULL,
            expira_em  timestamptz  NOT NULL,
            usado_em   timestamptz,
            criado_em  timestamptz  NOT NULL DEFAULT now(),
            CONSTRAINT tokens_reset_token_unq UNIQUE (token),
            CONSTRAINT tokens_reset_usuario_fk FOREIGN KEY (usuario_id)
                REFERENCES usuarios (id) ON DELETE CASCADE
        );
        CREATE INDEX tokens_reset_expira_idx ON tokens_reset (expira_em);
    END IF;
END $$;
