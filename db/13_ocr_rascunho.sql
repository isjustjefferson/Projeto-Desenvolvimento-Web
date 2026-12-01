-- Imagens temporárias para análise antes de gravar uma despesa.
ALTER TABLE public.trabalhos_ocr
    ALTER COLUMN anexo_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS rascunho_chamado_id integer REFERENCES public.chamados(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS rascunho_usuario_id integer REFERENCES public.usuarios(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS rascunho_hash text,
    ADD COLUMN IF NOT EXISTS rascunho_mime_type text,
    ADD COLUMN IF NOT EXISTS rascunho_imagem bytea,
    ADD COLUMN IF NOT EXISTS rascunho_expira_em timestamptz;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.trabalhos_ocr'::regclass AND conname = 'trabalhos_ocr_origem_check'
    ) THEN
        ALTER TABLE public.trabalhos_ocr ADD CONSTRAINT trabalhos_ocr_origem_check CHECK (
            (anexo_id IS NOT NULL
                AND rascunho_chamado_id IS NULL AND rascunho_usuario_id IS NULL
                AND rascunho_hash IS NULL AND rascunho_mime_type IS NULL
                AND rascunho_imagem IS NULL AND rascunho_expira_em IS NULL)
            OR
            (anexo_id IS NULL
                AND rascunho_chamado_id IS NOT NULL AND rascunho_usuario_id IS NOT NULL
                AND rascunho_hash IS NOT NULL AND rascunho_mime_type IS NOT NULL
                AND rascunho_expira_em IS NOT NULL
                AND (rascunho_imagem IS NOT NULL) = (estado IN ('PENDENTE', 'PROCESSANDO')))
        );
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS trabalhos_ocr_rascunho_hash_idx
    ON public.trabalhos_ocr (rascunho_usuario_id, rascunho_chamado_id, rascunho_hash)
    WHERE anexo_id IS NULL;

CREATE INDEX IF NOT EXISTS trabalhos_ocr_rascunho_expiracao_idx
    ON public.trabalhos_ocr (rascunho_expira_em)
    WHERE rascunho_expira_em IS NOT NULL;

ALTER TABLE public.trabalhos_ocr ENABLE ROW LEVEL SECURITY;
