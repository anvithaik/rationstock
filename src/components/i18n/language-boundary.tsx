import { LanguageProvider } from "@/components/i18n/language-provider";
import { getLang } from "@/lib/i18n/server";

/**
 * Reads the language cookie once per request and hands it to every client
 * component below. Used in the root layout inside <Suspense>.
 */
export async function LanguageBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  return <LanguageProvider lang={await getLang()}>{children}</LanguageProvider>;
}
