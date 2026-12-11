import type { Metadata } from 'next';
import { config } from './config';
import { getSettings, SEO_PAGES } from './settings';
import type { Post } from './posts';
import { localize } from '../blog-lang.ts';
import { authorOf, type Author } from './authors';

export const abs = (u: string) => (/^https?:\/\//i.test(u) ? u : `${config.siteUrl}${u.startsWith('/') ? '' : '/'}${u}`);

/* ───────────── per-page defaults (the admin SEO screen can override any of them) ───────────── */

interface PageDefault { title: string; description: string; label: string; tool?: boolean }

const BRAND = 'Live Train Station';

export const DEFAULT_PAGES: Record<string, PageDefault> = {
  '/': {
    title: `${BRAND} — Live Train Running Status, PNR & Station Board`,
    description: 'Check live train running status, PNR status, trains between stations, seat availability, fares and the station departure board for Indian Railways — free, fast, no sign-up.',
    label: 'Home',
  },
  '/search': {
    title: `Trains Between Stations — Search Indian Railways | ${BRAND}`,
    description: 'Find every train between two stations in India with timings, travel time, halts and running days. Search by station name or code.',
    label: 'Search Trains',
    tool: true,
  },
  '/live': {
    title: `Live Train Running Status — Where Is My Train? | ${BRAND}`,
    description: 'See where your train is right now: current station, delay, platform and the full route with actual vs scheduled times. Updates automatically.',
    label: 'Live Train Status',
    tool: true,
  },
  '/station-board': {
    title: `Station Departure Board — Live Arrivals & Departures | ${BRAND}`,
    description: 'Live arrivals and departures for any railway station in India, with platform numbers and delays, like the board at the station.',
    label: 'Station Board',
    tool: true,
  },
  '/pnr': {
    title: `PNR Status Check — Confirmed, RAC or Waitlist | ${BRAND}`,
    description: 'Enter your 10-digit PNR to see booking and current status, coach and berth, chart status and journey details for every passenger.',
    label: 'PNR Status',
    tool: true,
  },
  '/train-info': {
    title: `Train Information — Schedule, Route & Running Days | ${BRAND}`,
    description: 'Complete train schedule: every stop with arrival and departure times, distance, platform and the days the train runs.',
    label: 'Train Info',
    tool: true,
  },
  '/coach-position': {
    title: `Train Coach Position — Where Will My Coach Stop? | ${BRAND}`,
    description: 'See the coach order of a train (engine, AC, sleeper, general) so you can wait at the right spot on the platform.',
    label: 'Coach Position',
    tool: true,
  },
  '/blogs': {
    title: `Blog — Indian Railways Tips, Guides & Travel | ${BRAND}`,
    description: 'Practical guides on Indian Railways: booking tips, PNR and waitlist explained, train classes, station codes and scenic routes.',
    label: 'Blog',
  },
  '/privacy': {
    title: `Privacy Policy | ${BRAND}`,
    description: `How ${BRAND} handles your information.`,
    label: 'Privacy Policy',
  },
  '/terms': {
    title: `Terms & Conditions | ${BRAND}`,
    description: `The terms for using the ${BRAND} website and services.`,
    label: 'Terms & Conditions',
  },
};

const ROBOTS_ON: NonNullable<Metadata['robots']> = {
  index: true,
  follow: true,
  googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
};
const ROBOTS_OFF: NonNullable<Metadata['robots']> = { index: false, follow: false };

/** Metadata for a static page, applying any overrides saved in the admin SEO screen. */
export function pageMetadata(pathname: string): Metadata {
  const s = getSettings();
  const d = DEFAULT_PAGES[pathname];
  const o = s.seo.pages[pathname] || {};
  const title = o.title ? (s.seo.titleSuffix ? `${o.title} ${s.seo.titleSuffix}`.trim() : o.title) : d?.title;
  const description = o.description || d?.description || s.seo.defaultDescription;
  const image = abs(o.ogImage || s.seo.defaultOgImage);
  const noindex = !s.seo.indexing || o.noindex;
  return {
    metadataBase: new URL(config.siteUrl),
    ...(title ? { title } : {}),
    description,
    applicationName: s.seo.siteName,
    publisher: s.seo.siteName,
    category: 'travel',
    formatDetection: { telephone: false, address: false, email: false },
    alternates: { canonical: pathname, types: { 'application/rss+xml': '/blogs/feed.xml' } },
    openGraph: {
      title: title || s.seo.siteName, description, type: 'website', siteName: s.seo.siteName,
      url: pathname, locale: 'en_IN', images: [{ url: image, width: 1200, height: 630, alt: s.seo.siteName }],
    },
    twitter: { card: 'summary_large_image', title: title || s.seo.siteName, description, images: [image] },
    robots: noindex ? ROBOTS_OFF : ROBOTS_ON,
  };
}

/* ───────────── blog posts ───────────── */

/** Address of a post in a language: English is the plain URL, the others carry ?lang=. */
export const postPath = (slug: string, lang: string) => `/blogs/${slug}${lang === 'en' ? '' : `?lang=${lang}`}`;

export function postMetadata(post: Post, lang = 'en'): Metadata {
  const s = getSettings();
  const t = localize(post, lang);
  const text = t ?? { title: post.title, excerpt: post.excerpt, seoTitle: post.seoTitle, seoDescription: post.seoDescription, lang: 'en', languages: ['en'] };
  const title = text.seoTitle || `${text.title} — ${s.seo.siteName} Blog`;
  const description = text.seoDescription || text.excerpt || s.seo.defaultDescription;
  const image = abs(post.coverImage || s.seo.defaultOgImage);
  const url = postPath(post.slug, text.lang);
  const noindex = !s.seo.indexing || post.noindex;
  const author = authorOf(post);
  return {
    metadataBase: new URL(config.siteUrl),
    title,
    description,
    keywords: [post.tag, 'Indian Railways', 'train'],
    authors: [{ name: post.author, ...(author ? { url: abs(`/authors/${author.slug}`) } : {}) }],
    alternates: {
      canonical: url,
      languages: Object.fromEntries(text.languages.map((l) => [l, postPath(post.slug, l)])),
      types: { 'application/rss+xml': '/blogs/feed.xml' },
    },
    openGraph: {
      title, description, type: 'article', url, siteName: s.seo.siteName, locale: 'en_IN',
      images: [{ url: image, alt: text.title }],
      publishedTime: post.publishedAt || post.scheduledFor || undefined, modifiedTime: post.updatedAt,
      authors: [author ? abs(`/authors/${author.slug}`) : post.author], section: post.tag, tags: [post.tag],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
    robots: noindex ? ROBOTS_OFF : ROBOTS_ON,
  };
}

/* ───────────── authors ───────────── */

export function authorMetadata(author: Author, posts: number): Metadata {
  const s = getSettings();
  const title = `${author.name}${author.role ? ` — ${author.role}` : ''} | ${s.seo.siteName}`;
  const description = (author.bio || `Articles by ${author.name} on ${s.seo.siteName}.`).slice(0, 200);
  const url = `/authors/${author.slug}`;
  const image = abs(author.photo || s.seo.defaultOgImage);
  return {
    metadataBase: new URL(config.siteUrl),
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, type: 'profile', url, siteName: s.seo.siteName, locale: 'en_IN', images: [{ url: image, alt: author.name }] },
    twitter: { card: 'summary', title, description, images: [image] },
    robots: !s.seo.indexing || posts === 0 ? ROBOTS_OFF : ROBOTS_ON,
  };
}

/* ───────────── structured data (JSON-LD) ───────────── */

const personLd = (a: Author) => ({
  '@type': 'Person',
  name: a.name,
  url: abs(`/authors/${a.slug}`),
  ...(a.role ? { jobTitle: a.role } : {}),
  ...(a.bio ? { description: a.bio } : {}),
  ...(a.photo ? { image: abs(a.photo) } : {}),
  ...(Object.values(a.links || {}).filter(Boolean).length ? { sameAs: Object.values(a.links).filter(Boolean) } : {}),
});

const publisherLd = () => {
  const s = getSettings();
  return { '@type': 'Organization', name: s.seo.siteName, url: config.siteUrl, logo: { '@type': 'ImageObject', url: abs('/images/logo-512.png') } };
};

const breadcrumbLd = (items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path) })),
});

