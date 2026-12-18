import { Card } from '@/components/ui/primitives';

export default function PrivacyPage() {
  return (
    <section className="max-w-4xl mx-auto px-6 py-12 space-y-6">
      <div className="text-[10px] tracking-[0.26em] text-[#d8b76a] font-semibold uppercase">PRIVACY POLICY</div>
      <h1 className="font-display text-4xl font-semibold">Privacy &amp; Data Protection</h1>
      <Card className="p-6 space-y-4 text-sm text-[#c5c0ba] leading-relaxed">
        <p>OTIKON AWARD 2026 collects only the minimum data needed to verify accounts, prevent duplicate voting, and measure aggregate traffic.</p>
        <p><strong>No real names, addresses, or phone numbers:</strong> Registration requires only a username, email address for verification, and password hashed with Argon2id.</p>
        <p><strong>No public email exposure:</strong> Email addresses are never displayed publicly or exposed in public APIs.</p>
        <p><strong>Privacy-conscious analytics:</strong> Page view analytics use daily-rotating cryptographic hashes, do not perform invasive fingerprinting, honor Do-Not-Track headers, and never expose IP addresses to administrators.</p>
        <p><strong>Account deletion:</strong> You can permanently delete your account and revoke active sessions anytime from your Profile &amp; Account Settings page.</p>
      </Card>
    </section>
  );
}
