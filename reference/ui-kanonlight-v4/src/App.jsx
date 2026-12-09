import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import GlobalModals from './components/GlobalModals';
import HomePage from './pages/HomePage';
import ExplorePage from './pages/ExplorePage';
import LibraryPage from './pages/LibraryPage';
import TitlePage from './pages/TitlePage';
import CollectionsDirectoryPage from './pages/CollectionsDirectoryPage';
import CollectionPage from './pages/CollectionPage';
import KanongramFeedPage from './pages/KanongramFeedPage';
import KanongramVibePage from './pages/KanongramVibePage';
import KanongramArenaPage from './pages/KanongramArenaPage';
import KanongramClubsPage from './pages/KanongramClubsPage';
import KanongramChatsPage from './pages/KanongramChatsPage';
import TasteCirclePage from './pages/TasteCirclePage';
import TasteComparePage from './pages/TasteComparePage';
import ProfilePage from './pages/ProfilePage';
import AcademyPage from './pages/AcademyPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';

function RouterView() {
  const { route, toast } = useApp();

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'explore':
        return <ExplorePage />;
      case 'library':
        return <LibraryPage />;
      case 'title':
        return <TitlePage />;
      case 'collections':
        return <CollectionsDirectoryPage />;
      case 'collection':
        return <CollectionPage />;
      case 'kanongram':
        return <KanongramFeedPage />;
      case 'kanongram-vibe':
        return <KanongramVibePage />;
      case 'kanongram-arena':
        return <KanongramArenaPage />;
      case 'kanongram-clubs':
        return <KanongramClubsPage />;
      case 'kanongram-chats':
        return <KanongramChatsPage />;
      case 'taste':
        return <TasteCirclePage />;
      case 'taste-compare':
        return <TasteComparePage />;
      case 'profile':
        return <ProfilePage />;
      case 'academy':
        return <AcademyPage />;
      case 'register':
        return <RegisterPage />;
      case 'login':
        return <LoginPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <>
      {renderPage()}
      <GlobalModals />
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#2EF2A8',
              display: 'inline-block',
            }}
          />
          {toast}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <RouterView />
    </AppProvider>
  );
}
