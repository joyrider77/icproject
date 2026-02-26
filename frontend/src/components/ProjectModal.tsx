import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useCreateProject, useUpdateProject, useAddCollaborator, useRemoveCollaborator, CreateProjectData, useGetProjectInvites, useGenerateProjectInvite, useGetProjectCollaboratorsWithNames, useGetUserProfile, InviteRole, useGetTimeBalance } from '../hooks/useQueries';
import { useInternetIdentity } from '../hooks/useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { Currency, Project } from '../backend';
import { Principal } from '@dfinity/principal';
import { Users, Trash2, Plus, Link, Copy, Calendar, CheckCircle, XCircle, Eye, Edit, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  project?: Project | null; // For editing existing projects
}

interface LocalInviteLink {
  code: string;
  url: string;
  createdAt: Date;
  isActive: boolean;
  role: InviteRole;
  isLocal: true;
}

const currencyOptions = [
  { value: Currency.eur, label: 'EUR (€)', symbol: '€' },
  { value: Currency.usd, label: 'USD ($)', symbol: '$' },
  { value: Currency.chf, label: 'CHF', symbol: 'CHF' },
  { value: Currency.gbp, label: 'GBP (£)', symbol: '£' },
];

export default function ProjectModal({ isOpen, onClose, project }: ProjectModalProps) {
  const { identity } = useInternetIdentity();
  const { t } = useLanguage();
  const { data: timeBalance = BigInt(0) } = useGetTimeBalance();
  const [formData, setFormData] = useState<CreateProjectData>({
    name: '',
    description: '',
    orderDate: new Date(),
    budget: 0,
    currency: Currency.eur,
    startDate: new Date(),
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
  });

  const [newCollaboratorId, setNewCollaboratorId] = useState('');
  const [newCollaboratorRole, setNewCollaboratorRole] = useState<InviteRole>('collaborator');
  const [generatedInviteLinks, setGeneratedInviteLinks] = useState<LocalInviteLink[]>([]);

  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const addCollaborator = useAddCollaborator();
  const removeCollaborator = useRemoveCollaborator();
  
  // Get collaborators with names for the project
  const { data: collaboratorsWithNames } = useGetProjectCollaboratorsWithNames(project?.id || '');
  
  // Get project owner profile
  const { data: ownerProfile } = useGetUserProfile(project?.owner || Principal.anonymous());
  
  // Invitation links hooks - using the backend ProjectInvite system
  const { data: allProjectInvites } = useGetProjectInvites();
  const generateInvite = useGenerateProjectInvite();
  
  const isEditing = !!project;
  const hasTimeBalance = Number(timeBalance) > 0;

  // Filter invites for current project
  const projectInvites = allProjectInvites?.filter(invite => invite.projectId === project?.id) || [];

  // Initialize form data when editing
  useEffect(() => {
    if (project) {
      setFormData({
        name: project.name,
        description: project.description,
        orderDate: new Date(Number(project.orderDate) / 1000000),
        budget: Number(project.budget),
        currency: project.currency,
        startDate: new Date(Number(project.startDate) / 1000000),
        endDate: new Date(Number(project.endDate) / 1000000),
      });
    }
  }, [project]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    
    // Validation
    if (!formData.name.trim()) {
      return;
    }
    
    if (formData.endDate <= formData.startDate) {
      alert(t('projectModal.invalidDate'));
      return;
    }
    
    if (formData.budget < 0) {
      alert(t('projectModal.invalidBudget'));
      return;
    }

    if (isEditing && project) {
      updateProject.mutate(
        { ...formData, projectId: project.id },
        {
          onSuccess: () => {
            onClose();
          },
        }
      );
    } else {
      createProject.mutate(formData, {
        onSuccess: () => {
          onClose();
        },
      });
    }
  };

  const handleAddCollaborator = () => {
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    if (!newCollaboratorId.trim() || !project) return;

    try {
      const collaboratorPrincipal = Principal.fromText(newCollaboratorId.trim());
      addCollaborator.mutate(
        { projectId: project.id, collaborator: collaboratorPrincipal, role: newCollaboratorRole },
        {
          onSuccess: () => {
            setNewCollaboratorId('');
            setNewCollaboratorRole('collaborator');
          },
        }
      );
    } catch (error) {
      alert(t('projectModal.invalidCollaborator'));
    }
  };

  const handleRemoveCollaborator = (collaborator: Principal) => {
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    if (!project) return;
    
    // For now, assume all current collaborators are 'collaborator' role
    // This will be updated when backend supports role information
    removeCollaborator.mutate({
      projectId: project.id,
      collaborator,
      role: 'collaborator'
    });
  };

  const handleGenerateInviteLink = (role: InviteRole) => {
    if (!hasTimeBalance) {
      toast.error(t('timeCredit.noBalanceError'));
      return;
    }
    if (!project) return;
    
    generateInvite.mutate({ projectId: project.id, role }, {
      onSuccess: (data) => {
        // Add the generated link to our local state for immediate display
        const newLink: LocalInviteLink = {
          code: data.code,
          url: data.url,
          createdAt: new Date(),
          isActive: true,
          role: data.role,
          isLocal: true,
        };
        setGeneratedInviteLinks(prev => [newLink, ...prev]);
        const roleText = role === 'collaborator' ? t('common.collaborator') : t('common.observer');
        toast.success(`${roleText}-${t('projectModal.linkGenerated')}`);
      },
    });
  };

  const handleCopyInviteLink = (url: string) => {
    navigator.clipboard.writeText(url).then(() => {
      toast.success(t('projectModal.linkCopied'));
    }).catch(() => {
      toast.error(t('projectModal.linkCopyError'));
    });
  };

  const handleInputChange = (field: keyof CreateProjectData, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const formatDateForInput = (date: Date) => {
    return date.toISOString().split('T')[0];
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('de-DE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const formatDateTime = (timestamp: bigint) => {
    const date = new Date(Number(timestamp) / 1000000);
    return date.toLocaleDateString('de-DE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatUserDisplay = (principal: Principal, name?: string) => {
    if (name && name.trim()) {
      return `${name} (${principal.toString()})`;
    }
    return principal.toString();
  };

  const getRoleIcon = (role: InviteRole) => {
    return role === 'collaborator' ? <Edit className="h-3 w-3" /> : <Eye className="h-3 w-3" />;
  };

  const getRoleText = (role: InviteRole) => {
    return role === 'collaborator' ? t('common.collaborator') : t('common.observer');
  };

  const getRoleBadgeVariant = (role: InviteRole) => {
    return role === 'collaborator' ? 'default' : 'secondary';
  };

  const selectedCurrency = currencyOptions.find(c => c.value === formData.currency);
  const isProjectOwner = project && identity && project.owner.toString() === identity.getPrincipal().toString();

  // Helper function to get link URL for backend invites
  const getInviteUrl = (inviteCode: string, projectId: string, role: InviteRole = 'collaborator'): string => {
    return `${window.location.origin}?invite=${inviteCode}&project=${projectId}&role=${role}`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t('projectModal.edit') : t('projectModal.create')}
          </DialogTitle>
          <DialogDescription>
            {isEditing 
              ? t('projectModal.editDescription')
              : t('projectModal.createDescription')
            }
          </DialogDescription>
        </DialogHeader>
        
        {/* Low Balance Warning */}
        {!hasTimeBalance && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('timeCredit.noBalanceTitle')}</AlertTitle>
            <AlertDescription>
              {t('timeCredit.noBalanceWarning')}
            </AlertDescription>
          </Alert>
        )}
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Project Information Form */}
          <div className="lg:col-span-2">
            <form onSubmit={handleSubmit}>
              <div className="space-y-6 py-4">
                {/* Project Name */}
                <div className="space-y-2">
                  <Label htmlFor="projectName">{t('project.name')} *</Label>
                  <Input
                    id="projectName"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="z.B. Website Relaunch"
                    required
                    autoFocus={!isEditing}
                    disabled={!hasTimeBalance}
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description">{t('project.description')}</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Beschreibung des Projekts..."
                    rows={3}
                    disabled={!hasTimeBalance}
                  />
                </div>

                {/* Order Date */}
                <div className="space-y-2">
                  <Label htmlFor="orderDate">{t('project.orderDate')}</Label>
                  <Input
                    id="orderDate"
                    type="date"
                    value={formatDateForInput(formData.orderDate)}
                    onChange={(e) => handleInputChange('orderDate', new Date(e.target.value))}
                    disabled={!hasTimeBalance}
                  />
                </div>

                {/* Budget and Currency */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="budget">{t('project.budget')}</Label>
                    <div className="relative">
                      <Input
                        id="budget"
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.budget}
                        onChange={(e) => handleInputChange('budget', parseFloat(e.target.value) || 0)}
                        placeholder="0.00"
                        className="pr-12"
                        disabled={!hasTimeBalance}
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <span className="text-muted-foreground text-sm">
                          {selectedCurrency?.symbol}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="currency">{t('project.currency')}</Label>
                    <Select
                      value={formData.currency}
                      onValueChange={(value: Currency) => handleInputChange('currency', value)}
                      disabled={!hasTimeBalance}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {currencyOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Project Dates */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">{t('project.startDate')}</Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={formatDateForInput(formData.startDate)}
                      onChange={(e) => handleInputChange('startDate', new Date(e.target.value))}
                      disabled={!hasTimeBalance}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="endDate">{t('project.endDate')}</Label>
                    <Input
                      id="endDate"
                      type="date"
                      value={formatDateForInput(formData.endDate)}
                      onChange={(e) => handleInputChange('endDate', new Date(e.target.value))}
                      disabled={!hasTimeBalance}
                    />
                  </div>
                </div>

                {/* Date validation warning */}
                {formData.endDate <= formData.startDate && (
                  <div className="text-sm text-red-600 bg-red-50 dark:bg-red-950 p-2 rounded">
                    {t('projectModal.invalidDate')}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose}>
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !hasTimeBalance ||
                    !formData.name.trim() || 
                    formData.endDate <= formData.startDate || 
                    formData.budget < 0 ||
                    createProject.isPending ||
                    updateProject.isPending
                  }
                >
                  {(createProject.isPending || updateProject.isPending) ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      {isEditing ? t('projectModal.updating') : t('projectModal.creating')}
                    </>
                  ) : (
                    isEditing ? t('projectModal.updateProject') : t('projectModal.createProject')
                  )}
                </Button>
              </DialogFooter>
            </form>
          </div>

          {/* Collaboration Management - Only show for editing and project owners */}
          {isEditing && isProjectOwner && (
            <div className="lg:col-span-1">
              <Tabs defaultValue="collaborators" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="collaborators" className="flex items-center space-x-1">
                    <Users className="h-3 w-3" />
                    <span className="hidden sm:inline">{t('project.team')}</span>
                  </TabsTrigger>
                  <TabsTrigger value="invites" className="flex items-center space-x-1">
                    <Link className="h-3 w-3" />
                    <span className="hidden sm:inline">{t('projectModal.inviteLinks')}</span>
                  </TabsTrigger>
                </TabsList>

                {/* Collaborators Tab */}
                <TabsContent value="collaborators">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2">
                        <Users className="h-4 w-4" />
                        <span>{t('projectModal.collaboratorManagement')}</span>
                      </CardTitle>
                      <CardDescription>
                        {t('projectModal.collaboratorDescription')}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Add Collaborator */}
                      <div className="space-y-2">
                        <Label htmlFor="newCollaborator">{t('projectModal.addCollaborator')}</Label>
                        <div className="space-y-2">
                          <div className="flex space-x-2">
                            <Input
                              id="newCollaborator"
                              value={newCollaboratorId}
                              onChange={(e) => setNewCollaboratorId(e.target.value)}
                              placeholder={t('projectModal.collaboratorPlaceholder')}
                              className="flex-1"
                              disabled={!hasTimeBalance}
                            />
                            <Button
                              type="button"
                              size="sm"
                              onClick={handleAddCollaborator}
                              disabled={!hasTimeBalance || !newCollaboratorId.trim() || addCollaborator.isPending}
                            >
                              {addCollaborator.isPending ? (
                                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-white" />
                              ) : (
                                <Plus className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                          
                          {/* Role Selection */}
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Rolle auswählen</Label>
                            <Select
                              value={newCollaboratorRole}
                              onValueChange={(value: InviteRole) => setNewCollaboratorRole(value)}
                              disabled={!hasTimeBalance}
                            >
                              <SelectTrigger className="h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="collaborator">
                                  <div className="flex items-center space-x-2">
                                    <Edit className="h-3 w-3" />
                                    <span>Projektmitarbeiter</span>
                                  </div>
                                </SelectItem>
                                <SelectItem value="observer">
                                  <div className="flex items-center space-x-2">
                                    <Eye className="h-3 w-3" />
                                    <span>Beobachter</span>
                                  </div>
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>

                      <Separator />

                      {/* Project Owner */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">{t('projectModal.projectOwner')}</Label>
                        <div className="flex items-center justify-between p-2 bg-muted/50 rounded">
                          <div className="flex items-center space-x-2">
                            <Badge variant="outline" className="text-xs">
                              {getRoleIcon('collaborator')}
                              <span className="ml-1">{t('common.owner')}</span>
                            </Badge>
                          </div>
                        </div>
                        <div className="text-sm font-mono text-muted-foreground break-all px-2">
                          {project && formatUserDisplay(project.owner, ownerProfile?.name)}
                        </div>
                      </div>

                      {/* Current Collaborators */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          {t('projectModal.currentCollaborators')} ({collaboratorsWithNames?.length || 0})
                        </Label>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {collaboratorsWithNames && collaboratorsWithNames.length > 0 ? (
                            collaboratorsWithNames.map(([collaborator, name]) => (
                              <div
                                key={collaborator.toString()}
                                className="flex items-center justify-between p-2 bg-muted/30 rounded"
                              >
                                <div className="flex items-center space-x-2 flex-1 min-w-0">
                                  <Badge variant={getRoleBadgeVariant('collaborator')} className="text-xs">
                                    {getRoleIcon('collaborator')}
                                    <span className="ml-1">{getRoleText('collaborator')}</span>
                                  </Badge>
                                </div>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-destructive hover:text-destructive"
                                      disabled={!hasTimeBalance}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>{t('projectModal.removeCollaborator')}</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        {t('projectModal.removeCollaboratorConfirm')}
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleRemoveCollaborator(collaborator)}
                                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                      >
                                        {t('common.delete')}
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-4 text-sm text-muted-foreground">
                              {t('projectModal.noCollaborators')}
                            </div>
                          )}
                          {/* Display collaborator names below the action buttons */}
                          {collaboratorsWithNames && collaboratorsWithNames.length > 0 && (
                            <div className="space-y-1 pt-2">
                              {collaboratorsWithNames.map(([collaborator, name]) => (
                                <div key={`name-${collaborator.toString()}`} className="text-sm font-mono text-muted-foreground break-all px-2">
                                  {formatUserDisplay(collaborator, name)}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Invitation Links Tab */}
                <TabsContent value="invites">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2">
                        <Link className="h-4 w-4" />
                        <span>{t('projectModal.inviteLinks')}</span>
                      </CardTitle>
                      <CardDescription>
                        {t('projectModal.inviteLinksDescription')}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Generate New Invite Links */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 gap-2">
                          <Button
                            onClick={() => handleGenerateInviteLink('collaborator')}
                            disabled={!hasTimeBalance || generateInvite.isPending}
                            className="w-full"
                            variant="default"
                          >
                            {generateInvite.isPending ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                                Erstellen...
                              </>
                            ) : (
                              <>
                                <Edit className="h-4 w-4 mr-2" />
                                Neuen Mitarbeiter-Einladungslink erstellen
                              </>
                            )}
                          </Button>
                          
                          <Button
                            onClick={() => handleGenerateInviteLink('observer')}
                            disabled={!hasTimeBalance || generateInvite.isPending}
                            className="w-full"
                            variant="secondary"
                          >
                            {generateInvite.isPending ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current mr-2" />
                                Erstellen...
                              </>
                            ) : (
                              <>
                                <Eye className="h-4 w-4 mr-2" />
                                Neuen Beobachter-Einladungslink erstellen
                              </>
                            )}
                          </Button>
                        </div>
                      </div>

                      <Separator />

                      {/* Existing Invite Links */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          {t('projectModal.existingInviteLinks')} ({generatedInviteLinks.length + projectInvites.length})
                        </Label>
                        <div className="space-y-3 max-h-64 overflow-y-auto">
                          {generatedInviteLinks.length > 0 || projectInvites.length > 0 ? (
                            <>
                              {/* Show locally generated links first */}
                              {generatedInviteLinks.map((link, index) => (
                                <div
                                  key={`local-${link.code}-${index}`}
                                  className="p-3 border rounded-lg space-y-2"
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                      <Badge 
                                        variant={link.isActive ? getRoleBadgeVariant(link.role) : "secondary"}
                                        className="text-xs"
                                      >
                                        {getRoleIcon(link.role)}
                                        <span className="ml-1">{getRoleText(link.role)}</span>
                                      </Badge>
                                      <Badge 
                                        variant={link.isActive ? "default" : "secondary"}
                                        className="text-xs"
                                      >
                                        {link.isActive ? (
                                          <>
                                            <CheckCircle className="h-3 w-3 mr-1" />
                                            {t('projectModal.linkActive')}
                                          </>
                                        ) : (
                                          <>
                                            <XCircle className="h-3 w-3 mr-1" />
                                            {t('projectModal.linkDeactivated')}
                                          </>
                                        )}
                                      </Badge>
                                      <span className="text-xs text-muted-foreground">
                                        <Calendar className="h-3 w-3 inline mr-1" />
                                        {formatDate(link.createdAt)}
                                      </span>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                      {link.isActive && (
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleCopyInviteLink(link.url)}
                                          title={t('projectModal.copyLink')}
                                        >
                                          <Copy className="h-3 w-3" />
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                  
                                  {/* Link URL */}
                                  <div className="text-xs font-mono bg-muted p-2 rounded break-all">
                                    {link.url}
                                  </div>
                                </div>
                              ))}
                              
                              {/* Show backend project invites */}
                              {projectInvites.map((invite) => (
                                <div
                                  key={`backend-${invite.code}`}
                                  className="p-3 border rounded-lg space-y-2"
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                      <Badge 
                                        variant={getRoleBadgeVariant('collaborator')}
                                        className="text-xs"
                                      >
                                        {getRoleIcon('collaborator')}
                                        <span className="ml-1">{getRoleText('collaborator')}</span>
                                      </Badge>
                                      <Badge 
                                        variant={!invite.used ? "default" : "secondary"}
                                        className="text-xs"
                                      >
                                        {!invite.used ? (
                                          <>
                                            <CheckCircle className="h-3 w-3 mr-1" />
                                            {t('projectModal.linkActive')}
                                          </>
                                        ) : (
                                          <>
                                            <XCircle className="h-3 w-3 mr-1" />
                                            {t('projectModal.linkUsed')}
                                          </>
                                        )}
                                      </Badge>
                                      <span className="text-xs text-muted-foreground">
                                        <Calendar className="h-3 w-3 inline mr-1" />
                                        {formatDateTime(invite.created)}
                                      </span>
                                    </div>
                                    <div className="flex items-center space-x-1">
                                      {!invite.used && (
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleCopyInviteLink(getInviteUrl(invite.code, invite.projectId, 'collaborator'))}
                                          title={t('projectModal.copyLink')}
                                        >
                                          <Copy className="h-3 w-3" />
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                  
                                  {/* Link URL */}
                                  <div className="text-xs font-mono bg-muted p-2 rounded break-all">
                                    {getInviteUrl(invite.code, invite.projectId, 'collaborator')}
                                  </div>
                                </div>
                              ))}
                            </>
                          ) : (
                            <div className="text-center py-6 text-sm text-muted-foreground">
                              <Link className="h-8 w-8 mx-auto mb-2 opacity-50" />
                              <p>{t('projectModal.noInviteLinks')}</p>
                              <p className="text-xs mt-1">
                                {t('projectModal.noInviteLinksDescription')}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
