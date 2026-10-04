import { BrandLogo } from "@/components/ui/brand-logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] w-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="lg" withTagline href="/" />
        </div>

        {/* Card Container */}
        <div className="border-border bg-surface border-l-brand-orange rounded-none border border-l-[3px] p-6 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
