import * as React from "react";

export interface JsonLdProps {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
}

/**
 * Clean JSON-LD script renderer with XSS character escaping.
 */
export function JsonLd({ data }: JsonLdProps) {
  const jsonString = JSON.stringify(data).replace(/</g, "\\u003c");

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonString }}
    />
  );
}

/**
 * Schema.org WebSite JSON-LD with search action
 */
export function getWebSiteJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Kanon Light",
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/browse?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * Schema.org Organization JSON-LD
 */
export function getOrganizationJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Kanon Light",
    url: siteUrl,
    logo: `${siteUrl}/brand/app-icon.svg`,
  };
}

/**
 * Schema.org BreadcrumbList JSON-LD
 */
export function getBreadcrumbListJsonLd(
  items: Array<{ name: string; url: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Schema.org ProfilePage JSON-LD
 */
export function getProfilePageJsonLd(params: {
  username: string;
  displayName?: string | null;
  bio?: string | null;
  profileUrl: string;
}) {
  const { username, displayName, bio, profileUrl } = params;

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: displayName || username,
      alternateName: `@${username}`,
      description: bio || undefined,
      url: profileUrl,
    },
  };
}

/**
 * Schema.org ItemList JSON-LD for collections
 */
export function getCollectionItemListJsonLd(params: {
  name: string;
  description?: string | null;
  collectionUrl: string;
  itemCount: number;
}) {
  const { name, description, collectionUrl, itemCount } = params;

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    description: description || undefined,
    url: collectionUrl,
    numberOfItems: itemCount,
  };
}
