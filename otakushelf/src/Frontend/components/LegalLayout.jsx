import React, { useEffect } from 'react';
import { Header } from './header.jsx';
import BottomNavBar from './bottom.jsx';
import Footer from './footer.jsx';
import { usePageLoader } from './PageLoaderContext.jsx';
import usePageMeta from '../hooks/usePageMeta.js';
import '../Stylesheets/legal.css';

/**
 * Shared layout for informational pages (Privacy, Terms, About, Contact).
 * Title/description are mapped to full SEO values so each page has unique
 * meta and a self-referencing canonical.
 */
const SEO_MAP = {
  "About Us": {
    title: "About AnimeRegistry — Our Mission & Story",
    canonical: "https://animeregistry.com/about",
    robots: "index, follow",
    ogType: "article",
  },
  "Privacy Policy": {
    title: "Privacy Policy — How AnimeRegistry Protects Your Data",
    canonical: "https://animeregistry.com/privacy",
    robots: "index, follow",
    ogType: "article",
  },
  "Terms & Conditions": {
    title: "Terms & Conditions — AnimeRegistry",
    canonical: "https://animeregistry.com/terms",
    robots: "index, follow",
    ogType: "article",
  },
  // decoded variant (JSX may pass "&" not "&amp;")
  "Terms &amp; Conditions": {
    title: "Terms & Conditions — AnimeRegistry",
    canonical: "https://animeregistry.com/terms",
    robots: "index, follow",
    ogType: "article",
  },
  "Contact Us": {
    title: "Contact Us — Get in Touch with AnimeRegistry",
    canonical: "https://animeregistry.com/contact",
    robots: "index, follow",
    ogType: "website",
  },
  "Cookie Policy": {
    title: "Cookie Policy — How AnimeRegistry Uses Cookies",
    canonical: "https://animeregistry.com/cookie-policy",
    robots: "index, follow",
    ogType: "article",
  },
};

const LegalLayout = ({ title, description, children }) => {
  const { finishLoading } = usePageLoader();
  const seo = SEO_MAP[title] || {};
  usePageMeta(seo.title || title, description, {
    canonical: seo.canonical,
    ogUrl: seo.canonical,
    ogType: seo.ogType,
    robots: seo.robots,
  });

  useEffect(() => {
    finishLoading();
  }, [finishLoading]);

  return (
    <>
      <Header showSearch={false} />
      <main className="legal-page">
        <article className="legal-content">
          <header className="legal-header">
            <h1>{title}</h1>
          </header>
          <div className="legal-body">{children}</div>
        </article>
      </main>
      <Footer />
      <BottomNavBar />
    </>
  );
};

export default LegalLayout;
