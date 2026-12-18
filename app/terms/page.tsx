import { Card } from '@/components/ui/primitives';

export default function TermsPage() {
  return (
    <section className="max-w-4xl mx-auto px-6 py-12 space-y-6">
      <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">TERMS OF SERVICE</div>
      <h1 className="font-display text-4xl font-semibold">OTIKON AWARD 2026 Terms</h1>
      <Card className="p-6 space-y-4 text-sm text-[#c5c0ba] leading-relaxed">
        <p>By registering on OTIKON AWARD 2026, you agree to submit honest community suggestions and cast one vote per category using a single verified account.</p>
        <p><strong>Fair voting rule:</strong> Automated bot voting, multi-account manipulation, or spam suggestions may result in account suspension and vote invalidation.</p>
        <p><strong>Metadata &amp; attribution:</strong> Anime, character, staff, and artwork metadata are sourced from AniList and official licensors. All copyrights belong to their respective owners.</p>
      </Card>
    </section>
  );
}
