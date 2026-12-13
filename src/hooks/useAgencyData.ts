import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  DEFAULT_FAQS,
  DEFAULT_PORTFOLIO,
  DEFAULT_PRICING,
  DEFAULT_SERVICES,
  DEFAULT_WEBSITE_CONTENT,
  type PortfolioDefinition,
  type PricingPackageDefinition,
  type ServiceDefinition,
  type WebsiteContentState,
} from '../config/agencyConfig';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';

interface AgencyCatalogState {
  services: ServiceDefinition[];
  portfolio: PortfolioDefinition[];
  pricing: PricingPackageDefinition[];
  websiteContent: WebsiteContentState;
  isLoading: boolean;
  refreshCatalog: () => Promise<void>;
}

export function useAgencyData(): AgencyCatalogState {
  const [services, setServices] = useState<ServiceDefinition[]>(DEFAULT_SERVICES);
  const [portfolio, setPortfolio] =
    useState<PortfolioDefinition[]>(DEFAULT_PORTFOLIO);
  const [pricing, setPricing] =
    useState<PricingPackageDefinition[]>(DEFAULT_PRICING);
  const [websiteContent, setWebsiteContent] = useState<WebsiteContentState>(
    DEFAULT_WEBSITE_CONTENT
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    try {
      const [servicesSnap, portfolioSnap, pricingSnap, contentSnap] =
        await Promise.all([
          getDocs(
            query(
              collection(db, 'services'),
              orderBy('sortOrder', 'asc'),
              limit(30)
            )
          ).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'services')
          ),
          getDocs(
            query(
              collection(db, 'portfolio'),
              orderBy('sortOrder', 'asc'),
              limit(30)
            )
          ).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'portfolio')
          ),
          getDocs(
            query(
              collection(db, 'pricing'),
              orderBy('sortOrder', 'asc'),
              limit(20)
            )
          ).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'pricing')
          ),
          getDoc(doc(db, 'website_content', 'site')).catch((err) =>
            handleFirestoreError(
              err,
              OperationType.GET,
              'website_content/site'
            )
          ),
        ]);

      if (!servicesSnap.empty) {
        const dbServices = servicesSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          const fallback = DEFAULT_SERVICES.find((s) => s.id === docSnap.id);
          return {
            id: docSnap.id,
            title: String(data.title || fallback?.title || ''),
            category:
              (data.category as ServiceDefinition['category']) ||
              fallback?.category ||
              'business',
            description: String(data.description || ''),
            includedFeatures: Array.isArray(data.includedFeatures)
              ? data.includedFeatures.map(String)
              : [],
            optionalAddons: Array.isArray(data.optionalAddons)
              ? data.optionalAddons.map(String)
              : [],
            iconKey: String(data.iconKey || 'building'),
            sortOrder: Number(data.sortOrder ?? 99),
          } as ServiceDefinition;
        });
        setServices(dbServices);
      } else {
        setServices(DEFAULT_SERVICES);
      }

      if (!portfolioSnap.empty) {
        const dbPortfolio = portfolioSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          const fallback = DEFAULT_PORTFOLIO.find((p) => p.id === docSnap.id);
          const rawImageUrl = String(data.imageUrl || '');
          const resolvedImageUrl =
            rawImageUrl ===
            '/src/assets/images/portfolio_khasiyat_restaurant_1797159587854.jpg'
              ? fallback?.imageUrl ||
                '/src/assets/images/regenerated_image_1797170870730.png'
              : rawImageUrl || fallback?.imageUrl || '';
          return {
            id: docSnap.id,
            name: String(data.name || ''),
            category: String(data.category || ''),
            description: String(data.description || ''),
            imageUrl: resolvedImageUrl,
            liveUrl: data.liveUrl ? String(data.liveUrl) : undefined,
            isConcept: Boolean(data.isConcept),
            featured: Boolean(data.featured),
            sortOrder: Number(data.sortOrder ?? 99),
            deliverables: Array.isArray(data.deliverables)
              ? data.deliverables.map(String)
              : fallback?.deliverables,
          } as PortfolioDefinition;
        });
        setPortfolio(dbPortfolio);
      } else {
        setPortfolio(DEFAULT_PORTFOLIO);
      }

      if (!pricingSnap.empty) {
        const dbPricing = pricingSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          const fallback = DEFAULT_PRICING.find((p) => p.id === docSnap.id);
          return {
            id: docSnap.id,
            name: String(data.name || ''),
            priceInr: Math.max(10000, Number(data.priceInr || 10000)),
            startingAt: Boolean(data.startingAt),
            isCustomPrice: Boolean(
              data.isCustomPrice ?? fallback?.isCustomPrice ?? false
            ),
            audience: String(data.audience || ''),
            features: Array.isArray(data.features)
              ? data.features.map(String)
              : [],
            highlighted: Boolean(data.highlighted),
            sortOrder: Number(data.sortOrder ?? 99),
            recommendedBudget:
              fallback?.recommendedBudget || '₹15,000 – ₹25,000',
          } as PricingPackageDefinition;
        });
        setPricing(dbPricing);
      } else {
        setPricing(DEFAULT_PRICING);
      }

      if (contentSnap && contentSnap.exists()) {
        const data = contentSnap.data();
        const merged: WebsiteContentState = {
          brandName: String(
            data.brandName || DEFAULT_WEBSITE_CONTENT.brandName
          ),
          tagline: String(data.tagline || DEFAULT_WEBSITE_CONTENT.tagline),
          heroGreeting: String(
            data.heroGreeting || DEFAULT_WEBSITE_CONTENT.heroGreeting
          ),
          heroTitle: String(
            data.heroTitle || DEFAULT_WEBSITE_CONTENT.heroTitle
          ),
          heroRole: String(data.heroRole || DEFAULT_WEBSITE_CONTENT.heroRole),
          heroSubtitle: String(
            data.heroSubtitle || DEFAULT_WEBSITE_CONTENT.heroSubtitle
          ),
          aboutHeading: String(
            data.aboutHeading || DEFAULT_WEBSITE_CONTENT.aboutHeading
          ),
          aboutParagraph1: String(
            data.aboutParagraph1 || DEFAULT_WEBSITE_CONTENT.aboutParagraph1
          ),
          aboutParagraph2: String(
            data.aboutParagraph2 || DEFAULT_WEBSITE_CONTENT.aboutParagraph2
          ),
          contactEmail: String(
            data.contactEmail || DEFAULT_WEBSITE_CONTENT.contactEmail
          ),
          contactPhone: String(
            data.contactPhone || DEFAULT_WEBSITE_CONTENT.contactPhone
          ),
          whatsappNumber: String(
            data.whatsappNumber || DEFAULT_WEBSITE_CONTENT.whatsappNumber
          ),
          contactAddress: String(
            data.contactAddress || DEFAULT_WEBSITE_CONTENT.contactAddress
          ),
          instagramUrl: String(
            data.instagramUrl || DEFAULT_WEBSITE_CONTENT.instagramUrl
          ),
          seoTitle: String(data.seoTitle || DEFAULT_WEBSITE_CONTENT.seoTitle),
          seoDescription: String(
            data.seoDescription || DEFAULT_WEBSITE_CONTENT.seoDescription
          ),
          testimonials: Array.isArray(data.testimonials)
            ? data.testimonials
            : [],
          faqs:
            Array.isArray(data.faqs) && data.faqs.length > 0
              ? data.faqs
              : DEFAULT_FAQS,
        };
        setWebsiteContent(merged);
      }
    } catch (error) {
      console.warn('Using central agency configuration fallback:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Synchronize live SEO title & description with CMS content
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (websiteContent.seoTitle) {
      document.title = websiteContent.seoTitle;
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && websiteContent.seoDescription) {
      metaDesc.setAttribute('content', websiteContent.seoDescription);
    }
  }, [websiteContent.seoTitle, websiteContent.seoDescription]);

  return {
    services,
    portfolio,
    pricing,
    websiteContent,
    isLoading,
    refreshCatalog: loadCatalog,
  };
}
