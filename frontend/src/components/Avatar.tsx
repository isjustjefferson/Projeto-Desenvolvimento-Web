import { avatarCor, iniciais } from '../helpers';

export function Avatar({
  nome,
  foto,
  className = 'h-8 w-8 text-xs',
}: {
  nome: string;
  foto?: string | null;
  className?: string;
}) {
  if (foto) {
    return (
      <img
        src={foto}
        alt="Foto de perfil"
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${avatarCor(
        nome,
      )} ${className}`}
    >
      {iniciais(nome)}
    </span>
  );
}
