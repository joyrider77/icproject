import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useActor } from './useActor';
import { useInternetIdentity } from './useInternetIdentity';
import { useLanguage } from '../contexts/LanguageContext';
import { Task, Project, UserProfile, TaskType, Currency, ProjectStats, ProjectInvite, AppVersion, DashboardKPI, PaymentConfig, PaymentTransaction, TimeCreditEntry } from '../backend';
import { Principal } from '@dfinity/principal';
import { toast } from 'sonner';

export function useGetCallerUserProfile() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  const query = useQuery<UserProfile | null>({
    queryKey: ['currentUserProfile'],
    queryFn: async () => {
      if (!actor) throw new Error('Actor nicht verfügbar');
      return actor.getCallerUserProfile();
    },
    enabled: isActorReady,
    retry: false,
  });

  return {
    ...query,
    isLoading: !isActorReady || query.isLoading,
    isFetched: isActorReady && query.isFetched,
  };
}

export function useGetUserProfile(userPrincipal: Principal) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<UserProfile | null>({
    queryKey: ['userProfile', userPrincipal.toString()],
    queryFn: async () => {
      if (!actor) throw new Error('Actor nicht verfügbar');
      return actor.getUserProfile(userPrincipal);
    },
    enabled: isActorReady && !!userPrincipal,
    retry: false,
  });
}

export function useSaveCallerUserProfile() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (profile: UserProfile) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      
      // Grant 1 day welcome credit for new users
      const profileWithCredit = {
        ...profile,
        timeBalance: BigInt(1),
        hasReceivedWelcomeCredit: false,
        hasReceivedLowBalanceNotification: false,
      };
      
      return actor.saveCallerUserProfile(profileWithCredit);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditHistory'] });
      toast.success(t('common.profileSaved'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.profileSaveError')}: ${error.message}`);
    },
  });
}

export function useGetAppVersion() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<AppVersion | null>({
    queryKey: ['appVersion'],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getAppVersion();
    },
    enabled: isActorReady,
    staleTime: 5 * 60 * 1000,
  });
}

// Admin hooks
export function useIsAdmin() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<boolean>({
    queryKey: ['isAdmin'],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isCallerAdmin();
    },
    enabled: isActorReady,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdatePaymentConfig() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (params: {
      icpPerDay: number;
      recipientWallet: string;
      validationParams: string;
    }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.updatePaymentConfig(
        params.icpPerDay,
        params.recipientWallet,
        params.validationParams
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paymentConfig'] });
      toast.success(t('admin.configSaved'));
    },
    onError: (error: Error) => {
      toast.error(`${t('admin.configSaveError')}: ${error.message}`);
    },
  });
}

export function useGetAllPaymentTransactions() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<PaymentTransaction[]>({
    queryKey: ['allPaymentTransactions'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllPaymentTransactions();
    },
    enabled: isActorReady,
  });
}

// Time Balance hooks
export function useGetTimeBalance() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<bigint>({
    queryKey: ['timeBalance'],
    queryFn: async () => {
      if (!actor) return BigInt(0);
      return actor.getTimeBalance();
    },
    enabled: isActorReady,
    refetchInterval: 60 * 1000, // Refetch every minute to keep balance updated
  });
}

export function useGetDailyCost() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<number>({
    queryKey: ['dailyCost'],
    queryFn: async () => {
      if (!actor) return 0;
      return actor.getDailyCost();
    },
    enabled: isActorReady,
    refetchInterval: 60 * 1000,
  });
}

export function useGetTotalCostForDays() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (days: number) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.getTotalCostForDays(BigInt(days));
    },
  });
}

export function useCanCreateProject() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<boolean>({
    queryKey: ['canCreateProject'],
    queryFn: async () => {
      if (!actor) return false;
      return actor.canCreateProject();
    },
    enabled: isActorReady,
  });
}

export function useUpdateTimeBalance() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (newBalance: bigint) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.updateTimeBalance(newBalance);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
      queryClient.invalidateQueries({ queryKey: ['dailyCost'] });
      queryClient.invalidateQueries({ queryKey: ['canCreateProject'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditHistory'] });
      toast.success(t('common.timeCreditSuccess'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.timeCreditError')}: ${error.message}`);
    },
  });
}

// Hook to get exact time credit end date - calculates from lastBalanceUpdate + timeBalance * 24 hours
// This ensures the end date is exactly 24 hours per day from the payment timestamp
export function useGetTimeCreditEndDate() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<Date | null>({
    queryKey: ['timeCreditEndDate'],
    queryFn: async () => {
      if (!actor) return null;
      
      // Get user profile to access lastBalanceUpdate and timeBalance
      const profile = await actor.getCallerUserProfile();
      if (!profile) return null;
      
      // Calculate end date as: lastBalanceUpdate + (timeBalance * 24 hours)
      // This gives us exactly 24 hours per day from the payment timestamp
      const lastBalanceUpdateMs = Number(profile.lastBalanceUpdate) / 1000000;
      const timeBalanceDays = Number(profile.timeBalance);
      const millisecondsPerDay = 24 * 60 * 60 * 1000;
      
      const endDateMs = lastBalanceUpdateMs + (timeBalanceDays * millisecondsPerDay);
      return new Date(endDateMs);
    },
    enabled: isActorReady,
    refetchInterval: 60 * 1000, // Refetch every minute
  });
}

