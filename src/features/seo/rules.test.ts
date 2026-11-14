import { describe, it, expect } from "vitest";
import {
  isMasterIndexingAllowed,
  getCanonicalUrl,
  getProductionHost,
  sanitizeSeoDescription,
  isTitleIndexable,
  isCollectionIndexable,
  isProfileIndexable,
  hasDeepLinkParams,
  buildSeoMetadata,
  DEFAULT_BRAND_DESCRIPTION,
} from "./rules";
import {
  getWebSiteJsonLd,
  getOrganizationJsonLd,
  getBreadcrumbListJsonLd,
  getProfilePageJsonLd,
  getCollectionItemListJsonLd,
} from "./json-ld";

describe("SEO Foundation Rules & Helpers", () => {
  describe("isMasterIndexingAllowed", () => {
    it("permits indexing ONLY when in production, setting is enabled, and siteUrl is valid", () => {
      expect(
        isMasterIndexingAllowed({
          appSettingEnabled: true,
          nodeEnv: "production",
          siteUrl: "https://example.com",
        })
      ).toBe(true);
    });

    it("rejects when nodeEnv !== 'production'", () => {
      expect(
        isMasterIndexingAllowed({
          appSettingEnabled: true,
          nodeEnv: "development",
          siteUrl: "https://example.com",
        })
      ).toBe(false);

      expect(
        isMasterIndexingAllowed({
          appSettingEnabled: true,
          nodeEnv: "test",
          siteUrl: "https://example.com",
        })
      ).toBe(false);
    });

    it("rejects when appSettingEnabled is false", () => {
      expect(
        isMasterIndexingAllowed({
          appSettingEnabled: false,
          nodeEnv: "production",
          siteUrl: "https://example.com",
        })
      ).toBe(false);
    });

    it("rejects when siteUrl is missing or invalid", () => {
      expect(
        isMasterIndexingAllowed({
          appSettingEnabled: true,
          nodeEnv: "production",
          siteUrl: undefined,
        })
      ).toBe(false);

      expect(
        isMasterIndexingAllowed({
          appSettingEnabled: true,
          nodeEnv: "production",
          siteUrl: "not-a-valid-url",
        })
      ).toBe(false);
    });
  });

  describe("getProductionHost", () => {
    it("returns clean host without protocol for valid production URLs", () => {
      expect(getProductionHost("https://kanon.moe")).toBe("kanon.moe");
      expect(
        getProductionHost("https://sub.domain.example.com/some/path")
      ).toBe("sub.domain.example.com");
      expect(getProductionHost("http://custom-prod.org:8080/")).toBe(
        "custom-prod.org:8080"
      );
    });

    it("returns null for localhost, loopbacks, and dev defaults", () => {
      expect(getProductionHost("http://localhost:3000")).toBeNull();
      expect(getProductionHost("http://127.0.0.1:3000")).toBeNull();
      expect(getProductionHost("http://0.0.0.0:8000")).toBeNull();
      expect(getProductionHost("http://app.localhost")).toBeNull();
      expect(getProductionHost("http://my-service.local")).toBeNull();
      expect(getProductionHost("http://cluster.internal")).toBeNull();
    });

    it("returns null for missing, empty, or invalid URLs", () => {
      expect(getProductionHost(null)).toBeNull();
      expect(getProductionHost(undefined)).toBeNull();
      expect(getProductionHost("")).toBeNull();
      expect(getProductionHost("not-a-valid-url")).toBeNull();
    });
  });

  describe("getCanonicalUrl", () => {
    const siteUrl = "https://example.com";

    it("strips query parameters and hashes", () => {
      expect(
        getCanonicalUrl("/title/frieren?review=123&sort=top#comments", siteUrl)
      ).toBe("https://example.com/title/frieren");
    });

    it("normalizes trailing slashes", () => {
      expect(getCanonicalUrl("/browse/", siteUrl)).toBe(
        "https://example.com/browse"
      );
      expect(getCanonicalUrl("/", siteUrl)).toBe("https://example.com/");
    });

    it("handles paths missing leading slash", () => {
      expect(getCanonicalUrl("collections/456", siteUrl)).toBe(
        "https://example.com/collections/456"
      );
    });
  });

  describe("sanitizeSeoDescription", () => {
    it("strips database synopsis ingestion artifacts", () => {
      const raw =
        "Frieren is an elven mage traveling across the land. [Written by MAL Rewrite]";
      expect(sanitizeSeoDescription(raw)).toBe(
        "Frieren is an elven mage traveling across the land."
      );

      const rawWithSource = "A great adventure begins. (Source: Crunchyroll)";
      expect(sanitizeSeoDescription(rawWithSource)).toBe(
        "A great adventure begins."
      );
    });

    it("strips HTML tags and markdown formatting", () => {
      const raw =
        "<b>Epic</b> fantasy *adventure* with [heroes](/link) & magic.";
      expect(sanitizeSeoDescription(raw)).toBe(
        "Epic fantasy adventure with heroes & magic."
      );
    });

    it("truncates at word boundaries cleanly <= 160 characters", () => {
      const longText =
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip.";
      const sanitized = sanitizeSeoDescription(longText);
      expect(sanitized.length).toBeLessThanOrEqual(160);
      expect(sanitized.endsWith("...")).toBe(true);
    });

    it("returns default brand description when empty or whitespace", () => {
      expect(sanitizeSeoDescription("")).toBe(DEFAULT_BRAND_DESCRIPTION);
      expect(sanitizeSeoDescription(null)).toBe(DEFAULT_BRAND_DESCRIPTION);
    });
  });

  describe("isTitleIndexable", () => {
    it("allows publishable titles without deep links", () => {
      expect(isTitleIndexable({ isPublishable: true })).toBe(true);
    });

    it("rejects unpublished titles", () => {
      expect(isTitleIndexable({ isPublishable: false })).toBe(false);
      expect(isTitleIndexable(null)).toBe(false);
    });

    it("rejects deep-link title URLs", () => {
      expect(
        isTitleIndexable({ isPublishable: true }, { hasDeepLink: true })
      ).toBe(false);
    });
  });

  describe("isCollectionIndexable", () => {
    const baseCollection = {
      isPublic: true,
      directoryUnlisted: false,
      adminHiddenFromDirectory: false,
      itemCount: 5,
      owner: {
        isPrivate: false,
        isSuspended: false,
        searchIndexingOptOut: false,
      },
    };

    it("allows public, listed collections with items owned by active public users", () => {
      expect(isCollectionIndexable(baseCollection)).toBe(true);
    });

    it("rejects unlisted or admin-hidden collections", () => {
      expect(
        isCollectionIndexable({ ...baseCollection, directoryUnlisted: true })
      ).toBe(false);
      expect(
        isCollectionIndexable({
          ...baseCollection,
          adminHiddenFromDirectory: true,
        })
      ).toBe(false);
    });

    it("rejects empty collections (itemCount 0)", () => {
      expect(isCollectionIndexable({ ...baseCollection, itemCount: 0 })).toBe(
        false
      );
    });

    it("rejects collections owned by private, suspended, or opted-out accounts", () => {
      expect(
        isCollectionIndexable({
          ...baseCollection,
          owner: { ...baseCollection.owner, isPrivate: true },
        })
      ).toBe(false);
      expect(
        isCollectionIndexable({
          ...baseCollection,
          owner: { ...baseCollection.owner, isSuspended: true },
        })
      ).toBe(false);
      expect(
        isCollectionIndexable({
          ...baseCollection,
          owner: { ...baseCollection.owner, searchIndexingOptOut: true },
        })
      ).toBe(false);
    });

    it("rejects deep-link collection URLs", () => {
      expect(isCollectionIndexable(baseCollection, { hasDeepLink: true })).toBe(
        false
      );
    });
  });

  describe("isProfileIndexable", () => {
    it("allows public active accounts with content", () => {
      expect(
        isProfileIndexable({
          isPrivate: false,
          isSuspended: false,
          searchIndexingOptOut: false,
          hasContent: true,
        })
      ).toBe(true);
    });

    it("rejects private or suspended accounts", () => {
      expect(
        isProfileIndexable({
          isPrivate: true,
          isSuspended: false,
          hasContent: true,
        })
      ).toBe(false);
      expect(
        isProfileIndexable({
          isPrivate: false,
          isSuspended: true,
          hasContent: true,
        })
      ).toBe(false);
    });

    it("rejects opted-out accounts", () => {
      expect(
        isProfileIndexable({
          isPrivate: false,
          isSuspended: false,
          searchIndexingOptOut: true,
          hasContent: true,
        })
      ).toBe(false);
    });

    it("rejects empty/thin profiles", () => {
      expect(
        isProfileIndexable({
          isPrivate: false,
          isSuspended: false,
          hasContent: false,
        })
      ).toBe(false);
    });
  });

  describe("hasDeepLinkParams", () => {
    it("detects deep link query params", () => {
      expect(hasDeepLinkParams({ review: "rev_1" })).toBe(true);
      expect(hasDeepLinkParams({ comment: "comm_1" })).toBe(true);
      expect(hasDeepLinkParams({ comments: "coll_1" })).toBe(true);
      expect(
        hasDeepLinkParams(new URLSearchParams("tab=community&comment=4"))
      ).toBe(true);
      expect(hasDeepLinkParams({ sort: "latest", q: "anime" })).toBe(false);
      expect(hasDeepLinkParams(undefined)).toBe(false);
    });
  });

  describe("buildSeoMetadata", () => {
    const siteUrl = "https://example.com";

    it("returns noindex when master indexing is disabled", () => {
      const meta = buildSeoMetadata({
        title: "Test Title",
        description: "Test Desc",
        pathname: "/title/test",
        isIndexable: true,
        masterIndexingAllowed: false,
        siteUrl,
      });

      expect(meta.robots).toEqual({ index: false, follow: false });
      expect(meta.alternates?.canonical).toBe("https://example.com/title/test");
      expect(meta.openGraph?.images).toEqual([
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: "Kanon Light",
        },
      ]);
    });

    it("returns index: true when master indexing is allowed and item is indexable", () => {
      const meta = buildSeoMetadata({
        title: "Test Title",
        description: "Test Desc",
        pathname: "/title/test",
        isIndexable: true,
        masterIndexingAllowed: true,
        siteUrl,
      });

      expect(meta.robots).toEqual({ index: true, follow: true });
    });
  });

  describe("JSON-LD Generators", () => {
    const siteUrl = "https://example.com";

    it("builds WebSite schema without ratings", () => {
      const schema = getWebSiteJsonLd(siteUrl);
      expect(schema["@type"]).toBe("WebSite");
      expect(schema.url).toBe(siteUrl);
      expect(schema.potentialAction).toBeDefined();
      expect(
        (schema as Record<string, unknown>).aggregateRating
      ).toBeUndefined();
    });

    it("builds Organization schema without ratings", () => {
      const schema = getOrganizationJsonLd(siteUrl);
      expect(schema["@type"]).toBe("Organization");
      expect(schema.logo).toContain("/brand/app-icon.svg");
      expect(
        (schema as Record<string, unknown>).aggregateRating
      ).toBeUndefined();
    });

    it("builds BreadcrumbList schema with sequential positions", () => {
      const schema = getBreadcrumbListJsonLd([
        { name: "Home", url: "https://example.com" },
        { name: "Browse", url: "https://example.com/browse" },
      ]);
      expect(schema["@type"]).toBe("BreadcrumbList");
      expect(schema.itemListElement).toHaveLength(2);
      expect(schema.itemListElement[0].position).toBe(1);
      expect(schema.itemListElement[1].position).toBe(2);
    });

    it("builds ProfilePage schema with Person entity", () => {
      const schema = getProfilePageJsonLd({
        username: "testuser",
        displayName: "Test User",
        bio: "Anime fan",
        profileUrl: "https://example.com/u/testuser",
      });
      expect(schema["@type"]).toBe("ProfilePage");
      expect(schema.mainEntity["@type"]).toBe("Person");
      expect(schema.mainEntity.name).toBe("Test User");
      expect(schema.mainEntity.alternateName).toBe("@testuser");
    });

    it("builds ItemList schema for collections", () => {
      const schema = getCollectionItemListJsonLd({
        name: "Top 10 Classics",
        description: "Great classics",
        collectionUrl: "https://example.com/collections/123",
        itemCount: 10,
      });
      expect(schema["@type"]).toBe("ItemList");
      expect(schema.name).toBe("Top 10 Classics");
      expect(schema.numberOfItems).toBe(10);
      expect(
        (schema as Record<string, unknown>).aggregateRating
      ).toBeUndefined();
    });
  });
});
