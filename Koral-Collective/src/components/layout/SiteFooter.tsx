import Link from "next/link";

import { getSiteConfig } from "@/content";
import { Container } from "@/components/ui/Container";

export function SiteFooter() {
  const siteConfig = getSiteConfig();
  const whatsappUrl = `https://wa.me/${siteConfig.contact.whatsapp.phoneE164}`;

  return (
    <footer className="border-t border-white bg-black py-14 text-sm text-white">
      <Container size="wide">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div className="space-y-4">
            <p className="font-serif text-3xl font-medium text-white">
              {siteConfig.name}
            </p>
            <p className="max-w-sm text-base leading-relaxed text-white">
              {siteConfig.tagline}
            </p>
          </div>

          <div className="text-left lg:col-start-2">
            <div className="grid grid-cols-2 gap-x-8 gap-y-3">
              <p
                role="heading"
                aria-level={2}
                className="col-span-2 mb-1 text-left font-serif text-3xl font-medium text-white"
              >
                Connect
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-base leading-relaxed text-white transition-colors hover:text-white"
              >
                WhatsApp
              </a>
              {siteConfig.contact.phone && (
                <a
                  href={`tel:${siteConfig.contact.phone.replace(/\s/g, "")}`}
                  className="block text-base leading-relaxed text-white transition-colors hover:text-white"
                >
                  {siteConfig.contact.phone}
                </a>
              )}
              <a
                href={`mailto:${siteConfig.contact.email}`}
                className="block text-base leading-relaxed text-white transition-colors hover:text-white"
              >
                Email
              </a>
              {siteConfig.contact.instagram && (
                <a
                  href={siteConfig.contact.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-base leading-relaxed text-white transition-colors hover:text-white"
                >
                  Instagram
                </a>
              )}
              <Link
                href="/review"
                className="block text-base leading-relaxed text-white transition-colors hover:text-white"
              >
                Leave a review
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-2 border-t border-white pt-6 text-xs text-white sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {siteConfig.name}. All rights reserved.</p>
        </div>
      </Container>
    </footer>
  );
}