// Hook to get time credit history from backend
export function useGetTimeCreditHistory() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<TimeCreditEntry[]>({
    queryKey: ['timeCreditHistory'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getTimeCreditHistory();
    },
    enabled: isActorReady,
  });
}

// ICP to USD rate hook
export function useGetIcpToUsdRate() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<number | null>({
    queryKey: ['icpToUsdRate'],
    queryFn: async () => {
      if (!actor) return null;
      try {
        const response = await actor.getIcpToUsdRate();
        // Parse the JSON response from Coinbase API
        const data = JSON.parse(response);
        const usdRate = parseFloat(data?.data?.rates?.USD || '0');
        return usdRate > 0 ? usdRate : null;
      } catch (error) {
        console.error('Error fetching ICP to USD rate:', error);
        return null;
      }
    },
    enabled: isActorReady,
    staleTime: 60 * 1000, // Cache for 1 minute
    refetchInterval: 60 * 1000, // Refetch every minute
  });
}

// Payment-related hooks
export function useGetPaymentConfig() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<PaymentConfig>({
    queryKey: ['paymentConfig'],
    queryFn: async () => {
      if (!actor) throw new Error('Actor nicht verfügbar');
      return actor.getPaymentConfig();
    },
    enabled: isActorReady,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useRecordPaymentTransaction() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (params: {
      transactionId: string;
      projectId: string;
      icpAmount: number;
      projectDurationDays: bigint;
      paymentDate: bigint;
      transactionStatus: string;
      ledgerTransactionHash: string;
    }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.recordPaymentTransaction(
        params.transactionId,
        params.projectId,
        params.icpAmount,
        params.projectDurationDays,
        params.paymentDate,
        params.transactionStatus,
        params.ledgerTransactionHash
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
      queryClient.invalidateQueries({ queryKey: ['userPaymentHistory'] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['allPaymentTransactions'] });
      queryClient.invalidateQueries({ queryKey: ['dailyCost'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditHistory'] });
    },
    onError: (error: Error) => {
      toast.error(`${t('common.paymentError')}: ${error.message}`);
    },
  });
}

export function useGetUserPaymentHistory() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<PaymentTransaction[]>({
    queryKey: ['userPaymentHistory'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getUserPaymentHistory();
    },
    enabled: isActorReady,
  });
}

export function useUpdateProjectPaymentStatus() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (params: {
      projectId: string;
      paidIcpAmount: number;
      paymentTransactionId: string;
      paymentDate: bigint;
    }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.updateProjectPaymentStatus(
        params.projectId,
        params.paidIcpAmount,
        params.paymentTransactionId,
        params.paymentDate
      );
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      toast.success(t('common.paymentSuccess'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.paymentError')}: ${error.message}`);
    },
  });
}

export function useGetUserProjects() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<Project[]>({
    queryKey: ['userProjects'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getUserProjects();
    },
    enabled: isActorReady,
  });
}

export function useGetProject(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<Project | null>({
    queryKey: ['project', projectId],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getProject(projectId);
    },
    enabled: isActorReady && !!projectId,
  });
}

export function useGetProjectGroups(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<Task[]>({
    queryKey: ['projectGroups', projectId],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getProjectGroups(projectId);
    },
    enabled: isActorReady && !!projectId,
  });
}

export function useGetProjectStats(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<ProjectStats>({
    queryKey: ['projectStats', projectId],
    queryFn: async () => {
      if (!actor) throw new Error('Actor nicht verfügbar');
      return actor.getProjectStats(projectId);
    },
    enabled: isActorReady && !!projectId,
  });
}

export function useGetProjectDashboardKPI(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<DashboardKPI>({
    queryKey: ['projectDashboardKPI', projectId],
    queryFn: async () => {
      if (!actor) throw new Error('Actor nicht verfügbar');
      return actor.getProjectDashboardKPI(projectId);
    },
    enabled: isActorReady && !!projectId,
  });
}

