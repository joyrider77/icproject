import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface Translation {
    de: string;
    en: string;
    fr: string;
}
export type Time = bigint;
export interface TimeCreditEntry {
    userName: string;
    date: bigint;
    description: string;
    amount: bigint;
    isWelcomeCredit: boolean;
}
export interface Task {
    id: string;
    duration: bigint;
    dependencyType?: DependencyType;
    endDate: bigint;
    resources: Array<string>;
    name: string;
    milestoneStatus?: boolean;
    taskType: TaskType;
    progress: bigint;
    bufferDays: bigint;
    parentId?: string;
    startDate: bigint;
    predecessorId?: string;
}
export interface ProjectStats {
    totalEntries: bigint;
    completedMilestoneCount: bigint;
    completedTaskCount: bigint;
    taskCount: bigint;
    groupCount: bigint;
    milestoneCount: bigint;
}
export interface PaymentTransaction {
    projectDurationDays: bigint;
    ledgerTransactionHash: string;
    projectId: string;
    paymentDate: bigint;
    payer: Principal;
    transactionStatus: string;
    icpAmount: number;
    transactionId: string;
}
export interface http_header {
    value: string;
    name: string;
}
export interface http_request_result {
    status: bigint;
    body: Uint8Array;
    headers: Array<http_header>;
}
export interface RSVP {
    name: string;
    inviteCode: string;
    timestamp: Time;
    attending: boolean;
}
export interface InviteCode {
    created: Time;
    code: string;
    used: boolean;
}
export interface DashboardKPI {
    totalTasks: bigint;
    totalEntries: bigint;
    completedTasks: bigint;
    openMilestones: bigint;
    completedMilestones: bigint;
    openTasks: bigint;
    projectProgress: bigint;
    totalMilestones: bigint;
    totalGroups: bigint;
}
export interface AppVersion {
    version: string;
    releaseDate: bigint;
}
export interface TransformationInput {
    context: Uint8Array;
    response: http_request_result;
}
export interface AdminDescription {
    paymentConfigDescription: Translation;
    recipientWalletDescription: Translation;
}
export interface ProjectInvite {
    created: Time;
    code: string;
    used: boolean;
    projectId: string;
}
export interface Project {
    id: string;
    tasks: Array<Task>;
    paymentStatus: boolean;
    endDate: bigint;
    owner: Principal;
    paymentTransactionId?: string;
    name: string;
    description: string;
    orderDate: bigint;
    collaborators: Array<Principal>;
    currency: Currency;
    paymentDate?: bigint;
    budget: bigint;
    paidIcpAmount: number;
    startDate: bigint;
}
export interface UserProfile {
    paymentHistory: Array<PaymentTransaction>;
    name: string;
    hasReceivedWelcomeCredit: boolean;
    language: string;
    timeBalance: bigint;
    lastBalanceUpdate: bigint;
    hasReceivedLowBalanceNotification: boolean;
}
export interface PaymentConfig {
    icpPerDay: number;
    recipientWallet: string;
    validationParams: string;
}
export enum Currency {
    chf = "chf",
    eur = "eur",
    gbp = "gbp",
    usd = "usd"
}
export enum DependencyType {
    finishToStart = "finishToStart",
    startToStart = "startToStart",
    finishToFinish = "finishToFinish"
}
export enum TaskType {
    task = "task",
    group = "group",
    milestone = "milestone"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    acceptProjectInvite(code: string): Promise<string>;
    addCollaborator(projectId: string, collaborator: Principal): Promise<void>;
    addTask(projectId: string, task: Task): Promise<void>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    canCreateProject(): Promise<boolean>;
    createProject(name: string, description: string, orderDate: bigint, budget: bigint, currency: Currency, startDate: bigint, endDate: bigint): Promise<string>;
    deleteProject(projectId: string): Promise<void>;
    deleteTask(projectId: string, taskId: string): Promise<void>;
    generateInviteCode(): Promise<string>;
    generateProjectInvite(projectId: string): Promise<string>;
    getAdminDescriptions(): Promise<AdminDescription>;
    getAllPaymentTransactions(): Promise<Array<PaymentTransaction>>;
    getAllProjects(): Promise<Array<Project>>;
    getAllRSVPs(): Promise<Array<RSVP>>;
    getAppVersion(): Promise<AppVersion | null>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getDailyCost(): Promise<number>;
    getExactTimeCreditEndDate(): Promise<bigint>;
    getIcpToUsdRate(): Promise<string>;
    getInviteCodes(): Promise<Array<InviteCode>>;
    getPaidProjects(): Promise<Array<Project>>;
    getPaymentConfig(): Promise<PaymentConfig>;
    getPaymentTransaction(transactionId: string): Promise<PaymentTransaction | null>;
    getProject(projectId: string): Promise<Project | null>;
    getProjectCollaborators(projectId: string): Promise<Array<Principal>>;
    getProjectCollaboratorsWithNames(projectId: string): Promise<Array<[Principal, string]>>;
    getProjectDashboardKPI(projectId: string): Promise<DashboardKPI>;
    getProjectGroups(projectId: string): Promise<Array<Task>>;
    getProjectInvites(): Promise<Array<ProjectInvite>>;
    getProjectStats(projectId: string): Promise<ProjectStats>;
    getTimeBalance(): Promise<bigint>;
    getTimeCreditEndDate(): Promise<bigint>;
    getTimeCreditEndDateForDays(days: bigint): Promise<bigint>;
    getTimeCreditHistory(): Promise<Array<TimeCreditEntry>>;
    getTotalCostForDays(days: bigint): Promise<number>;
    getUserPaymentHistory(): Promise<Array<PaymentTransaction>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    getUserProjects(): Promise<Array<Project>>;
    initializeAccessControl(): Promise<void>;
    isCallerAdmin(): Promise<boolean>;
    markLowBalanceNotificationAsShown(): Promise<void>;
    markWelcomeCreditNotificationAsShown(): Promise<void>;
    recordPaymentTransaction(transactionId: string, projectId: string, icpAmount: number, projectDurationDays: bigint, paymentDate: bigint, transactionStatus: string, ledgerTransactionHash: string): Promise<void>;
    removeCollaborator(projectId: string, collaborator: Principal): Promise<void>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    shouldShowLowBalanceNotification(): Promise<boolean>;
    shouldShowWelcomeCreditNotification(): Promise<boolean>;
    submitRSVP(name: string, attending: boolean, inviteCode: string): Promise<void>;
    transform(input: TransformationInput): Promise<TransformationOutput>;
    updateAppVersion(version: string, releaseDate: bigint): Promise<void>;
    updatePaymentConfig(icpPerDay: number, recipientWallet: string, validationParams: string): Promise<void>;
    updateProject(projectId: string, name: string, description: string, orderDate: bigint, budget: bigint, currency: Currency, startDate: bigint, endDate: bigint): Promise<void>;
    updateProjectPaymentStatus(projectId: string, paidIcpAmount: number, paymentTransactionId: string, paymentDate: bigint): Promise<void>;
    updateTask(projectId: string, taskId: string, updatedTask: Task): Promise<void>;
    updateTimeBalance(newBalance: bigint): Promise<void>;
}