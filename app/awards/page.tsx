import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getOrCreate2026Edition } from '@/lib/auth';
import { CATEGORY_GROUPS } from '@/lib/constants';
import AwardsExplorer, { type ExplorerCategory } from '@/components/AwardsExplorer';
import type { NomineeMetadata } from '@/components/NomineeMedia';

export const dynamic = 'force-dynamic';

export default async function AwardsPage() {
  const edition = await getOrCreate2026Edition();
  const categories = await prisma.awardCategory.findMany({
    where: { editionId: edition.id, active: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      nominations: {
        where: { removedAt: null },
        orderBy: { approvedAt: 'asc' },
      },
    },
  });

  const grouped = new Map<string, ExplorerCategory[]>();
  for (const cat of categories) {
    const arr = grouped.get(cat.groupName) || [];
    arr.push({
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      groupName: cat.groupName,
      nomineeType: cat.nomineeType,
      description: cat.description,
      nominations: cat.nominations.map((n) => ({
        id: n.id,
        nomineeLabel: n.nomineeLabel,
        nomineeSubtitle: n.nomineeSubtitle,
        imageUrl: n.imageUrl,
        description: n.description,
        sourceName: n.sourceName,
        verificationStatus: n.verificationStatus,
        metadata: (n.metadata || null) as NomineeMetadata | null,
      })),
    });
    grouped.set(cat.groupName, arr);
  }

  const explorerGroups = [...grouped.entries()].map(([groupKey, cats]) => ({
    groupKey,
    groupLabel: CATEGORY_GROUPS[groupKey] || groupKey,
    categories: cats,
  }));

  return (
    <section className="max-w-[1440px] mx-auto px-6 lg:px-12 py-12 space-y-12">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-3">
          <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">
            OTIKON AWARD · 2026 EDITION
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold">
            Award categories <em className="text-[#d8b76a] italic font-medium">&amp; nominees</em>
          </h1>
          <p className="text-sm text-[#a19da0] max-w-2xl leading-relaxed">
            Explore all {categories.length} official 2026 categories across Anime, Characters, Music, Voice Acting,
            Technical Craft, Episodes, and Community Discovery. Only verified 2026 releases (Jan 1 – Dec 31, 2026) qualify.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href="/suggestions"
            className="px-5 py-3 border border-[#d8b76a]/60 text-[#d8b76a] text-xs font-semibold rounded-sm hover:bg-[#d8b76a]/10"
          >
            Suggest a Nominee
          </Link>
          <Link
            href="/vote"
            className="px-5 py-3 bg-[#d8b76a] text-[#17130c] text-xs font-bold rounded-sm hover:bg-[#efd28c]"
          >
            Open Voting Ballot →
          </Link>
        </div>
      </div>

      <AwardsExplorer groups={explorerGroups} />
    </section>
  );
}
