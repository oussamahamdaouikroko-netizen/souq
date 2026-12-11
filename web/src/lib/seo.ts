import { useEffect } from 'react';

interface Meta {
  title?: string;
  description?: string;
  image?: string;
  type?: 'website' | 'product' | 'article';
  jsonLd?: Record<string, unknown>;
}

function setMeta(attr: 'name' | 'property', key: string, content: string | undefined) {
  if (!content) return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Keeps document title, description, Open Graph tags and JSON-LD in sync per page. */
export function usePageMeta(meta: Meta) {
  useEffect(() => {
    const absolute = (value: string) => {
      try {
        return new URL(value, window.location.origin + import.meta.env.BASE_URL).toString();
      } catch {
        return value;
      }
    };
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${window.location.pathname.replace(import.meta.env.BASE_URL.replace(/\/$/, ''), '')}`;
    if (meta.title) document.title = meta.title.includes('SOUQ') ? meta.title : `${meta.title} · SOUQ.COM`;
    setMeta('name', 'description', meta.description);
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:type', meta.type ?? 'website');
    if (meta.image) setMeta('property', 'og:image', absolute(meta.image));
    setMeta('property', 'og:url', canonical.href);
    const id = 'souq-json-ld';
    document.getElementById(id)?.remove();
    if (meta.jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = id;
      script.textContent = JSON.stringify(meta.jsonLd);
      document.head.appendChild(script);
    }
    return () => {
      document.getElementById(id)?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.title, meta.description, meta.image, meta.type, JSON.stringify(meta.jsonLd)]);
}
