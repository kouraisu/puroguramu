import { normalizeBlocks } from './tree';
import type { Block } from './types';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeProgramToParam(program: Block[]): string {
  return toBase64Url(JSON.stringify(program));
}

export function decodeProgramFromParam(param: string): Block[] | null {
  try {
    const json = fromBase64Url(param.trim());
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return null;
    return normalizeBlocks(parsed as Block[]);
  } catch {
    return null;
  }
}

export function buildShareUrl(currentHref: string, program: Block[]): string {
  const url = new URL(currentHref);
  url.searchParams.set('p', encodeProgramToParam(program));
  return url.toString();
}
