import { ChevronRightIcon, IdCardIcon, StoreIcon } from "lucide-react";
import Link from "next/link";

/**
 * First screen after a new user logs in: "who are you?"
 * proxy.ts only lets a card holder who hasn't finished onboarding see it.
 */
export default function Page() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Welcome to RationStock</h1>
        <p className="text-muted-foreground">
          സ്വാഗതം! Tell us how you&apos;ll use the app.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <ChoiceCard
          href="/onboarding/customer"
          icon={<IdCardIcon className="size-7" aria-hidden />}
          title="I have a ration card"
          titleMl="എനിക്ക് റേഷൻ കാർഡ് ഉണ്ട്"
          description="Check the stock at your ration shop before you go."
        />
        <ChoiceCard
          href="/register-shop"
          icon={<StoreIcon className="size-7" aria-hidden />}
          title="I own a ration shop"
          titleMl="എനിക്ക് റേഷൻ കട ഉണ്ട്"
          description="Register your shop and update stock for your customers."
        />
      </div>
    </main>
  );
}

function ChoiceCard({
  href,
  icon,
  title,
  titleMl,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  titleMl: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-4 rounded-xl border-2 p-4 transition-colors outline-none hover:border-primary hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </span>
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-lg font-semibold">{title}</span>
        <span className="font-medium">{titleMl}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
      <ChevronRightIcon className="size-5 text-muted-foreground" aria-hidden />
    </Link>
  );
}
