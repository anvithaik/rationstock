import { NotFoundView } from "@/components/shared/not-found-view";

/**
 * notFound() inside the Super Admin panel (e.g. /admin/shops/<wrong id>).
 * It stays inside the admin layout, so the panel's header and menu stay and
 * the text is English (the admin's fixed language provider).
 */
export default function NotFound() {
  return <NotFoundView homeHref="/admin" showLogo={false} />;
}