export function useGetProjectCollaborators(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<Principal[]>({
    queryKey: ['projectCollaborators', projectId],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getProjectCollaborators(projectId);
    },
    enabled: isActorReady && !!projectId,
  });
}

export function useGetProjectCollaboratorsWithNames(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<Array<[Principal, string]>>({
    queryKey: ['projectCollaboratorsWithNames', projectId],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getProjectCollaboratorsWithNames(projectId);
    },
    enabled: isActorReady && !!projectId,
  });
}

export type UserRole = 'owner' | 'collaborator' | 'observer';

export function useGetUserRoleInProject(projectId: string) {
  const { actor, isFetching: actorFetching } = useActor();
  const { identity, isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<UserRole>({
    queryKey: ['userRole', projectId],
    queryFn: async () => {
      if (!actor || !identity) return 'observer';
      
      const project = await actor.getProject(projectId);
      if (!project) return 'observer';
      
      const userPrincipal = identity.getPrincipal();
      
      if (project.owner.toString() === userPrincipal.toString()) {
        return 'owner';
      }
      
      const isCollaborator = project.collaborators.some(
        collaborator => collaborator.toString() === userPrincipal.toString()
      );
      
      if (isCollaborator) {
        return 'collaborator';
      }
      
      return 'observer';
    },
    enabled: isActorReady && !!projectId && !!identity,
  });
}

export function useGetProjectInvites() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useQuery<ProjectInvite[]>({
    queryKey: ['projectInvites'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getProjectInvites();
    },
    enabled: isActorReady,
  });
}

export type InviteRole = 'collaborator' | 'observer';

export function useGenerateProjectInvite() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async ({ projectId, role }: { projectId: string; role: InviteRole }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      
      const inviteCode = await actor.generateProjectInvite(projectId);
      const inviteUrl = `${window.location.origin}?invite=${inviteCode}&project=${projectId}&role=${role}`;
      
      return {
        code: inviteCode,
        url: inviteUrl,
        projectId: projectId,
        role: role
      };
    },
    onSuccess: (_, { role }) => {
      queryClient.invalidateQueries({ queryKey: ['projectInvites'] });
      const roleText = role === 'collaborator' ? t('common.collaborator') : t('common.observer');
      toast.success(`${roleText}-${t('common.inviteLinkCreated')}`);
    },
    onError: (error: Error) => {
      toast.error(`${t('common.inviteLinkError')}: ${error.message}`);
    },
  });
}

export function useAcceptProjectInvite() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (inviteCode: string) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      
      const projectId = await actor.acceptProjectInvite(inviteCode);
      return projectId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['projectInvites'] });
      toast.success(t('common.projectJoinSuccess'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.projectJoinError')}: ${error.message}`);
    },
  });
}

export interface CreateProjectData {
  name: string;
  description: string;
  orderDate: Date;
  budget: number;
  currency: Currency;
  startDate: Date;
  endDate: Date;
}

export function useCreateProject() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (projectData: CreateProjectData) => {
      if (!actor || !isActorReady) {
        throw new Error('Backend-Verbindung nicht verfügbar. Bitte warten Sie einen Moment und versuchen Sie es erneut.');
      }
      
      const orderDateNs = BigInt(projectData.orderDate.getTime() * 1000000);
      const startDateNs = BigInt(projectData.startDate.getTime() * 1000000);
      const endDateNs = BigInt(projectData.endDate.getTime() * 1000000);
      const budgetBigInt = BigInt(projectData.budget);
      
      return actor.createProject(
        projectData.name,
        projectData.description,
        orderDateNs,
        budgetBigInt,
        projectData.currency,
        startDateNs,
        endDateNs
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['dailyCost'] });
      queryClient.invalidateQueries({ queryKey: ['canCreateProject'] });
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      toast.success(t('common.projectCreated'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.projectCreateError')}: ${error.message}`);
    },
  });
}

export interface UpdateProjectData extends CreateProjectData {
  projectId: string;
}

export function useUpdateProject() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (projectData: UpdateProjectData) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      
      const orderDateNs = BigInt(projectData.orderDate.getTime() * 1000000);
      const startDateNs = BigInt(projectData.startDate.getTime() * 1000000);
      const endDateNs = BigInt(projectData.endDate.getTime() * 1000000);
      const budgetBigInt = BigInt(projectData.budget);
      
      return actor.updateProject(
        projectData.projectId,
        projectData.name,
        projectData.description,
        orderDateNs,
        budgetBigInt,
        projectData.currency,
        startDateNs,
        endDateNs
      );
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectStats', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectDashboardKPI', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectCollaboratorsWithNames', projectId] });
      queryClient.invalidateQueries({ queryKey: ['userRole', projectId] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      toast.success(t('common.projectUpdated'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.projectUpdateError')}: ${error.message}`);
    },
  });
}

