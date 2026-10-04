import { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Account Deleted - Kanon Light",
  description: "Your Kanon Light account has been deleted.",
};

export default function AccountDeletedPage() {
  return (
    <div className="space-y-4 py-4 text-center">
      <div className="bg-surface-2 text-text-secondary border-border mx-auto flex h-12 w-12 items-center justify-center rounded-none border">
        <CheckCircle2 className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h1 className="font-heading text-text text-lg font-bold">
          Account successfully deleted
        </h1>
        <p className="text-text-secondary text-xs leading-relaxed">
          Your account and profile data have been permanently removed. We hope
          to see you again in the future!
        </p>
      </div>
      <div className="pt-2">
        <Link href="/">
          <Button variant="secondary" className="w-full">
            Return to Explore
          </Button>
        </Link>
      </div>
    </div>
  );
}
