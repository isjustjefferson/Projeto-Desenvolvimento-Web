import type { ResultadoOcr } from '../api/ocr';

export function ResultadoAnaliseOcr({ resultado }: { resultado: ResultadoOcr | null }) {
  const itens = resultado?.itens ?? [];

  return (
    <div>
      {itens.length > 0 ? (
        <>
          <p className="font-medium">Itens sugeridos para conferência</p>
          <ul className="ml-4 list-disc">
            {itens.map((item, indice) => (
              <li key={indice}>
                {item.descricao}
                {item.quantidade && ` · Qtd. ${item.quantidade}`}
                {item.unitario && ` · Unit. ${item.unitario}`}
                {item.valor && ` · Valor ${item.valor}`}
              </li>
            ))}
          </ul>
        </>
      ) : <p>A análise terminou sem identificar itens estruturados.</p>}
      {resultado?.texto && (
        <details className="mt-1">
          <summary>Texto reconhecido</summary>
          <pre className="whitespace-pre-wrap break-words">{resultado.texto}</pre>
        </details>
      )}
    </div>
  );
}
