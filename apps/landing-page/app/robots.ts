import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/components/links'

export const dynamic = 'force-static'

// Every crawler, search and AI alike, may read the whole site.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/' }], sitemap: `${SITE_URL}/sitemap.xml` }
}