export function useDeleteProject() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async (projectId: string) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.deleteProject(projectId);
    },
    onSuccess: (_, projectId) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.removeQueries({ queryKey: ['project', projectId] });
      queryClient.removeQueries({ queryKey: ['projectGroups', projectId] });
      queryClient.removeQueries({ queryKey: ['projectStats', projectId] });
      queryClient.removeQueries({ queryKey: ['projectDashboardKPI', projectId] });
      queryClient.removeQueries({ queryKey: ['projectCollaborators', projectId] });
      queryClient.removeQueries({ queryKey: ['projectCollaboratorsWithNames', projectId] });
      queryClient.removeQueries({ queryKey: ['userRole', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectInvites'] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['dailyCost'] });
      queryClient.invalidateQueries({ queryKey: ['canCreateProject'] });
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      toast.success(t('common.projectDeleted'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.projectDeleteError')}: ${error.message}`);
    },
  });
}

export function useAddCollaborator() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async ({ projectId, collaborator, role }: { projectId: string; collaborator: Principal; role: InviteRole }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      
      if (role === 'collaborator') {
        return actor.addCollaborator(projectId, collaborator);
      } else {
        throw new Error('Beobachter-Rolle wird vom Backend noch nicht unterstützt');
      }
    },
    onSuccess: (_, { projectId, role }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectCollaborators', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectCollaboratorsWithNames', projectId] });
      queryClient.invalidateQueries({ queryKey: ['userRole', projectId] });
      const roleText = role === 'collaborator' ? t('common.collaborator') : t('common.observer');
      toast.success(`${roleText} ${t('common.addedSuccessfully')}`);
    },
    onError: (error: Error) => {
      toast.error(`${t('common.addError')}: ${error.message}`);
    },
  });
}

export function useRemoveCollaborator() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async ({ projectId, collaborator, role }: { projectId: string; collaborator: Principal; role: InviteRole }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      
      if (role === 'collaborator') {
        return actor.removeCollaborator(projectId, collaborator);
      } else {
        throw new Error('Beobachter-Rolle wird vom Backend noch nicht unterstützt');
      }
    },
    onSuccess: (_, { projectId, role }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectCollaborators', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectCollaboratorsWithNames', projectId] });
      queryClient.invalidateQueries({ queryKey: ['userRole', projectId] });
      const roleText = role === 'collaborator' ? t('common.collaborator') : t('common.observer');
      toast.success(`${roleText} ${t('common.removedSuccessfully')}`);
    },
    onError: (error: Error) => {
      toast.error(`${t('common.removeError')}: ${error.message}`);
    },
  });
}

export function useAddTask() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async ({ projectId, task }: { projectId: string; task: Task }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.addTask(projectId, task);
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectGroups', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectStats', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectDashboardKPI', projectId] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      toast.success(t('common.taskAdded'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.taskAddError')}: ${error.message}`);
    },
  });
}

export function useUpdateTask() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async ({ projectId, taskId, task }: { projectId: string; taskId: string; task: Task }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.updateTask(projectId, taskId, task);
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectGroups', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectStats', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectDashboardKPI', projectId] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      toast.success(t('common.taskUpdated'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.taskUpdateError')}: ${error.message}`);
    },
  });
}

export function useDeleteTask() {
  const { actor, isFetching: actorFetching } = useActor();
  const { isInitializing } = useInternetIdentity();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const isActorReady = !!actor && !actorFetching && !isInitializing;

  return useMutation({
    mutationFn: async ({ projectId, taskId }: { projectId: string; taskId: string }) => {
      if (!actor || !isActorReady) throw new Error('Actor nicht verfügbar');
      return actor.deleteTask(projectId, taskId);
    },
    onSuccess: (_, { projectId }) => {
      queryClient.invalidateQueries({ queryKey: ['userProjects'] });
      queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectGroups', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectStats', projectId] });
      queryClient.invalidateQueries({ queryKey: ['projectDashboardKPI', projectId] });
      queryClient.invalidateQueries({ queryKey: ['timeBalance'] });
      queryClient.invalidateQueries({ queryKey: ['timeCreditEndDate'] });
      toast.success(t('common.taskDeleted'));
    },
    onError: (error: Error) => {
      toast.error(`${t('common.taskDeleteError')}: ${error.message}`);
    },
  });
}
