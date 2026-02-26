import React, { useState } from 'react';
import { useGetProject, useGetProjectStats, useGetProjectCollaboratorsWithNames, useGetUserProfile } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ArrowLeft, Plus, Table, BarChart3, Users, Target, Euro, DollarSign, PoundSterling, ChevronDown, ChevronUp, Crown, UserCheck, LayoutDashboard } from 'lucide-react';
import { Currency } from '../backend';
import { Principal } from '@dfinity/principal';
import TaskModal from './TaskModal';
import EditableTaskTable from './EditableTaskTable';
import GanttChart from './GanttChart';
import ProjectDashboard from './ProjectDashboard';

interface ProjectViewProps {
  projectId: string;
  onBack: () => void;
}

export default function ProjectView({ projectId, onBack }: ProjectViewProps) {
  const { identity } = useInternetIdentity();
  const { t } = useLanguage();
  const { data: project, isLoading, error } = useGetProject(projectId);
  const { data: projectStats, isLoading: statsLoading } = useGetProjectStats(projectId);
  const { data: collaboratorsWithNames } = useGetProjectCollaboratorsWithNames(projectId);
  const { data: ownerProfile } = useGetUserProfile(project?.owner || Principal.anonymous());
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isProjectInfoOpen, setIsProjectInfoOpen] = useState(false);

  const getCurrencyIcon = (currency: Currency) => {
    switch (currency) {
      case Currency.eur:
        return <Euro className="h-4 w-4" />;
      case Currency.usd:
        return <DollarSign className="h-4 w-4" />;
      case Currency.gbp:
        return <PoundSterling className="h-4 w-4" />;
      case Currency.chf:
        return <span className="text-sm font-medium">CHF</span>;
      default:
        return <Euro className="h-4 w-4" />;
    }
  };

  const getCurrencySymbol = (currency: Currency) => {
    switch (currency) {
      case Currency.eur:
        return 'EUR';
      case Currency.usd:
        return 'USD';
      case Currency.gbp:
        return 'GBP';
      case Currency.chf:
        return 'CHF';
      default:
        return 'EUR';
    }
  };

  const formatBudget = (budget: bigint, currency: Currency) => {
    const amount = Number(budget);
    const symbol = getCurrencySymbol(currency);
    return `${symbol} ${amount.toLocaleString('de-DE')}`;
  };

  const formatDate = (dateNs: bigint) => {
    const date = new Date(Number(dateNs) / 1000000);
    return date.toLocaleDateString('de-DE');
  };

  const formatUserDisplay = (principal: Principal, name?: string) => {
    if (name && name.trim()) {
      return `${name} (${principal.toString()})`;
    }
    return principal.toString();
  };

  const isProjectOwner = () => {
    return project && identity && project.owner.toString() === identity.getPrincipal().toString();
  };

  const isProjectCollaborator = () => {
    return project && identity && project.collaborators.some(c => c.toString() === identity.getPrincipal().toString());
  };

  const getUserRole = () => {
    if (isProjectOwner()) return 'owner';
    if (isProjectCollaborator()) return 'collaborator';
    return 'unknown';
  };

  if (isLoading || statsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-40">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={onBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('common.back')}
              </Button>
              <Skeleton className="h-6 w-48" />
            </div>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8">
          <div className="space-y-6">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        </main>
      </div>
    );
  }

  if (error || !project || !projectStats) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-40">
          <div className="container mx-auto px-4 py-4">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t('common.back')}
            </Button>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8">
          <div className="text-center py-12">
            <h3 className="text-xl font-semibold mb-2">{t('project.notFound')}</h3>
            <p className="text-muted-foreground">
              {t('project.notFoundDescription')}
            </p>
          </div>
        </main>
      </div>
    );
  }

  const userRole = getUserRole();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={onBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                {t('common.back')}
              </Button>
              <img 
                src="/assets/Projektplanungstool.png.jpg" 
                alt="icProject Logo" 
                className="h-6 w-6 object-contain"
              />
              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-xl font-semibold">{project.name}</h1>
                  {userRole === 'owner' ? (
                    <Badge variant="default" className="text-xs">
                      <Crown className="h-3 w-3 mr-1" />
                      {t('common.owner')}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">
                      <UserCheck className="h-3 w-3 mr-1" />
                      {t('common.collaborator')}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {project.description || t('project.noDescription')}
                </p>
              </div>
            </div>
            <Button onClick={() => setShowTaskModal(true)}>
              <Plus className="h-4 w-4 mr-2" />
              {t('task.new')}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Collapsible Project Information Card */}
        <Collapsible open={isProjectInfoOpen} onOpenChange={setIsProjectInfoOpen} className="mb-8">
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center space-x-2">
                      <span>{t('project.information')}</span>
                    </CardTitle>
                    <CardDescription>
                      {t('project.overview')}
                    </CardDescription>
                  </div>
                  {isProjectInfoOpen ? (
                    <ChevronUp className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Project Details */}
                  <div className="space-y-4">
                    <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                      {t('project.data')}
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.name')}:</span>
                        <span className="font-medium">{project.name}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.description')}:</span>
                        <span className="font-medium text-xs max-w-32 truncate" title={project.description}>
                          {project.description || t('project.noDescription')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.orderDate')}:</span>
                        <span className="font-medium">{formatDate(project.orderDate)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.budget')}:</span>
                        <span className="font-medium">{formatBudget(project.budget, project.currency)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.duration')}:</span>
                        <span className="font-medium text-xs">
                          {formatDate(project.startDate)} - {formatDate(project.endDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Project Team */}
                  <div className="space-y-4">
                    <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                      {t('project.team')}
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.owner')}:</span>
                        <Badge variant="outline" className="text-xs">
                          <Crown className="h-3 w-3 mr-1" />
                          {t('common.owner')}
                        </Badge>
                      </div>
                      <div className="text-xs font-mono text-muted-foreground break-all">
                        {formatUserDisplay(project.owner, ownerProfile?.name)}
                      </div>
                      {collaboratorsWithNames && collaboratorsWithNames.length > 0 && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">{t('project.collaborators')}:</span>
                            <Badge variant="secondary" className="text-xs">
                              <Users className="h-3 w-3 mr-1" />
                              {collaboratorsWithNames.length}
                            </Badge>
                          </div>
                          <div className="space-y-1 max-h-24 overflow-y-auto">
                            {collaboratorsWithNames.map(([collaborator, name], index) => (
                              <div key={index} className="text-xs font-mono text-muted-foreground break-all">
                                {formatUserDisplay(collaborator, name)}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Task Statistics */}
                  <div className="space-y-4">
                    <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                      {t('project.taskStatistics')}
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">
                          {t('project.tasks')}:
                        </span>
                        <Badge variant="secondary">{Number(projectStats.taskCount)}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground flex items-center space-x-1">
                          <Users className="h-3 w-3" />
                          <span>{t('project.groups')}:</span>
                        </span>
                        <Badge variant="secondary">{Number(projectStats.groupCount)}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground flex items-center space-x-1">
                          <Target className="h-3 w-3" />
                          <span>{t('project.milestones')}:</span>
                        </span>
                        <Badge variant="secondary">{Number(projectStats.milestoneCount)}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.completedTasks')}:</span>
                        <Badge variant="secondary">{Number(projectStats.completedTaskCount)}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.completedMilestones')}:</span>
                        <Badge variant="secondary">{Number(projectStats.completedMilestoneCount)}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">{t('project.totalEntries')}:</span>
                        <Badge variant="outline">{Number(projectStats.totalEntries)}</Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Tabs for different views */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="dashboard" className="flex items-center space-x-2">
              <LayoutDashboard className="h-4 w-4" />
              <span>{t('view.dashboard')}</span>
            </TabsTrigger>
            <TabsTrigger value="table" className="flex items-center space-x-2">
              <Table className="h-4 w-4" />
              <span>{t('view.table')}</span>
            </TabsTrigger>
            <TabsTrigger value="gantt" className="flex items-center space-x-2">
              <BarChart3 className="h-4 w-4" />
              <span>{t('view.gantt')}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">{t('dashboard.title')}</h3>
                <p className="text-sm text-muted-foreground">
                  {t('dashboard.description')}
                </p>
              </div>
            </div>
            <ProjectDashboard projectId={projectId} />
          </TabsContent>

          <TabsContent value="table" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">{t('view.table')}</h3>
                <p className="text-sm text-muted-foreground">
                  {t('view.tableDescription')}
                </p>
              </div>
            </div>
            <EditableTaskTable projectId={projectId} tasks={project.tasks} />
          </TabsContent>

          <TabsContent value="gantt" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">{t('gantt.title')}</h3>
                <p className="text-sm text-muted-foreground">
                  {t('gantt.description')}
                </p>
              </div>
            </div>
            
            <GanttChart tasks={project.tasks} project={project} />
          </TabsContent>
        </Tabs>
      </main>

      {showTaskModal && (
        <TaskModal
          projectId={projectId}
          onClose={() => setShowTaskModal(false)}
        />
      )}
    </div>
  );
}
