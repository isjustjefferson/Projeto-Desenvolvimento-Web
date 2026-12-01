// Redimensiona e comprime uma imagem no cliente antes de enviá-la à API.
// As fotos trafegam como data URL (base64), então sem isso uma foto de
// celular estoura o limite do corpo da requisição e incha as listagens.

type ImagemCarregada = ImageBitmap | HTMLImageElement;

export async function comprimirImagem(
  arquivo: File,
  maxLado = 1600,
  qualidade = 0.7,
): Promise<string> {
  if (!arquivo.type.startsWith('image/')) {
    throw new Error('O arquivo selecionado não é uma imagem.');
  }
  try {
    const canvas = await redimensionarImagem(arquivo, maxLado);
    return canvas.toDataURL('image/jpeg', qualidade);
  } catch {
    // Se a compressão falhar, envia o original para não travar o usuário.
    return lerComoDataUrl(arquivo);
  }
}

export async function comprimirImagemArquivo(arquivo: File): Promise<File> {
  const canvas = await redimensionarImagem(arquivo, 2000, '#fff');
  const jpeg = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.type === 'image/jpeg' && blob.size > 0) {
        resolve(blob);
      } else {
        reject(new Error('Não foi possível converter a imagem para JPEG.'));
      }
    }, 'image/jpeg', 0.85);
  });
  const nome = arquivo.name.replace(/\.[^.]+$/, '') + '.jpg';
  return new File([jpeg], nome, { type: jpeg.type });
}

async function redimensionarImagem(arquivo: File, maxLado: number, fundo?: string) {
  const imagem = await carregarImagem(arquivo);
  try {
    const escala = Math.min(1, maxLado / Math.max(imagem.width, imagem.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(imagem.width * escala));
    canvas.height = Math.max(1, Math.round(imagem.height * escala));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível.');
    if (fundo) {
      ctx.fillStyle = fundo;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    if ('close' in imagem) imagem.close();
  }
}

async function carregarImagem(arquivo: File): Promise<ImagemCarregada> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(arquivo);
    } catch {
      // cai para o carregamento via <img>
    }
  }
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Não foi possível ler a imagem.'));
    };
    img.src = url;
  });
}

export function lerComoDataUrl(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(arquivo);
  });
}
