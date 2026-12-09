import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Compass } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";

export default function NotFound() {
  return (
    <div className="animate-fade-up flex flex-1 items-center justify-center px-4 py-20 text-center">
      <div className="max-w-md space-y-4">
        <div className="bg-accent-soft border-accent-fg/30 mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border shadow-xs">
          <BrandMark size={36} />
        </div>

        <div className="space-y-1">
          <span className="text-accent-fg font-mono text-xs font-semibold tracking-widest uppercase">
            404 • Page Not Found
          </span>
          <h1 className="font-heading text-text text-3xl font-black">
            Lost in the Database
          </h1>
          <p className="text-text-secondary text-xs sm:text-sm">
            The title, profile, or route you are looking for does not exist or
            has been relocated.
          </p>
        </div>

        <div className="flex justify-center gap-3 pt-2">
          <Button asChild variant="default" size="default">
            <Link href="/">
              <Compass className="mr-1.5 h-4 w-4" />
              Return to Explore
            </Link>
          </Button>
          <Button asChild variant="outline" size="default">
            <Link href="/browse">Browse All Titles</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
