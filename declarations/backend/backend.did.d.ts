import type { Principal } from '@dfinity/principal';
import type { ActorMethod } from '@dfinity/agent';
import type { IDL } from '@dfinity/candid';

export interface AppVersion { 'version' : string, 'releaseDate' : bigint }
export type Currency = { 'chf' : null } |
  { 'eur' : null } |
  { 'gbp' : null } |
  { 'usd' : null };
export interface DashboardKPI {
  'totalTasks' : bigint,
  'totalEntries' : bigint,
  'completedTasks' : bigint,
  'openMilestones' : bigint,
  'completedMilestones' : bigint,
  'openTasks' : bigint,
  'projectProgress' : bigint,
  'totalMilestones' : bigint,
  'totalGroups' : bigint,
}
export type DependencyType = { 'finishToStart' : null } |
  { 'startToStart' : null } |
  { 'finishToFinish' : null };
export interface FileReference { 'hash' : string, 'path' : string }
export interface InviteCode {
  'created' : Time,
  'code' : string,
  'used' : boolean,
}
export interface PaymentConfig {
  'icpPerDay' : number,
  'recipientWallet' : string,
  'validationParams' : string,
}
export interface PaymentTransaction {
  'projectDurationDays' : bigint,
  'ledgerTransactionHash' : string,
  'projectId' : string,
  'paymentDate' : bigint,
  'payer' : Principal,
  'transactionStatus' : string,
  'icpAmount' : number,
  'transactionId' : string,
}
export interface Project {
  'id' : string,
  'tasks' : Array<Task>,
  'paymentStatus' : boolean,
  'endDate' : bigint,
  'owner' : Principal,
  'paymentTransactionId' : [] | [string],
  'name' : string,
  'description' : string,
  'orderDate' : bigint,
  'collaborators' : Array<Principal>,
  'currency' : Currency,
  'paymentDate' : [] | [bigint],
  'budget' : bigint,
  'paidIcpAmount' : number,
  'startDate' : bigint,
}
export interface ProjectInvite {
  'created' : Time,
  'code' : string,
  'used' : boolean,
  'projectId' : string,
}
export interface ProjectStats {
  'totalEntries' : bigint,
  'completedMilestoneCount' : bigint,
  'completedTaskCount' : bigint,
  'taskCount' : bigint,
  'groupCount' : bigint,
  'milestoneCount' : bigint,
}
export interface RSVP {
  'name' : string,
  'inviteCode' : string,
  'timestamp' : Time,
  'attending' : boolean,
}
export interface Task {
  'id' : string,
  'duration' : bigint,
  'dependencyType' : [] | [DependencyType],
  'endDate' : bigint,
  'resources' : Array<string>,
  'name' : string,
  'milestoneStatus' : [] | [boolean],
  'taskType' : TaskType,
  'progress' : bigint,
  'bufferDays' : bigint,
  'parentId' : [] | [string],
  'startDate' : bigint,
  'predecessorId' : [] | [string],
}
export type TaskType = { 'task' : null } |
  { 'group' : null } |
  { 'milestone' : null };
export type Time = bigint;
export interface TimeCreditEntry {
  'userName' : string,
  'date' : bigint,
  'description' : string,
  'amount' : bigint,
  'isWelcomeCredit' : boolean,
}
export interface TransformationInput {
  'context' : Uint8Array | number[],
  'response' : http_request_result,
}
export interface TransformationOutput {
  'status' : bigint,
  'body' : Uint8Array | number[],
  'headers' : Array<http_header>,
}
export interface UserProfile {
  'paymentHistory' : Array<PaymentTransaction>,
  'name' : string,
  'activeProjects' : bigint,
  'hasReceivedWelcomeCredit' : boolean,
  'language' : string,
  'timeBalance' : bigint,
  'lastBalanceUpdate' : bigint,
  'hasReceivedLowBalanceNotification' : boolean,
}
export type UserRole = { 'admin' : null } |
  { 'user' : null } |
  { 'guest' : null };
