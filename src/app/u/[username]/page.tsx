import { MOCK_CURRENT_USER } from "@/lib/mock/data";
import { ProfileClientView } from "./profile-client";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateStaticParams() {
  return [{ username: MOCK_CURRENT_USER.username }];
}

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params;

  // In Phase 1 with mock data, fallback to mock current user
  const user = MOCK_CURRENT_USER;

  if (username !== user.username && username !== "kanon_pilot") {
    // Return mock profile customized for the requested username
    const customUser = {
      ...MOCK_CURRENT_USER,
      username,
      displayName: username
        .replace(/_/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase()),
      initials: username.substring(0, 2).toUpperCase(),
    };
    return <ProfileClientView profile={customUser} />;
  }

  return <ProfileClientView profile={user} />;
}
