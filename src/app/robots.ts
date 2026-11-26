import type { MetadataRoute } from 'next';

// Página interna: fora dos buscadores.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } };
}
