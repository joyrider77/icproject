import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAcceptProjectInvite, useGetProject, InviteRole } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { Link, Users, Calendar, DollarSign, CheckCircle, AlertCircle, Edit, Eye } from 'lucide-react';
import { Currency } from '../backend';

interface InviteLinkHandlerProps {
  inviteCode: string;
  projectId?: string;
  role?: InviteRole;
  onClose: () => void;
}

const currencySymbols = {
  [Currency.eur]: '€',
  [Currency.usd]: '$',
  [Currency.chf]: 'CHF',
  [Currency.gbp]: '£',
};

export default function InviteLinkHandler({ inviteCode, projectId, role = 'collaborator', onClose }: InviteLinkHandlerProps) {
  const { identity, login, isLoggingIn } = useInternetIdentity();
  const { t } = useLanguage();
  const [step, setStep] = useState<'loading' | 'login' | 'confirm' | 'joining' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [joinedProjectId, setJoinedProjectId] = useState<string>('');

  const acceptInvite = useAcceptProjectInvite();
  const { data: project, isLoading: projectLoading } = useGetProject(projectId || joinedProjectId);

  useEffect(() => {
    if (!identity) {
      setStep('login');
      return;
    }

    // If we have a project ID from URL, show project info for confirmation
    if (projectId) {
      if (projectLoading) {
        setStep('loading');
        return;
      }

      if (!project) {
        setErrorMessage(t('invite.projectNotFound'));
        setStep('error');
        return;
      }

      setStep('confirm');
    } else {
      // If no project ID in URL, we'll get it from the backend when accepting the invite
      setStep('confirm');
    }
  }, [projectId, project, projectLoading, identity, t]);

  const handleLogin = async () => {
    try {
      await login();
      // After login, the useEffect will handle the next step
    } catch (error) {
      setErrorMessage(t('invite.loginError'));
      setStep('error');
    }
  };

  const handleJoinProject = async () => {
    setStep('joining');
    
    try {
      // Accept the project invite - this will return the project ID
      const resultProjectId = await acceptInvite.mutateAsync(inviteCode);
      setJoinedProjectId(resultProjectId);
      setStep('success');
    } catch (error: any) {
      setErrorMessage(error.message || t('invite.joinError'));
      setStep('error');
    }
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString(t('common.locale') || 'de-DE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number, currency: Currency) => {
    const symbol = currencySymbols[currency];
    return `${symbol} ${amount.toLocaleString(t('common.locale') || 'de-DE')}`;
  };

  const getRoleIcon = (role: InviteRole) => {
    return role === 'collaborator' ? <Edit className="h-3 w-3" /> : <Eye className="h-3 w-3" />;
  };

  const getRoleText = (role: InviteRole) => {
    return role === 'collaborator' ? t('invite.roleCollaborator') : t('invite.roleObserver');
  };

  const getRoleDescription = (role: InviteRole) => {
    return role === 'collaborator' ? t('invite.roleCollaboratorDesc') : t('invite.roleObserverDesc');
  };

  const getRoleBadgeVariant = (role: InviteRole) => {
    return role === 'collaborator' ? 'default' : 'secondary';
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Link className="h-5 w-5" />
            <span>{t('invite.title')}</span>
          </DialogTitle>
          <DialogDescription>
            {t('invite.description')}
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {step === 'loading' && (
            <div className="text-center space-y-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="text-muted-foreground">{t('common.loading')}</p>
            </div>
          )}

          {step === 'login' && (
            <div className="space-y-4">
              <div className="text-center space-y-2">
                <AlertCircle className="h-12 w-12 text-blue-500 mx-auto" />
                <h3 className="text-lg font-semibold">{t('invite.loginRequired')}</h3>
                <p className="text-muted-foreground">
                  {t('invite.loginMessage')}
                </p>
              </div>
              
              {project && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{project.name}</CardTitle>
                    <CardDescription className="text-sm">
                      {project.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div className="flex items-center space-x-2">
                          <DollarSign className="h-4 w-4 text-muted-foreground" />
                          <span>{formatCurrency(Number(project.budget), project.currency)}</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <span>{formatDate(new Date(Number(project.startDate) / 1000000))}</span>
                        </div>
                      </div>
                      <Badge variant={getRoleBadgeVariant(role)} className="w-fit">
                        {getRoleIcon(role)}
                        <span className="ml-1">{getRoleText(role)}</span>
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {step === 'confirm' && (
            <div className="space-y-4">
              <div className="text-center space-y-2">
                <Users className="h-12 w-12 text-green-500 mx-auto" />
                <h3 className="text-lg font-semibold">{t('invite.joinProject')}</h3>
                <p className="text-muted-foreground">
                  {project 
                    ? `${t('invite.joinMessage')} ${getRoleText(role)}?`
                    : t('invite.joinMessage')
                  }
                </p>
              </div>

              {project && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{project.name}</CardTitle>
                    <CardDescription className="text-sm">
                      {project.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0 space-y-3">
                    <div className="grid grid-cols-1 gap-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">{t('project.budget')}:</span>
                        <span className="font-medium">
                          {formatCurrency(Number(project.budget), project.currency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">{t('project.startDate')}:</span>
                        <span className="font-medium">{formatDate(new Date(Number(project.startDate) / 1000000))}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">{t('project.endDate')}:</span>
                        <span className="font-medium">{formatDate(new Date(Number(project.endDate) / 1000000))}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Badge variant={getRoleBadgeVariant(role)} className="w-fit">
                        {getRoleIcon(role)}
                        <span className="ml-1">{getRoleText(role)}</span>
                      </Badge>
                      <p className="text-xs text-muted-foreground">
                        {getRoleDescription(role)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {!project && (
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center space-y-3">
                      <Badge variant={getRoleBadgeVariant(role)} className="w-fit">
                        {getRoleIcon(role)}
                        <span className="ml-1">{getRoleText(role)}</span>
                      </Badge>
                      <p className="text-sm text-muted-foreground">
                        {t('invite.detailsAfterAccept')}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {getRoleDescription(role)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {step === 'joining' && (
            <div className="text-center space-y-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="text-muted-foreground">{t('invite.joining')}</p>
            </div>
          )}

          {step === 'success' && (
            <div className="text-center space-y-4">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">{t('invite.success')}</h3>
                <p className="text-muted-foreground">
                  {t('invite.youAreNow')} {getRoleText(role)}.
                </p>
                <p className="text-xs text-muted-foreground">
                  {getRoleDescription(role)}
                </p>
                {project && (
                  <p className="text-sm font-medium">
                    {t('project.name')}: {project.name}
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 'error' && (
            <div className="text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">{t('invite.error')}</h3>
                <p className="text-muted-foreground">{errorMessage}</p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          {step === 'login' && (
            <>
              <Button variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleLogin} disabled={isLoggingIn}>
                {isLoggingIn ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {t('login.loading')}
                  </>
                ) : (
                  t('login.button')
                )}
              </Button>
            </>
          )}

          {step === 'confirm' && (
            <>
              <Button variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleJoinProject} disabled={acceptInvite.isPending}>
                {acceptInvite.isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {t('invite.joining')}
                  </>
                ) : (
                  t('invite.joinProject')
                )}
              </Button>
            </>
          )}

          {(step === 'success' || step === 'error') && (
            <Button onClick={onClose} className="w-full">
              {t('common.close')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