export interface http_header { 'value' : string, 'name' : string }
export interface http_request_result {
  'status' : bigint,
  'body' : Uint8Array | number[],
  'headers' : Array<http_header>,
}
export interface _SERVICE {
  'acceptProjectInvite' : ActorMethod<[string], string>,
  'addCollaborator' : ActorMethod<[string, Principal], undefined>,
  'addTask' : ActorMethod<[string, Task], undefined>,
  'assignCallerUserRole' : ActorMethod<[Principal, UserRole], undefined>,
  'canCreateProject' : ActorMethod<[], boolean>,
  'createProject' : ActorMethod<
    [string, string, bigint, bigint, Currency, bigint, bigint],
    string
  >,
  'deleteProject' : ActorMethod<[string], undefined>,
  'deleteTask' : ActorMethod<[string, string], undefined>,
  'dropFileReference' : ActorMethod<[string], undefined>,
  'generateInviteCode' : ActorMethod<[], string>,
  'generateProjectInvite' : ActorMethod<[string], string>,
  'getActiveProjects' : ActorMethod<[], bigint>,
  'getAllPaymentTransactions' : ActorMethod<[], Array<PaymentTransaction>>,
  'getAllProjects' : ActorMethod<[], Array<Project>>,
  'getAllRSVPs' : ActorMethod<[], Array<RSVP>>,
  'getAppVersion' : ActorMethod<[], [] | [AppVersion]>,
  'getCallerUserProfile' : ActorMethod<[], [] | [UserProfile]>,
  'getCallerUserRole' : ActorMethod<[], UserRole>,
  'getDailyCost' : ActorMethod<[], number>,
  'getExactTimeCreditEndDate' : ActorMethod<[], bigint>,
  'getFileReference' : ActorMethod<[string], FileReference>,
  'getIcpToUsdRate' : ActorMethod<[], string>,
  'getInviteCodes' : ActorMethod<[], Array<InviteCode>>,
  'getPaidProjects' : ActorMethod<[], Array<Project>>,
  'getPaymentConfig' : ActorMethod<[], PaymentConfig>,
  'getPaymentTransaction' : ActorMethod<[string], [] | [PaymentTransaction]>,
  'getProject' : ActorMethod<[string], [] | [Project]>,
  'getProjectCollaborators' : ActorMethod<[string], Array<Principal>>,
  'getProjectCollaboratorsWithNames' : ActorMethod<
    [string],
    Array<[Principal, string]>
  >,
  'getProjectDashboardKPI' : ActorMethod<[string], DashboardKPI>,
  'getProjectGroups' : ActorMethod<[string], Array<Task>>,
  'getProjectInvites' : ActorMethod<[], Array<ProjectInvite>>,
  'getProjectStats' : ActorMethod<[string], ProjectStats>,
  'getTimeBalance' : ActorMethod<[], bigint>,
  'getTimeCreditEndDate' : ActorMethod<[], bigint>,
  'getTimeCreditEndDateForDays' : ActorMethod<[bigint], bigint>,
  'getTimeCreditHistory' : ActorMethod<[], Array<TimeCreditEntry>>,
  'getTotalCostForDays' : ActorMethod<[bigint], number>,
  'getUserPaymentHistory' : ActorMethod<[], Array<PaymentTransaction>>,
  'getUserProfile' : ActorMethod<[Principal], [] | [UserProfile]>,
  'getUserProjects' : ActorMethod<[], Array<Project>>,
  'initializeAccessControl' : ActorMethod<[], undefined>,
  'isCallerAdmin' : ActorMethod<[], boolean>,
  'listFileReferences' : ActorMethod<[], Array<FileReference>>,
  'markLowBalanceNotificationAsShown' : ActorMethod<[], undefined>,
  'markWelcomeCreditNotificationAsShown' : ActorMethod<[], undefined>,
  'recordPaymentTransaction' : ActorMethod<
    [string, string, number, bigint, bigint, string, string],
    undefined
  >,
  'registerFileReference' : ActorMethod<[string, string], undefined>,
  'removeCollaborator' : ActorMethod<[string, Principal], undefined>,
  'saveCallerUserProfile' : ActorMethod<[UserProfile], undefined>,
  'shouldShowLowBalanceNotification' : ActorMethod<[], boolean>,
  'shouldShowWelcomeCreditNotification' : ActorMethod<[], boolean>,
  'submitRSVP' : ActorMethod<[string, boolean, string], undefined>,
  'transform' : ActorMethod<[TransformationInput], TransformationOutput>,
  'updateAppVersion' : ActorMethod<[string, bigint], undefined>,
  'updatePaymentConfig' : ActorMethod<[number, string, string], undefined>,
  'updateProject' : ActorMethod<
    [string, string, string, bigint, bigint, Currency, bigint, bigint],
    undefined
  >,
  'updateProjectPaymentStatus' : ActorMethod<
    [string, number, string, bigint],
    undefined
  >,
  'updateTask' : ActorMethod<[string, string, Task], undefined>,
  'updateTimeBalance' : ActorMethod<[bigint], undefined>,
}
export declare const idlFactory: IDL.InterfaceFactory;
export declare const init: (args: { IDL: typeof IDL }) => IDL.Type[];
