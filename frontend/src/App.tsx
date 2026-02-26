import React from 'react';
import { useInternetIdentity } from './hooks/useInternetIdentity';
import { useGetCallerUserProfile } from './hooks/useQueries';
import { useActor } from './hooks/useActor';
import { useLanguage, LanguageProvider } from './contexts/LanguageContext';
import LoginScreen from './components/LoginScreen';
import ProfileSetupModal from './components/ProfileSetupModal';
import Dashboard from './components/Dashboard';
import ProjectView from './components/ProjectView';
import InviteLinkHandler from './components/InviteLinkHandler';
import { Toaster } from '@/components/ui/sonner';

function AppContent() {
  const { identity, isInitializing } = useInternetIdentity();
  const { actor, isFetching: actorFetching } = useActor();
  const { data: userProfile, isLoading: profileLoading, isFetched } = useGetCallerUserProfile();
  const { t } = useLanguage();

  // Extract invite code and project ID from URL parameters
  const urlParams = new URLSearchParams(window.location.search);
  const inviteCode = urlParams.get('invite') || urlParams.get('code');
  const projectId = urlParams.get('project');
  const role = (urlParams.get('role') as 'collaborator' | 'observer') || 'collaborator';

  const isAuthenticated = !!identity;
  const isActorReady = !!actor && !actorFetching && !isInitializing;
  const showProfileSetup = isAuthenticated && !profileLoading && isFetched && userProfile === null;

  // Show invite link handler if there's an invite code
  if (inviteCode) {
    return (
      <>
        <InviteLinkHandler 
          inviteCode={inviteCode} 
          projectId={projectId || undefined}
          role={role}
          onClose={() => window.location.href = '/'} 
        />
        <Toaster />
      </>
    );
  }

  // Show loading while initializing identity or actor
  if (isInitializing || !isActorReady) {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-accent/5">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            <p className="text-sm text-muted-foreground">
              {isInitializing ? t('app.initializing') : t('app.connectingBackend')}
            </p>
          </div>
        </div>
        <Toaster />
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen />
        <Toaster />
      </>
    );
  }

  if (showProfileSetup) {
    return (
      <>
        <ProfileSetupModal />
        <Toaster />
      </>
    );
  }

  // Check if we should show a specific project
  if (projectId) {
    return (
      <>
        <ProjectView 
          projectId={projectId} 
          onBack={() => window.location.href = '/'} 
        />
        <Toaster />
      </>
    );
  }

  return (
    <>
      <Dashboard />
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
