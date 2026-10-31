import { redirect } from "next/navigation";

export const revalidate = 0;

interface TrailersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function TrailersPage({
  searchParams,
}: TrailersPageProps) {
  const params = await searchParams;
  const search = new URLSearchParams();
  search.set("tab", "trailers");

  for (const [key, value] of Object.entries(params)) {
    if (key === "tab") continue;
    if (typeof value === "string") {
      search.set(key, value);
    } else if (Array.isArray(value)) {
      for (const v of value) {
        search.append(key, v);
      }
    }
  }

  redirect(`/kanongram?${search.toString()}`);
}
