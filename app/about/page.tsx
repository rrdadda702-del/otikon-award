import Link from 'next/link';
import { Card } from '@/components/ui/primitives';

export default function AboutPage() {
  const pillars = [
    {
      num: '01',
      title: '100% Public Voting',
      body: 'Every OTIKON AWARD 2026 winner is decided exclusively by verified community votes. No jury panels and no administrator winner overrides exist.',
    },
    {
      num: '02',
      title: '2026 Eligibility Window',
      body: 'Titles must premiere or air verified eligible episodes between January 1, 2026 and December 31, 2026. Delayed 2027 titles are tracked separately and excluded.',
    },
    {
      num: '03',
      title: 'Community Suggestions + Admin Review',
      body: 'Verified users submit nominee suggestions with explanations. Administrators verify eligibility and category alignment before nominees enter the ballot.',
    },
    {
      num: '04',
      title: 'Hidden Results & Audit Integrity',
      body: 'Live vote totals remain strictly hidden during voting. Every vote and vote edit is transactionally recorded with an immutable audit log.',
    },
  ];

  return (
    <section className="max-w-5xl mx-auto px-6 py-14 space-y-10">
      <div>
        <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase mb-2">
          ABOUT OTIKON AWARD 2026
        </div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold mb-4">
          Built for <em className="text-[#d8b76a] italic font-medium">transparency.</em>
        </h1>
        <p className="text-sm text-[#a19da0] leading-relaxed max-w-2xl">
          OTIKON AWARD 2026 combines a verified 2026 anime, character, voice actor, music, and studio database with a
          public-only awards voting platform.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-5">
        {pillars.map((p) => (
          <Card key={p.num} className="p-6 space-y-2">
            <div className="text-xs font-bold text-[#d8b76a]">{p.num}</div>
            <h2 className="font-display text-xl font-semibold">{p.title}</h2>
            <p className="text-xs text-[#b5afa8] leading-relaxed">{p.body}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/awards" className="px-5 py-3 bg-[#d8b76a] text-[#17130c] font-semibold text-xs rounded-sm">
          Browse Categories
        </Link>
        <Link href="/vote" className="px-5 py-3 border border-[#d8b76a]/50 text-[#d8b76a] text-xs rounded-sm">
          Go to Voting Portal
        </Link>
      </div>
    </section>
  );
}
