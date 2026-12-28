/** A brand's file (fork-only, 074_motib_brand_file): documents in force and accesses. */

export const ACCESS_STATES = ['falta', 'sin_verificar', 'listo'] as const;
export type AccessState = (typeof ACCESS_STATES)[number];

interface BaseEntry {
  id: string;
  brand_id: string;
  title: string;
  detail: string | null;
  url: string | null;
  checked_on: string | null;
}

export interface BrandDocument extends BaseEntry {
  kind: 'documento';
  state: null;
}

export interface BrandAccess extends BaseEntry {
  kind: 'acceso';
  state: AccessState;
}

export type BrandEntry = BrandDocument | BrandAccess;
