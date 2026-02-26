import React from 'react';
import { useGetProjectDashboardKPI, useGetTimeBalance, useGetDailyCost, useGetTimeCreditEndDate } from '../hooks/useQueries';
import { useLanguage } from '../contexts/LanguageContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Circle, Target, ListTodo, TrendingUp, BarChart3, Clock, Coins } from 'lucide-react';

interface ProjectDashboardProps {
  projectId: string;
}

export default function ProjectDashboard({ projectId }: ProjectDashboardProps) {
  const { t } = useLanguage();
  const { data: kpi, isLoading, error } = useGetProjectDashboardKPI(projectId);
  const { data: timeBalance = BigInt(0) } = useGetTimeBalance();
  const { data: dailyCost = 0 } = useGetDailyCost();
  const { data: endDate = null } = useGetTimeCreditEndDate();
  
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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-4 rounded-full" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-3 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (error || !kpi) {
    return (
      <div className="text-center py-12">
        <h3 className="text-xl font-semibold mb-2">{t('common.error')}</h3>
        <p className="text-muted-foreground">
          {t('dashboard.loadError')}
        </p>
      </div>
    );
  }

  const totalTasks = Number(kpi.totalTasks);
  const completedTasks = Number(kpi.completedTasks);
  const openTasks = Number(kpi.openTasks);
  const totalMilestones = Number(kpi.totalMilestones);
  const completedMilestones = Number(kpi.completedMilestones);
  const openMilestones = Number(kpi.openMilestones);
  const projectProgress = Number(kpi.projectProgress);
  const totalGroups = Number(kpi.totalGroups);
  const totalEntries = Number(kpi.totalEntries);

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Total Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('dashboard.totalTasks')}
            </CardTitle>
            <ListTodo className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalTasks}</div>
            <p className="text-xs text-muted-foreground">
              {completedTasks} {t('dashboard.completed')}
            </p>
          </CardContent>
        </Card>

        {/* Open Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('dashboard.openTasks')}
            </CardTitle>
            <Circle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{openTasks}</div>
            <p className="text-xs text-muted-foreground">
              {totalTasks > 0 ? Math.round((openTasks / totalTasks) * 100) : 0}% {t('dashboard.ofTotal')}
            </p>
          </CardContent>
        </Card>

        {/* Total Milestones */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('dashboard.totalMilestones')}
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalMilestones}</div>
            <p className="text-xs text-muted-foreground">
              {completedMilestones} {t('dashboard.completed')}
            </p>
          </CardContent>
        </Card>

        {/* Time Balance with End Date */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {t('dashboard.timeBalance')}
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Number(timeBalance)}</div>
            <p className="text-xs text-muted-foreground">
              {t('timeCredit.days')}
              {endDate && (
                <span className="block mt-1">
                  {formatEndDateTime(endDate)}
                </span>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Fixed Deduction Rate Card */}
      <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Coins className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <span>{t('timeCredit.currentDeductionRate')}</span>
          </CardTitle>
          <CardDescription>
            {t('timeCredit.fixedDailyRate')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{t('timeCredit.dailyDeduction')}</span>
              <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {dailyCost.toFixed(3)} ICP/{t('common.day')}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Project Progress Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5" />
            <span>{t('dashboard.projectProgress')}</span>
          </CardTitle>
          <CardDescription>
            {t('dashboard.overallProgress')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold">{projectProgress}%</span>
              <span className="text-sm text-muted-foreground">
                {completedTasks + completedMilestones} / {totalTasks + totalMilestones} {t('dashboard.completed')}
              </span>
            </div>
            <Progress value={projectProgress} className="h-3" />
          </div>
        </CardContent>
      </Card>

      {/* Detailed Charts */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Tasks Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5" />
              <span>{t('dashboard.tasksOverview')}</span>
            </CardTitle>
            <CardDescription>
              {t('dashboard.tasksOverviewDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium">{t('dashboard.completedTasks')}</span>
                </div>
                <span className="text-sm font-bold">{completedTasks}</span>
              </div>
              <Progress value={totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0} className="h-2" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Circle className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium">{t('dashboard.openTasks')}</span>
                </div>
                <span className="text-sm font-bold">{openTasks}</span>
              </div>
              <Progress value={totalTasks > 0 ? (openTasks / totalTasks) * 100 : 0} className="h-2" />
            </div>

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{t('dashboard.totalTasks')}</span>
                <span className="text-lg font-bold">{totalTasks}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Milestones Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Target className="h-5 w-5" />
              <span>{t('dashboard.milestonesOverview')}</span>
            </CardTitle>
            <CardDescription>
              {t('dashboard.milestonesOverviewDescription')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium">{t('dashboard.completedMilestones')}</span>
                </div>
                <span className="text-sm font-bold">{completedMilestones}</span>
              </div>
              <Progress value={totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0} className="h-2" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Circle className="h-4 w-4 text-orange-600" />
                  <span className="text-sm font-medium">{t('dashboard.openMilestones')}</span>
                </div>
                <span className="text-sm font-bold">{openMilestones}</span>
              </div>
              <Progress value={totalMilestones > 0 ? (openMilestones / totalMilestones) * 100 : 0} className="h-2" />
            </div>

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{t('dashboard.totalMilestones')}</span>
                <span className="text-lg font-bold">{totalMilestones}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Additional Statistics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5" />
            <span>{t('dashboard.additionalStatistics')}</span>
          </CardTitle>
          <CardDescription>
            {t('dashboard.additionalStatisticsDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">{t('dashboard.taskGroups')}</p>
              <p className="text-2xl font-bold">{totalGroups}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">{t('dashboard.totalEntries')}</p>
              <p className="text-2xl font-bold">{totalEntries}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">{t('dashboard.overallProgress')}</p>
              <div className="flex items-center space-x-2">
                <p className="text-2xl font-bold">{projectProgress}%</p>
                <Progress value={projectProgress} className="flex-1" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
