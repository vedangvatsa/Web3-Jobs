import { redirect } from 'next/navigation';
import { getAllCbdcSlugs } from '@/lib/cbdcs';

export const dynamic = 'force-static';

export async function generateStaticParams() {
  const slugs = getAllCbdcSlugs();
  return slugs.map((slug) => ({ slug }));
}

export default async function CbdcLegacyRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/${slug}`);
}
