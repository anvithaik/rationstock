import { ArrowLeftIcon, MapPinIcon, SearchIcon, StoreIcon } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";

import { selectShop } from "@/actions/customer";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { OpenStatusBadge } from "@/components/shared/open-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getSelectableShops, requireCustomer } from "@/lib/data/customer";
import { firstParam } from "@/lib/utils";
import { sanitizeSearch } from "@/lib/validations/common";

export default function Page({ searchParams }: PageProps<"/shops/select">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 md:px-6">
      <Suspense fallback={<ListSkeleton />}>
        <ShopPicker searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ShopPicker({
  searchParams,
}: {
  searchParams: PageProps<"/shops/select">["searchParams"];
}) {
  const { profile } = await requireCustomer();
  const params = await searchParams;
  const q = sanitizeSearch(firstParam(params.q));

  const { shops, mode, noneNearby } = await getSelectableShops({
    search: q,
    lat: profile.lat,
    lng: profile.lng,
    district: profile.district,
  });

  const heading =
    mode === "search"
      ? `Results for “${q}”`
      : mode === "nearby"
        ? "Shops near you"
        : `Shops in ${profile.district ?? "your district"}`;

  return (
    <>
      <div className="flex flex-col gap-1">
        {profile.onboarded && (
          <Link
            href="/home"
            className={buttonVariants({
              variant: "ghost",
              className: "-ml-3 w-fit",
            })}
          >
            <ArrowLeftIcon aria-hidden />
            Back to home
          </Link>
        )}
        <h1 className="text-2xl font-bold">
          {profile.onboarded ? "Change ration shop" : "Choose your ration shop"}
        </h1>
        <p className="text-muted-foreground">
          Pick the shop where your ration card is registered.
        </p>
      </div>

      <Form action="/shops/select" className="flex gap-2" role="search">
        <label htmlFor="shop-search" className="sr-only">
          Search shops
        </label>
        <Input
          id="shop-search"
          name="q"
          defaultValue={q}
          placeholder="Shop name, ARD number or place"
          className="flex-1"
        />
        <Button type="submit" aria-label="Search">
          <SearchIcon aria-hidden />
          <span className="hidden sm:inline">Search</span>
        </Button>
      </Form>

      {noneNearby && mode === "district" && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          No shop found within 10 km of your location. Showing shops in your
          district instead.
        </p>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{heading}</h2>
          {q && (
            <Link
              href="/shops/select"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Clear search
            </Link>
          )}
        </div>

        {shops.length === 0 ? (
          <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
            {q
              ? "No approved shop matches. Try the ARD number or a nearby place."
              : "No approved shops here yet. Try searching by name or place."}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {shops.map((shop) => {
              const current = shop.id === profile.selected_shop_id;
              return (
                <li
                  key={shop.id}
                  className="flex gap-3 rounded-xl border bg-card p-3"
                >
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {shop.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- public Storage URL
                      <img
                        src={shop.photo_url}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <StoreIcon
                        className="size-6 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="font-semibold">{shop.shop_name}</p>
                    <p className="text-sm text-muted-foreground">
                      ARD {shop.ard_number} · {shop.place}
                    </p>
                    {shop.distanceKm !== null && (
                      <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPinIcon className="size-4" aria-hidden />
                        {shop.distanceKm.toFixed(1)} km away
                      </p>
                    )}
                    <OpenStatusBadge status={shop.open} size="sm" />
                  </div>
                  <div className="self-center">
                    {current ? (
                      <span className="text-sm font-semibold text-primary">
                        Your shop
                      </span>
                    ) : (
                      <ConfirmActionButton
                        triggerLabel="Select"
                        title={`Set “${shop.shop_name}” as my ration shop?`}
                        description={`ARD ${shop.ard_number}, ${shop.place}. You can change it later from Profile.`}
                        confirmLabel="Set as my ration shop"
                        successMessage="Shop saved."
                        action={selectShop.bind(null, shop.id)}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-11 w-full" />
      {[1, 2, 3].map((n) => (
        <Skeleton key={n} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  );
}
