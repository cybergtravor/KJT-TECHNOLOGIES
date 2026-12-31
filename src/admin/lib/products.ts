/**
 * Solutions & products (e.g. Skulora) — CMS data access. Published rows
 * are readable by the public website; only content roles can write.
 */
import { check, db } from './db';

export interface ProductFeature {
  title: string;
  text: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  summary: string | null;
  description: string | null;
  category: string | null;
  audience: string | null;
  features: ProductFeature[];
  image_url: string | null;
  logo_url: string | null;
  website_url: string | null;
  cta_label: string | null;
  status: 'draft' | 'published' | 'archived';
  is_featured: boolean;
  sort_order: number;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type ProductInput = Omit<Product, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>;

export const EMPTY_PRODUCT: ProductInput = {
  slug: '',
  name: '',
  tagline: '',
  summary: '',
  description: '',
  category: '',
  audience: '',
  features: [],
  image_url: null,
  logo_url: null,
  website_url: null,
  cta_label: 'Request a demonstration',
  status: 'draft',
  is_featured: false,
  sort_order: 100,
  seo_title: null,
  seo_description: null,
};

const clean = (p: ProductInput) => ({
  ...p,
  website_url: p.website_url?.trim() || null,
  features: (p.features || []).filter((f) => f.title.trim()).map((f) => ({ title: f.title.trim(), text: f.text.trim() })),
});

export async function listProducts(): Promise<Product[]> {
  return (check(await db().from('products').select('*').is('deleted_at', null).order('sort_order').order('name')) || []) as Product[];
}

export async function saveProduct(p: ProductInput, id?: string): Promise<Product> {
  const q = id ? db().from('products').update(clean(p)).eq('id', id) : db().from('products').insert(clean(p));
  return check(await q.select('*').single()) as Product;
}

/** Soft delete: hidden from the website and CMS lists; the row is kept. */
export async function removeProduct(id: string): Promise<void> {
  check(await db().from('products').update({ deleted_at: new Date().toISOString(), status: 'archived' }).eq('id', id));
}
