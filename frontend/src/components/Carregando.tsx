// Esqueleto pulsando no lugar do conteúdo; o texto fica para leitores de tela.
export function Carregando({
  texto,
  linhas = 4,
}: {
  texto: string;
  linhas?: number;
}) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{texto}</span>
      <div aria-hidden="true" className="skeleton h-8 w-48" />
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} aria-hidden="true" className="skeleton h-16 w-full" />
      ))}
    </div>
  );
}