export function articleJsonLd(post: Post, lang = 'en') {
  const s = getSettings();
  const t = localize(post, lang);
  const profile = authorOf(post);
  const url = `${config.siteUrl}${postPath(post.slug, t?.lang ?? 'en')}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': post.tag === 'News' ? 'NewsArticle' : 'BlogPosting',
      inLanguage: t?.lang ?? 'en',
      headline: (t?.title ?? post.title).slice(0, 110),
      description: t?.seoDescription || t?.excerpt || post.seoDescription || post.excerpt,
      image: [abs(post.coverImage || s.seo.defaultOgImage)],
      datePublished: post.publishedAt || post.scheduledFor || post.createdAt,
      dateModified: post.updatedAt,
      author: profile ? personLd(profile) : { '@type': 'Person', name: post.author },
      publisher: publisherLd(),
      articleSection: post.tag,
      keywords: [post.tag, 'Indian Railways'].join(', '),
      isAccessibleForFree: true,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      url,
    },
    {
      '@context': 'https://schema.org',
      ...breadcrumbLd([
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blogs' },
        { name: t?.title ?? post.title, path: postPath(post.slug, t?.lang ?? 'en') },
      ]),
    },
  ];
}

export function authorJsonLd(author: Author) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      mainEntity: personLd(author),
      url: abs(`/authors/${author.slug}`),
    },
    { '@context': 'https://schema.org', ...breadcrumbLd([{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blogs' }, { name: author.name, path: `/authors/${author.slug}` }]) },
  ];
}

/** Site-wide structured data for a static page: organisation + app on the home page, breadcrumbs / web app elsewhere. */
export function siteJsonLd(pathname: string): object[] {
  const s = getSettings();
  const d = DEFAULT_PAGES[pathname];
  if (pathname === '/') {
    return [
      { '@context': 'https://schema.org', ...publisherLd(), sameAs: [s.site.playStoreUrl] },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: s.seo.siteName,
        url: config.siteUrl,
        inLanguage: 'en-IN',
        publisher: publisherLd(),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'MobileApplication',
        name: s.seo.siteName,
        operatingSystem: 'ANDROID',
        applicationCategory: 'TravelApplication',
        installUrl: s.site.playStoreUrl,
        downloadUrl: s.site.playStoreUrl,
        image: abs('/images/logo-512.png'),
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
    ];
  }
  if (!d || pathname === '/blogs') return [];
  const out: object[] = [{ '@context': 'https://schema.org', ...breadcrumbLd([{ name: 'Home', path: '/' }, { name: d.label, path: pathname }]) }];
  if (d.tool) {
    out.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: d.label,
      url: abs(pathname),
      description: d.description,
      applicationCategory: 'TravelApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      publisher: publisherLd(),
    });
  }
  return out;
}

export const sitePaths = () => SEO_PAGES.map((p) => p.path);

/** JSON for an inline <script type="application/ld+json"> — `<` escaped so it can't close the tag. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
