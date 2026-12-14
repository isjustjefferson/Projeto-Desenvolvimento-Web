-- Completa o esquema de bancos existentes sem recriar dados de chamados ou usuários.
DO $$
BEGIN
    CREATE TABLE IF NOT EXISTS public.chamado_candidaturas (
        id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        chamado_id   integer NOT NULL,
        prestador_id integer NOT NULL,
        criado_em    timestamptz NOT NULL DEFAULT now()
    );

    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'public.chamado_candidaturas'::regclass
                     AND conname = 'chamado_candidaturas_unq') THEN
        ALTER TABLE public.chamado_candidaturas
            ADD CONSTRAINT chamado_candidaturas_unq UNIQUE (chamado_id, prestador_id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'public.chamado_candidaturas'::regclass
                     AND conname = 'chamado_candidaturas_chamado_fk') THEN
        ALTER TABLE public.chamado_candidaturas
            ADD CONSTRAINT chamado_candidaturas_chamado_fk
                FOREIGN KEY (chamado_id) REFERENCES public.chamados (id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conrelid = 'public.chamado_candidaturas'::regclass
                     AND conname = 'chamado_candidaturas_prestador_fk') THEN
        ALTER TABLE public.chamado_candidaturas
            ADD CONSTRAINT chamado_candidaturas_prestador_fk
                FOREIGN KEY (prestador_id) REFERENCES public.usuarios (id) ON DELETE RESTRICT;
    END IF;

    CREATE INDEX IF NOT EXISTS chamado_candidaturas_chamado_idx ON public.chamado_candidaturas (chamado_id);
    CREATE INDEX IF NOT EXISTS chamado_candidaturas_prestador_idx ON public.chamado_candidaturas (prestador_id);

    -- A API usa sua conexão PostgreSQL. A tabela não precisa de acesso pela API pública do Supabase.
    ALTER TABLE public.chamado_candidaturas ENABLE ROW LEVEL SECURITY;
END $$;
