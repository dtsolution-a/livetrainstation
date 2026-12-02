import Link from 'next/link';
import type { Metadata } from 'next';
import { Search, Radio, Ticket, BookOpen } from 'lucide-react';

// A real 404 for people and crawlers: clear status, kept out of the index, with ways back in.
export const metadata: Metadata = {
  title: 'Page not found | Live Train Station',
  robots: { index: false, follow: true },
};

const links = [
  { href: '/live', label: 'Live Train Status', icon: Radio },
  { href: '/pnr', label: 'PNR Status', icon: Ticket },
  { href: '/search', label: 'Search Trains', icon: Search },
  { href: '/blogs', label: 'Blog', icon: BookOpen },
];

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <p className="font-heading text-6xl font-extrabold text-[var(--primary)]">404</p>
      <h1 className="font-heading text-2xl font-extrabold mt-3">This page has left the station</h1>
      <p className="text-[var(--muted)] mt-2">The link may be old or mistyped. Try one of these instead.</p>
      <div className="grid grid-cols-2 gap-3 mt-8">
        {links.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="glass-card p-4 flex items-center justify-center gap-2 font-bold hover:text-[var(--primary)] transition-colors">
            <Icon size={18} /> {label}
          </Link>
        ))}
      </div>
      <Link href="/" className="inline-block mt-8 text-sm font-bold text-[var(--primary)] hover:underline">← Back to the home page</Link>
    </div>
  );
}
