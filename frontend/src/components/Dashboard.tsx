import React, { useState } from 'react';
import { useGetUserProjects, useDeleteProject, useGetTimeBalance, useIsAdmin, useGetDailyCost, useGetTimeCreditEndDate } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Plus, Edit, Trash2, Calendar, DollarSign, Users, Heart, Clock, Coins, AlertCircle, Settings } from 'lucide-react';
import { Project, Currency } from '../backend';
import ProjectModal from './ProjectModal';
import TimeCreditModal from './TimeCreditModal';
import TimeCreditNotifications from './TimeCreditNotifications';
import LanguageSelector from './LanguageSelector';
import { toast } from 'sonner';

export default function Dashboard() {
  const { data: projects = [], isLoading } = useGetUserProjects();
  const { data: timeBalance = BigInt(0) } = useGetTimeBalance();
  const { data: dailyCost = 0 } = useGetDailyCost();
  const { data: endDate = null } = useGetTimeCreditEndDate();
  const { data: isAdmin = false } = useIsAdmin();
  const { clear, identity } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const deleteProject = useDeleteProject();
  
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isTimeCreditModalOpen, setIsTimeCreditModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);

  const hasTimeBalance = Number(timeBalance) > 0;
  
  // Format end date and time
  const formatEndDateTime = (date: Date | null): string => {
    if (!date) return '';
    return date.toLocaleString(t('common.locale'), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleLogout = async () => {
    await clear();
    queryClient.clear();
  };

  const handleEditProject = (project: Project) => {
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    setEditingProject(project);
    setIsProjectModalOpen(true);
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    if (window.confirm(t('dashboard.deleteConfirm'))) {
      try {
        await deleteProject.mutateAsync(projectId);
      } catch (error) {
        // Error is already handled by the mutation with toast
      }
    }
  };

  const handleViewProject = (projectId: string) => {
    setSelectedProjectId(projectId);
  };

  const handleCreateProject = () => {
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    setIsProjectModalOpen(true);
  };

  const formatCurrency = (amount: number, currency: Currency): string => {
    const currencySymbols = {
      [Currency.eur]: 'EUR',
      [Currency.usd]: 'USD', 
      [Currency.chf]: 'CHF',
      [Currency.gbp]: 'GBP'
    };
    
    return `${currencySymbols[currency]} ${amount.toLocaleString()}`;
  };

  const formatDate = (timestamp: bigint): string => {
    return new Date(Number(timestamp / BigInt(1000000))).toLocaleDateString();
  };

  const isProjectOwner = (project: Project): boolean => {
    return project.owner.toString() === identity?.getPrincipal().toString();
  };

  // Always get the current year dynamically
  const getCurrentYear = () => new Date().getFullYear();

  if (showAdminPanel) {
    const AdminPanel = React.lazy(() => import('./AdminPanel'));
    return (
      <React.Suspense fallback={<div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>}>
        <AdminPanel onBack={() => setShowAdminPanel(false)} />
      </React.Suspense>
    );
  }

  if (selectedProjectId) {
    const ProjectView = React.lazy(() => import('./ProjectView'));
    return (
      <React.Suspense fallback={<div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>}>
        <ProjectView projectId={selectedProjectId} onBack={() => setSelectedProjectId(null)} />
      </React.Suspense>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <img 
              src="/assets/Projektplanungstool.png.jpg" 
              alt="icProject Logo" 
              className="h-8 w-8 object-contain"
            />
            <h1 className="text-2xl font-bold text-foreground">{t('app.title')}</h1>
          </div>
          <div className="flex items-center gap-4">
            {/* Time Balance Display with End Date */}
            <Button
              variant="outline"
              onClick={() => setIsTimeCreditModalOpen(true)}
              className={`flex items-center space-x-2 ${!hasTimeBalance ? 'border-destructive text-destructive' : ''}`}
            >
              <Clock className="h-4 w-4" />
              <span className="font-semibold">{Number(timeBalance)}</span>
              <span className="text-muted-foreground">{t('timeCredit.days')}</span>
              {endDate && (
                <span className="text-xs text-muted-foreground ml-2">
                  ({formatEndDateTime(endDate)})
                </span>
              )}
              <Coins className="h-4 w-4 ml-2 text-primary" />
            </Button>
            {isAdmin && (
              <Button
                variant="outline"
                onClick={() => setShowAdminPanel(true)}
              >
                <Settings className="h-4 w-4 mr-2" />
                {t('admin.panel')}
              </Button>
            )}
            <LanguageSelector />
            <Button variant="outline" onClick={handleLogout}>
              {t('common.logout')}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Time Credit Notifications */}
        <TimeCreditNotifications onTopUpClick={() => setIsTimeCreditModalOpen(true)} />

        {/* Low Balance Warning */}
        {!hasTimeBalance && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('timeCredit.noBalanceTitle')}</AlertTitle>
            <AlertDescription>
              {t('timeCredit.noBalanceDescription')}
              <Button 
                variant="outline" 
                size="sm" 
                className="ml-4"
                onClick={() => setIsTimeCreditModalOpen(true)}
              >
                {t('timeCredit.topUp')}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold text-foreground">{t('dashboard.title')}</h2>
            <div className="flex items-center gap-4 mt-2">
              <p className="text-muted-foreground">
                {t('dashboard.timeBalance')}: <span className={`font-semibold ${hasTimeBalance ? 'text-primary' : 'text-destructive'}`}>
                  {Number(timeBalance)} {t('timeCredit.days')}
                  {endDate && <span className="text-xs ml-2">({formatEndDateTime(endDate)})</span>}
                </span>
              </p>
              <span className="text-muted-foreground">•</span>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Coins className="h-4 w-4" />
                <span>
                  {t('timeCredit.deductionRate')}: <span className="font-semibold text-primary">{dailyCost.toFixed(3)} ICP/{t('common.day')}</span>
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => setIsTimeCreditModalOpen(true)} variant="outline" size="lg">
              <Coins className="h-5 w-5 mr-2" />
              {t('timeCredit.topUp')}
            </Button>
            <Button 
              onClick={handleCreateProject} 
              size="lg"
              disabled={!hasTimeBalance}
            >
              <Plus className="h-5 w-5 mr-2" />
              {t('dashboard.create')}
            </Button>
          </div>
        </div>

        {projects.length === 0 ? (
          <Card className="max-w-md mx-auto text-center">
            <CardHeader>
              <CardTitle>{t('dashboard.noProjects')}</CardTitle>
              <CardDescription>
                {t('dashboard.createFirst')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleCreateProject}
                disabled={!hasTimeBalance}
              >
                <Plus className="h-4 w-4 mr-2" />
                {t('dashboard.create')}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <Card 
                key={project.id} 
                className="cursor-pointer hover:shadow-lg transition-shadow border-0 shadow-md bg-card/50 backdrop-blur-sm"
                onClick={() => handleViewProject(project.id)}
              >
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-2">{project.name}</CardTitle>
                      <Badge variant={isProjectOwner(project) ? "default" : "secondary"}>
                        {isProjectOwner(project) ? t('dashboard.owner') : t('dashboard.collaborator')}
                      </Badge>
                    </div>
                    {isProjectOwner(project) && (
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditProject(project)}
                          disabled={!hasTimeBalance}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteProject(project.id)}
                          disabled={!hasTimeBalance}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {project.description}
                  </p>
                  
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>{formatDate(project.orderDate)}</span>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <DollarSign className="h-4 w-4" />
                    <span>{formatCurrency(Number(project.budget), project.currency)}</span>
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Users className="h-4 w-4" />
                    <span>{project.collaborators.length + 1} {t('project.collaborators').toLowerCase()}</span>
                  </div>
                  
                  <div className="text-xs text-muted-foreground">
                    {formatDate(project.startDate)} - {formatDate(project.endDate)}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <ProjectModal
          isOpen={isProjectModalOpen}
          onClose={() => {
            setIsProjectModalOpen(false);
            setEditingProject(null);
          }}
          project={editingProject}
        />

        <TimeCreditModal
          isOpen={isTimeCreditModalOpen}
          onClose={() => setIsTimeCreditModalOpen(false)}
        />
      </main>

      <footer className="text-center py-8 text-sm text-muted-foreground">
        © {getCurrentYear()}. {t('footer.builtWith')} <Heart className="inline h-4 w-4 text-red-500" /> {t('footer.using')}{' '}
        <a href="https://caffeine.ai" className="text-primary hover:underline">
          caffeine.ai
        </a>
        {' '}{t('footer.by')} j_marques
      </footer>
    </div>
  );
}
