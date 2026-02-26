export const idlFactory = ({ IDL }) => {
  const DependencyType = IDL.Variant({
    'finishToStart' : IDL.Null,
    'startToStart' : IDL.Null,
    'finishToFinish' : IDL.Null,
  });
  const TaskType = IDL.Variant({
    'task' : IDL.Null,
    'group' : IDL.Null,
    'milestone' : IDL.Null,
  });
  const Task = IDL.Record({
    'id' : IDL.Text,
    'duration' : IDL.Int,
    'dependencyType' : IDL.Opt(DependencyType),
    'endDate' : IDL.Int,
    'resources' : IDL.Vec(IDL.Text),
    'name' : IDL.Text,
    'milestoneStatus' : IDL.Opt(IDL.Bool),
    'taskType' : TaskType,
    'progress' : IDL.Nat,
    'bufferDays' : IDL.Nat,
    'parentId' : IDL.Opt(IDL.Text),
    'startDate' : IDL.Int,
    'predecessorId' : IDL.Opt(IDL.Text),
  });
  const UserRole = IDL.Variant({
    'admin' : IDL.Null,
    'user' : IDL.Null,
    'guest' : IDL.Null,
  });
  const Currency = IDL.Variant({
    'chf' : IDL.Null,
    'eur' : IDL.Null,
    'gbp' : IDL.Null,
    'usd' : IDL.Null,
  });
  const PaymentTransaction = IDL.Record({
    'projectDurationDays' : IDL.Nat,
    'ledgerTransactionHash' : IDL.Text,
    'projectId' : IDL.Text,
    'paymentDate' : IDL.Int,
    'payer' : IDL.Principal,
    'transactionStatus' : IDL.Text,
    'icpAmount' : IDL.Float64,
    'transactionId' : IDL.Text,
  });
  const Project = IDL.Record({
    'id' : IDL.Text,
    'tasks' : IDL.Vec(Task),
    'paymentStatus' : IDL.Bool,
    'endDate' : IDL.Int,
    'owner' : IDL.Principal,
    'paymentTransactionId' : IDL.Opt(IDL.Text),
    'name' : IDL.Text,
    'description' : IDL.Text,
    'orderDate' : IDL.Int,
    'collaborators' : IDL.Vec(IDL.Principal),
    'currency' : Currency,
    'paymentDate' : IDL.Opt(IDL.Int),
    'budget' : IDL.Int,
    'paidIcpAmount' : IDL.Float64,
    'startDate' : IDL.Int,
  });
  const Time = IDL.Int;
  const RSVP = IDL.Record({
    'name' : IDL.Text,
    'inviteCode' : IDL.Text,
    'timestamp' : Time,
    'attending' : IDL.Bool,
  });
  const AppVersion = IDL.Record({
    'version' : IDL.Text,
    'releaseDate' : IDL.Int,
  });
  const UserProfile = IDL.Record({
    'paymentHistory' : IDL.Vec(PaymentTransaction),
    'name' : IDL.Text,
    'activeProjects' : IDL.Nat,
    'hasReceivedWelcomeCredit' : IDL.Bool,
    'language' : IDL.Text,
    'timeBalance' : IDL.Nat,
    'lastBalanceUpdate' : IDL.Int,
    'hasReceivedLowBalanceNotification' : IDL.Bool,
  });
  const FileReference = IDL.Record({ 'hash' : IDL.Text, 'path' : IDL.Text });
  const InviteCode = IDL.Record({
    'created' : Time,
    'code' : IDL.Text,
    'used' : IDL.Bool,
  });
  const PaymentConfig = IDL.Record({
    'icpPerDay' : IDL.Float64,
    'recipientWallet' : IDL.Text,
    'validationParams' : IDL.Text,
  });
  const DashboardKPI = IDL.Record({
    'totalTasks' : IDL.Nat,
    'totalEntries' : IDL.Nat,
    'completedTasks' : IDL.Nat,
    'openMilestones' : IDL.Nat,
    'completedMilestones' : IDL.Nat,
    'openTasks' : IDL.Nat,
    'projectProgress' : IDL.Nat,
    'totalMilestones' : IDL.Nat,
    'totalGroups' : IDL.Nat,
  });
  const ProjectInvite = IDL.Record({
    'created' : Time,
    'code' : IDL.Text,
    'used' : IDL.Bool,
    'projectId' : IDL.Text,
  });
  const ProjectStats = IDL.Record({
    'totalEntries' : IDL.Nat,
    'completedMilestoneCount' : IDL.Nat,
    'completedTaskCount' : IDL.Nat,
    'taskCount' : IDL.Nat,
    'groupCount' : IDL.Nat,
    'milestoneCount' : IDL.Nat,
  });
  const TimeCreditEntry = IDL.Record({
    'userName' : IDL.Text,
    'date' : IDL.Int,
    'description' : IDL.Text,
    'amount' : IDL.Nat,
    'isWelcomeCredit' : IDL.Bool,
  });
  const http_header = IDL.Record({ 'value' : IDL.Text, 'name' : IDL.Text });
  const http_request_result = IDL.Record({
    'status' : IDL.Nat,
    'body' : IDL.Vec(IDL.Nat8),
    'headers' : IDL.Vec(http_header),
  });
  const TransformationInput = IDL.Record({
    'context' : IDL.Vec(IDL.Nat8),
    'response' : http_request_result,
  });
  const TransformationOutput = IDL.Record({
    'status' : IDL.Nat,
    'body' : IDL.Vec(IDL.Nat8),
    'headers' : IDL.Vec(http_header),
  });
  return IDL.Service({
    'acceptProjectInvite' : IDL.Func([IDL.Text], [IDL.Text], []),
    'addCollaborator' : IDL.Func([IDL.Text, IDL.Principal], [], []),
    'addTask' : IDL.Func([IDL.Text, Task], [], []),
    'assignCallerUserRole' : IDL.Func([IDL.Principal, UserRole], [], []),
    'canCreateProject' : IDL.Func([], [IDL.Bool], ['query']),
    'createProject' : IDL.Func(
        [IDL.Text, IDL.Text, IDL.Int, IDL.Int, Currency, IDL.Int, IDL.Int],
        [IDL.Text],
        [],
      ),
    'deleteProject' : IDL.Func([IDL.Text], [], []),
    'deleteTask' : IDL.Func([IDL.Text, IDL.Text], [], []),
    'dropFileReference' : IDL.Func([IDL.Text], [], []),
    'generateInviteCode' : IDL.Func([], [IDL.Text], []),
    'generateProjectInvite' : IDL.Func([IDL.Text], [IDL.Text], []),
    'getActiveProjects' : IDL.Func([], [IDL.Nat], ['query']),
    'getAllPaymentTransactions' : IDL.Func(
        [],
        [IDL.Vec(PaymentTransaction)],
        ['query'],
      ),
    'getAllProjects' : IDL.Func([], [IDL.Vec(Project)], ['query']),
    'getAllRSVPs' : IDL.Func([], [IDL.Vec(RSVP)], ['query']),
    'getAppVersion' : IDL.Func([], [IDL.Opt(AppVersion)], ['query']),
    'getCallerUserProfile' : IDL.Func([], [IDL.Opt(UserProfile)], ['query']),
    'getCallerUserRole' : IDL.Func([], [UserRole], ['query']),
    'getDailyCost' : IDL.Func([], [IDL.Float64], ['query']),
    'getExactTimeCreditEndDate' : IDL.Func([], [IDL.Int], ['query']),
    'getFileReference' : IDL.Func([IDL.Text], [FileReference], ['query']),
    'getIcpToUsdRate' : IDL.Func([], [IDL.Text], []),
    'getInviteCodes' : IDL.Func([], [IDL.Vec(InviteCode)], ['query']),
    'getPaidProjects' : IDL.Func([], [IDL.Vec(Project)], ['query']),
    'getPaymentConfig' : IDL.Func([], [PaymentConfig], ['query']),
    'getPaymentTransaction' : IDL.Func(
        [IDL.Text],
        [IDL.Opt(PaymentTransaction)],
        ['query'],
      ),
    'getProject' : IDL.Func([IDL.Text], [IDL.Opt(Project)], ['query']),
    'getProjectCollaborators' : IDL.Func(
        [IDL.Text],
        [IDL.Vec(IDL.Principal)],
        ['query'],
      ),
    'getProjectCollaboratorsWithNames' : IDL.Func(
        [IDL.Text],
        [IDL.Vec(IDL.Tuple(IDL.Principal, IDL.Text))],
        ['query'],
      ),
    'getProjectDashboardKPI' : IDL.Func([IDL.Text], [DashboardKPI], ['query']),
    'getProjectGroups' : IDL.Func([IDL.Text], [IDL.Vec(Task)], ['query']),
    'getProjectInvites' : IDL.Func([], [IDL.Vec(ProjectInvite)], ['query']),
    'getProjectStats' : IDL.Func([IDL.Text], [ProjectStats], ['query']),
    'getTimeBalance' : IDL.Func([], [IDL.Nat], ['query']),
    'getTimeCreditEndDate' : IDL.Func([], [IDL.Int], ['query']),
    'getTimeCreditEndDateForDays' : IDL.Func([IDL.Nat], [IDL.Int], ['query']),
    'getTimeCreditHistory' : IDL.Func(
        [],
        [IDL.Vec(TimeCreditEntry)],
        ['query'],
      ),
    'getTotalCostForDays' : IDL.Func([IDL.Nat], [IDL.Float64], ['query']),
    'getUserPaymentHistory' : IDL.Func(
        [],
        [IDL.Vec(PaymentTransaction)],
        ['query'],
      ),
    'getUserProfile' : IDL.Func(
        [IDL.Principal],
        [IDL.Opt(UserProfile)],
        ['query'],
      ),
    'getUserProjects' : IDL.Func([], [IDL.Vec(Project)], ['query']),
    'initializeAccessControl' : IDL.Func([], [], []),
    'isCallerAdmin' : IDL.Func([], [IDL.Bool], ['query']),
    'listFileReferences' : IDL.Func([], [IDL.Vec(FileReference)], ['query']),
    'markLowBalanceNotificationAsShown' : IDL.Func([], [], []),
    'markWelcomeCreditNotificationAsShown' : IDL.Func([], [], []),
    'recordPaymentTransaction' : IDL.Func(
        [IDL.Text, IDL.Text, IDL.Float64, IDL.Nat, IDL.Int, IDL.Text, IDL.Text],
        [],
        [],
      ),
    'registerFileReference' : IDL.Func([IDL.Text, IDL.Text], [], []),
    'removeCollaborator' : IDL.Func([IDL.Text, IDL.Principal], [], []),
    'saveCallerUserProfile' : IDL.Func([UserProfile], [], []),
    'shouldShowLowBalanceNotification' : IDL.Func([], [IDL.Bool], ['query']),
    'shouldShowWelcomeCreditNotification' : IDL.Func([], [IDL.Bool], ['query']),
    'submitRSVP' : IDL.Func([IDL.Text, IDL.Bool, IDL.Text], [], []),
    'transform' : IDL.Func(
        [TransformationInput],
        [TransformationOutput],
        ['query'],
      ),
    'updateAppVersion' : IDL.Func([IDL.Text, IDL.Int], [], []),
    'updatePaymentConfig' : IDL.Func([IDL.Float64, IDL.Text, IDL.Text], [], []),
    'updateProject' : IDL.Func(
        [
          IDL.Text,
          IDL.Text,
          IDL.Text,
          IDL.Int,
          IDL.Int,
          Currency,
          IDL.Int,
          IDL.Int,
        ],
        [],
        [],
      ),
    'updateProjectPaymentStatus' : IDL.Func(
        [IDL.Text, IDL.Float64, IDL.Text, IDL.Int],
        [],
        [],
      ),
    'updateTask' : IDL.Func([IDL.Text, IDL.Text, Task], [], []),
    'updateTimeBalance' : IDL.Func([IDL.Nat], [], []),
  });
};
export const init = ({ IDL }) => { return []; };
