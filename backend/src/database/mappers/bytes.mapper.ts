export function bufferToBase64(buf: Buffer | null): string | undefined {
  if (!buf) return undefined;
  return buf.toString('base64');
}

// Aceita base64 puro ou data URL (`data:image/jpeg;base64,...`): o frontend
// envia data URL e o prefixo não pode virar bytes da imagem.
export function base64ToBuffer(b64: string | undefined | null): Buffer | null {
  if (!b64) return null;
  return Buffer.from(b64.replace(/^data:[^,]*;base64,/i, ''), 'base64');
}
