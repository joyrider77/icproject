import AccessControl "authorization/access-control";
import OrderedMap "mo:base/OrderedMap";
import Principal "mo:base/Principal";
import Iter "mo:base/Iter";
import Debug "mo:base/Debug";
import Time "mo:base/Time";
import Text "mo:base/Text";
import Int "mo:base/Int";
import List "mo:base/List";
import InviteLinksModule "invite-links/invite-links-module";
import Random "mo:base/Random";
import OutCall "http-outcalls/outcall";
import Float "mo:base/Float";

actor {
  let accessControlState = AccessControl.initState();

  public shared ({ caller }) func initializeAccessControl() : async () {
    AccessControl.initialize(accessControlState, caller);
  };

  public query ({ caller }) func getCallerUserRole() : async AccessControl.UserRole {
    AccessControl.getUserRole(accessControlState, caller);
  };

  public shared ({ caller }) func assignCallerUserRole(user : Principal, role : AccessControl.UserRole) : async () {
    AccessControl.assignRole(accessControlState, caller, user, role);
  };

  public query ({ caller }) func isCallerAdmin() : async Bool {
    AccessControl.isAdmin(accessControlState, caller);
  };

  public type UserProfile = {
    name : Text;
    language : Text;
    paymentHistory : [PaymentTransaction];
    timeBalance : Int;
    lastBalanceUpdate : Int;
    hasReceivedWelcomeCredit : Bool;
    hasReceivedLowBalanceNotification : Bool;
  };

  transient let principalMap = OrderedMap.Make<Principal>(Principal.compare);
  var userProfiles = principalMap.empty<UserProfile>();

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    principalMap.get(userProfiles, caller);
  };

  public query func getUserProfile(user : Principal) : async ?UserProfile {
    principalMap.get(userProfiles, user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    userProfiles := principalMap.put(userProfiles, caller, profile);
  };

  public type TaskType = {
    #task;
    #group;
    #milestone;
  };

  public type DependencyType = {
    #finishToStart;
    #startToStart;
    #finishToFinish;
  };

  public type Currency = {
    #eur;
    #usd;
    #chf;
    #gbp;
  };

  public type Task = {
    id : Text;
    name : Text;
    taskType : TaskType;
    duration : Int;
    startDate : Int;
    endDate : Int;
    resources : [Text];
    parentId : ?Text;
    progress : Nat;
    milestoneStatus : ?Bool;
    predecessorId : ?Text;
    dependencyType : ?DependencyType;
    bufferDays : Nat;
  };

  public type Project = {
    id : Text;
    name : Text;
    description : Text;
    orderDate : Int;
    budget : Int;
    currency : Currency;
    startDate : Int;
    endDate : Int;
    owner : Principal;
    collaborators : [Principal];
    tasks : [Task];
    paymentStatus : Bool;
    paidIcpAmount : Float;
    paymentTransactionId : ?Text;
    paymentDate : ?Int;
  };

  public type ProjectStats = {
    taskCount : Nat;
    groupCount : Nat;
    milestoneCount : Nat;
    completedTaskCount : Nat;
    completedMilestoneCount : Nat;
    totalEntries : Nat;
  };

  public type DashboardKPI = {
    totalTasks : Nat;
    completedTasks : Nat;
    openTasks : Nat;
    totalMilestones : Nat;
    completedMilestones : Nat;
    openMilestones : Nat;
    projectProgress : Nat;
    totalGroups : Nat;
    totalEntries : Nat;
  };

  public type PaymentTransaction = {
    transactionId : Text;
    payer : Principal;
    projectId : Text;
    icpAmount : Float;
    projectDurationDays : Nat;
    paymentDate : Int;
    transactionStatus : Text;
    ledgerTransactionHash : Text;
  };

  func generateId() : Text {
    Int.toText(Time.now());
  };

  func calculateGroupProgress(tasks : [Task], groupId : Text) : Nat {
    var totalProgress : Int = 0;
    var taskCount = 0;

    for (task in tasks.vals()) {
      switch (task.parentId) {
        case (?parent) {
          if (parent == groupId and (task.taskType == #task or task.taskType == #milestone)) {
            switch (task.taskType) {
              case (#task) {
                totalProgress += task.progress;
                taskCount += 1;
              };
              case (#milestone) {
                switch (task.milestoneStatus) {
                  case (?status) {
                    totalProgress += (if (status) 100 else 0);
                    taskCount += 1;
                  };
                  case (null) {};
                };
              };
              case (#group) {};
            };
          };
        };
        case (null) {};
      };
    };

    if (taskCount == 0) { return 0 };
    Int.abs(totalProgress / taskCount);
  };

  func calculateGroupDates(tasks : [Task], groupId : Text) : (Int, Int, Int) {
    var earliestStart : ?Int = null;
    var latestEnd : ?Int = null;

    for (task in tasks.vals()) {
      switch (task.parentId) {
        case (?parent) {
          if (parent == groupId and (task.taskType == #task or task.taskType == #milestone)) {
            switch (earliestStart) {
              case (null) { earliestStart := ?task.startDate };
              case (?current) {
                if (task.startDate < current) {
                  earliestStart := ?task.startDate;
                };
              };
            };
            switch (latestEnd) {
              case (null) { latestEnd := ?task.endDate };
              case (?current) {
                if (task.endDate > current) {
                  latestEnd := ?task.endDate;
                };
              };
            };
          };
        };
        case (null) {};
      };
    };

    switch (earliestStart, latestEnd) {
      case (?start, ?end) {
        let nanosecondsPerDay : Int = 86_400_000_000_000;
        let duration = ((end - start) / nanosecondsPerDay) + 1;
        (start, end, duration);
      };
      case (_, _) { (0, 0, 0) };
    };
  };

  func updateGroupProgressAndDates(tasks : [Task]) : [Task] {
    let taskList = List.fromArray(tasks);

    let updatedTasks = List.map<Task, Task>(
      taskList,
      func(task) {
        if (task.taskType == #group) {
          let progress = calculateGroupProgress(tasks, task.id);
          let (startDate, endDate, duration) = calculateGroupDates(tasks, task.id);
          {
            task with
            progress;
            startDate;
            endDate;
            duration;
          };
        } else {
          task;
        };
      },
    );

    List.toArray(updatedTasks);
  };

  func calculateProjectStats(tasks : [Task]) : ProjectStats {
    var taskCount = 0;
    var groupCount = 0;
    var milestoneCount = 0;
    var completedTaskCount = 0;
    var completedMilestoneCount = 0;

    for (task in tasks.vals()) {
      switch (task.taskType) {
        case (#task) {
          taskCount += 1;
          if (task.progress == 100) {
            completedTaskCount += 1;
          };
        };
        case (#group) { groupCount += 1 };
        case (#milestone) {
          milestoneCount += 1;
          switch (task.milestoneStatus) {
            case (?status) {
              if (status) { completedMilestoneCount += 1 };
            };
            case (null) {};
          };
        };
      };
    };

    {
      taskCount;
      groupCount;
      milestoneCount;
      completedTaskCount;
      completedMilestoneCount;
      totalEntries = taskCount + groupCount + milestoneCount;
    };
  };

  func updateTaskDatesWithDependencies(tasks : [Task]) : [Task] {
    let taskList = List.fromArray(tasks);

    let updatedTasks = List.map<Task, Task>(
      taskList,
      func(task) {
        switch (task.predecessorId, task.dependencyType) {
          case (?predecessorId, ?dependencyType) {
            let predecessor = List.find<Task>(
              taskList,
              func(t) { t.id == predecessorId },
            );

            switch (predecessor) {
              case (?predTask) {
                let bufferDays = task.bufferDays;
                let nanosecondsPerDay : Int = 86_400_000_000_000;
                let bufferInNanoseconds = Int.abs(bufferDays) * nanosecondsPerDay;

                switch (dependencyType) {
                  case (#finishToStart) {
                    let newStartDate = predTask.endDate + bufferInNanoseconds + nanosecondsPerDay;
                    {
                      task with
                      startDate = newStartDate;
                      endDate = newStartDate + (task.duration * nanosecondsPerDay);
                    };
                  };
                  case (#startToStart) {
                    let newStartDate = predTask.startDate + bufferInNanoseconds;
                    {
                      task with
                      startDate = newStartDate;
                      endDate = newStartDate + (task.duration * nanosecondsPerDay);
                    };
                  };
                  case (#finishToFinish) {
                    let newEndDate = predTask.endDate + bufferInNanoseconds;
                    {
                      task with
                      endDate = newEndDate;
                      startDate = newEndDate - (task.duration * nanosecondsPerDay);
                    };
                  };
                };
              };
              case (null) { task };
            };
          };
          case (_, _) { task };
        };
      },
    );

    List.toArray(updatedTasks);
  };

  func calculateDashboardKPI(tasks : [Task]) : DashboardKPI {
    var totalTasks = 0;
    var completedTasks = 0;
    var openTasks = 0;
    var totalMilestones = 0;
    var completedMilestones = 0;
    var openMilestones = 0;
    var totalGroups = 0;
    var totalProgress : Int = 0;
    var progressCount = 0;

    for (task in tasks.vals()) {
      switch (task.taskType) {
        case (#task) {
          totalTasks += 1;
          if (task.progress == 100) {
            completedTasks += 1;
          } else {
            openTasks += 1;
          };
          totalProgress += task.progress;
          progressCount += 1;
        };
        case (#group) { totalGroups += 1 };
        case (#milestone) {
          totalMilestones += 1;
          switch (task.milestoneStatus) {
            case (?status) {
              if (status) {
                completedMilestones += 1;
              } else {
                openMilestones += 1;
              };
              totalProgress += (if (status) 100 else 0);
              progressCount += 1;
            };
            case (null) { openMilestones += 1 };
          };
        };
      };
    };

    let projectProgress = if (progressCount == 0) { 0 } else {
      Int.abs(totalProgress / progressCount);
    };

    {
      totalTasks;
      completedTasks;
      openTasks;
      totalMilestones;
      completedMilestones;
      openMilestones;
      projectProgress;
      totalGroups;
      totalEntries = totalTasks + totalMilestones + totalGroups;
    };
  };

  transient let textMap = OrderedMap.Make<Text>(Text.compare);
  var projects = textMap.empty<Project>();

  public shared ({ caller }) func createProject(name : Text, description : Text, orderDate : Int, budget : Int, currency : Currency, startDate : Int, endDate : Int) : async Text {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Unauthorized: Only registered users can create projects");
    };

    if (endDate < startDate) {
      Debug.trap("Invalid date: End date must be after start date");
    };

    if (budget < 0) {
      Debug.trap("Invalid budget value: Budget must be a positive number");
    };

    let projectId = generateId();
    let newProject : Project = {
      id = projectId;
      name;
      description;
      orderDate;
      budget;
      currency;
      startDate;
      endDate;
      owner = caller;
      collaborators = [];
      tasks = [];
      paymentStatus = false;
      paidIcpAmount = 0.0;
      paymentTransactionId = null;
      paymentDate = null;
    };

    projects := textMap.put(projects, projectId, newProject);

    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        userProfiles := principalMap.put(userProfiles, caller, profile);
      };
      case (null) {
        let newProfile : UserProfile = {
          name = "";
          language = "de";
          paymentHistory = [];
          timeBalance = 0;
          lastBalanceUpdate = Time.now();
          hasReceivedWelcomeCredit = false;
          hasReceivedLowBalanceNotification = false;
        };
        userProfiles := principalMap.put(userProfiles, caller, newProfile);
      };
    };

    projectId;
  };

  public shared ({ caller }) func updateProject(projectId : Text, name : Text, description : Text, orderDate : Int, budget : Int, currency : Currency, startDate : Int, endDate : Int) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner or an administrator can update this project");
        };

        if (endDate < startDate) {
          Debug.trap("Invalid date: End date must be after start date");
        };

        if (budget < 0) {
          Debug.trap("Invalid budget value: Budget must be a positive number");
        };

        let updatedProject = {
          project with
          name;
          description;
          orderDate;
          budget;
          currency;
          startDate;
          endDate;
        };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public shared ({ caller }) func deleteProject(projectId : Text) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner or an administrator can delete this project");
        };
        projects := textMap.delete(projects, projectId);
      };
    };
  };

  public shared ({ caller }) func addTask(projectId : Text, task : Task) : async () {
    if (task.progress < 0 or task.progress > 100) {
      Debug.trap("Invalid progress value: Progress must be between 0 and 100");
    };

    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not isCollaborator(project, caller) and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner, a collaborator, or an administrator can add tasks");
        };

        switch (task.taskType) {
          case (#task) {
            switch (task.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Invalid group ID: The specified group does not exist");
                };
              };
              case (null) {};
            };
          };
          case (#milestone) {
            switch (task.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Invalid group ID: The specified group does not exist");
                };
              };
              case (null) {};
            };
          };
          case (#group) {
            if (task.parentId != null) {
              Debug.trap("Invalid assignment: Groups cannot have a parent group");
            };
          };
        };

        let updatedTasks = List.toArray(List.push(task, List.fromArray(project.tasks)));
        let finalTasks = updateGroupProgressAndDates(updatedTasks);
        let finalTasksWithDependencies = updateTaskDatesWithDependencies(finalTasks);
        let updatedProject = { project with tasks = finalTasksWithDependencies };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  func isValidGroupId(tasks : [Task], groupId : Text) : Bool {
    for (task in tasks.vals()) {
      if (task.id == groupId and task.taskType == #group) {
        return true;
      };
    };
    false;
  };

  public shared ({ caller }) func updateTask(projectId : Text, taskId : Text, updatedTask : Task) : async () {
    if (updatedTask.progress < 0 or updatedTask.progress > 100) {
      Debug.trap("Invalid progress value: Progress must be between 0 and 100");
    };

    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not isCollaborator(project, caller) and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner, a collaborator, or an administrator can update tasks");
        };

        switch (updatedTask.taskType) {
          case (#task) {
            switch (updatedTask.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Invalid group ID: The specified group does not exist");
                };
              };
              case (null) {};
            };
          };
          case (#milestone) {
            switch (updatedTask.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Invalid group ID: The specified group does not exist");
                };
              };
              case (null) {};
            };
          };
          case (#group) {
            if (updatedTask.parentId != null) {
              Debug.trap("Invalid assignment: Groups cannot have a parent group");
            };
          };
        };

        let taskList = List.fromArray(project.tasks);
        let updatedTaskList = List.map<Task, Task>(
          taskList,
          func(t) {
            if (t.id == taskId) { updatedTask } else { t };
          },
        );

        let finalTasks = updateGroupProgressAndDates(List.toArray(updatedTaskList));
        let finalTasksWithDependencies = updateTaskDatesWithDependencies(finalTasks);
        let updatedProject = { project with tasks = finalTasksWithDependencies };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public shared ({ caller }) func deleteTask(projectId : Text, taskId : Text) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not isCollaborator(project, caller) and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner, a collaborator, or an administrator can delete tasks");
        };

        let taskList = List.fromArray(project.tasks);
        let updatedTaskList = List.filter<Task>(
          taskList,
          func(t) { t.id != taskId },
        );

        let finalTasks = updateGroupProgressAndDates(List.toArray(updatedTaskList));
        let finalTasksWithDependencies = updateTaskDatesWithDependencies(finalTasks);
        let updatedProject = { project with tasks = finalTasksWithDependencies };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public shared ({ caller }) func addCollaborator(projectId : Text, collaborator : Principal) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner or an administrator can add collaborators");
        };

        if (isCollaborator(project, collaborator)) {
          Debug.trap("The user is already a collaborator of this project");
        };

        let updatedCollaborators = List.toArray(List.push(collaborator, List.fromArray(project.collaborators)));
        let updatedProject = { project with collaborators = updatedCollaborators };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public shared ({ caller }) func removeCollaborator(projectId : Text, collaborator : Principal) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner or an administrator can remove collaborators");
        };

        let collaboratorList = List.fromArray(project.collaborators);
        let updatedCollaboratorList = List.filter<Principal>(
          collaboratorList,
          func(c) { c != collaborator },
        );

        let updatedProject = { project with collaborators = List.toArray(updatedCollaboratorList) };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public query func getProjectCollaborators(projectId : Text) : async [Principal] {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        project.collaborators;
      };
    };
  };

  func isCollaborator(project : Project, user : Principal) : Bool {
    for (collaborator in project.collaborators.vals()) {
      if (collaborator == user) {
        return true;
      };
    };
    false;
  };

  public query ({ caller }) func getUserProjects() : async [Project] {
    var userProjects = List.fromArray<Project>([]);
    for ((_, project) in textMap.entries(projects)) {
      if (project.owner == caller or isCollaborator(project, caller)) {
        userProjects := List.push(project, userProjects);
      };
    };
    List.toArray(userProjects);
  };

  public query func getProject(projectId : Text) : async ?Project {
    textMap.get(projects, projectId);
  };

  public query func getAllProjects() : async [Project] {
    Iter.toArray(textMap.vals(projects));
  };

  public query func getProjectGroups(projectId : Text) : async [Task] {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        let taskList = List.fromArray(project.tasks);
        let groupList = List.filter<Task>(
          taskList,
          func(t) { t.taskType == #group },
        );
        List.toArray(groupList);
      };
    };
  };

  public query func getProjectStats(projectId : Text) : async ProjectStats {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        calculateProjectStats(project.tasks);
      };
    };
  };

  public query func getProjectCollaboratorsWithNames(projectId : Text) : async [(Principal, Text)] {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        var collaboratorsWithNames = List.fromArray<(Principal, Text)>([]);
        for (collaborator in project.collaborators.vals()) {
          switch (principalMap.get(userProfiles, collaborator)) {
            case (?profile) {
              collaboratorsWithNames := List.push((collaborator, profile.name), collaboratorsWithNames);
            };
            case (null) {
              collaboratorsWithNames := List.push((collaborator, ""), collaboratorsWithNames);
            };
          };
        };
        List.toArray(collaboratorsWithNames);
      };
    };
  };

  public query func getProjectDashboardKPI(projectId : Text) : async DashboardKPI {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        calculateDashboardKPI(project.tasks);
      };
    };
  };

  let inviteState = InviteLinksModule.initState();

  public shared ({ caller }) func generateInviteCode() : async Text {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can generate invitation codes");
    };
    let blob = await Random.blob();
    let code = InviteLinksModule.generateUUID(blob);
    InviteLinksModule.generateInviteCode(inviteState, code);
    code;
  };

  public func submitRSVP(name : Text, attending : Bool, inviteCode : Text) : async () {
    InviteLinksModule.submitRSVP(inviteState, name, attending, inviteCode);
  };

  public query ({ caller }) func getAllRSVPs() : async [InviteLinksModule.RSVP] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can view all RSVPs");
    };
    InviteLinksModule.getAllRSVPs(inviteState);
  };

  public query ({ caller }) func getInviteCodes() : async [InviteLinksModule.InviteCode] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can view invitation codes");
    };
    InviteLinksModule.getInviteCodes(inviteState);
  };

  public type ProjectInvite = {
    projectId : Text;
    code : Text;
    created : Time.Time;
    used : Bool;
  };

  var projectInvites = textMap.empty<ProjectInvite>();

  public shared ({ caller }) func generateProjectInvite(projectId : Text) : async Text {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner or an administrator can generate invitations");
        };

        let blob = await Random.blob();
        let code = InviteLinksModule.generateUUID(blob);
        let invite : ProjectInvite = {
          projectId;
          code;
          created = Time.now();
          used = false;
        };
        projectInvites := textMap.put(projectInvites, code, invite);
        code;
      };
    };
  };

  public shared ({ caller }) func acceptProjectInvite(code : Text) : async Text {
    switch (textMap.get(projectInvites, code)) {
      case (null) { Debug.trap("Invalid invitation code") };
      case (?invite) {
        if (invite.used) {
          Debug.trap("The invitation code has already been used");
        };

        switch (textMap.get(projects, invite.projectId)) {
          case (null) { Debug.trap("Project not found") };
          case (?project) {
            if (isCollaborator(project, caller)) {
              Debug.trap("The user is already a collaborator of this project");
            };

            let updatedCollaborators = List.toArray(List.push(caller, List.fromArray(project.collaborators)));
            let updatedProject = { project with collaborators = updatedCollaborators };
            projects := textMap.put(projects, invite.projectId, updatedProject);

            let updatedInvite = { invite with used = true };
            projectInvites := textMap.put(projectInvites, code, updatedInvite);

            invite.projectId;
          };
        };
      };
    };
  };

  public query ({ caller }) func getProjectInvites() : async [ProjectInvite] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can view invitations");
    };
    Iter.toArray(textMap.vals(projectInvites));
  };

  public type AppVersion = {
    version : Text;
    releaseDate : Int;
  };

  var appVersion : ?AppVersion = null;

  public query func getAppVersion() : async ?AppVersion {
    appVersion;
  };

  public shared ({ caller }) func updateAppVersion(version : Text, releaseDate : Int) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can update the app version");
    };
    appVersion := ?{
      version;
      releaseDate;
    };
  };

  public type PaymentConfig = {
    icpPerDay : Float;
    recipientWallet : Text;
    validationParams : Text;
  };

  var paymentConfig : PaymentConfig = {
    icpPerDay = 0.001;
    recipientWallet = "default_wallet";
    validationParams = "default_params";
  };

  public query func getPaymentConfig() : async PaymentConfig {
    paymentConfig;
  };

  public shared ({ caller }) func updatePaymentConfig(icpPerDay : Float, recipientWallet : Text, validationParams : Text) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can update the payment configuration");
    };
    paymentConfig := {
      icpPerDay;
      recipientWallet;
      validationParams;
    };
  };

  var paymentTransactions = textMap.empty<PaymentTransaction>();

  public shared ({ caller }) func recordPaymentTransaction(transactionId : Text, projectId : Text, icpAmount : Float, projectDurationDays : Nat, paymentDate : Int, transactionStatus : Text, ledgerTransactionHash : Text) : async () {
    let transaction : PaymentTransaction = {
      transactionId;
      payer = caller;
      projectId;
      icpAmount;
      projectDurationDays;
      paymentDate;
      transactionStatus;
      ledgerTransactionHash;
    };
    paymentTransactions := textMap.put(paymentTransactions, transactionId, transaction);

    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let updatedProfile = {
          profile with
          paymentHistory = List.toArray(List.push(transaction, List.fromArray(profile.paymentHistory)));
        };
        userProfiles := principalMap.put(userProfiles, caller, updatedProfile);
      };
      case (null) {};
    };
  };

  public query func getPaymentTransaction(transactionId : Text) : async ?PaymentTransaction {
    textMap.get(paymentTransactions, transactionId);
  };

  public query ({ caller }) func getUserPaymentHistory() : async [PaymentTransaction] {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        profile.paymentHistory;
      };
      case (null) {
        var userTransactions = List.fromArray<PaymentTransaction>([]);
        for ((_, transaction) in textMap.entries(paymentTransactions)) {
          if (transaction.payer == caller) {
            userTransactions := List.push(transaction, userTransactions);
          };
        };
        List.toArray(userTransactions);
      };
    };
  };

  public shared ({ caller }) func updateProjectPaymentStatus(projectId : Text, paidIcpAmount : Float, paymentTransactionId : Text, paymentDate : Int) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Project not found") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Unauthorized: Only the project owner or an administrator can update the payment status");
        };

        let updatedProject = {
          project with
          paymentStatus = true;
          paidIcpAmount;
          paymentTransactionId = ?paymentTransactionId;
          paymentDate = ?paymentDate;
        };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public query func getPaidProjects() : async [Project] {
    var paidProjects = List.fromArray<Project>([]);
    for ((_, project) in textMap.entries(projects)) {
      if (project.paymentStatus) {
        paidProjects := List.push(project, paidProjects);
      };
    };
    List.toArray(paidProjects);
  };

  public query ({ caller }) func getTimeBalance() : async Int {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let currentTime = Time.now();
        let daysSinceLastUpdate = (currentTime - profile.lastBalanceUpdate) / 86_400_000_000_000;
        if (daysSinceLastUpdate >= 0) {
          if (profile.timeBalance > Int.abs(daysSinceLastUpdate)) {
            profile.timeBalance - Int.abs(daysSinceLastUpdate);
          } else {
            0;
          };
        } else {
          profile.timeBalance;
        };
      };
      case (null) {
        0;
      };
    };
  };

  public shared ({ caller }) func updateTimeBalance(newBalance : Int) : async () {
    let currentTime = Time.now();
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let updatedProfile = {
          profile with
          timeBalance = newBalance;
          lastBalanceUpdate = currentTime;
        };
        userProfiles := principalMap.put(userProfiles, caller, updatedProfile);
      };
      case (null) {
        let newProfile : UserProfile = {
          name = "";
          language = "de";
          paymentHistory = [];
          timeBalance = newBalance;
          lastBalanceUpdate = currentTime;
          hasReceivedWelcomeCredit = false;
          hasReceivedLowBalanceNotification = false;
        };
        userProfiles := principalMap.put(userProfiles, caller, newProfile);
      };
    };
  };

  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  public shared func getIcpToUsdRate() : async Text {
    let url = "https://api.coinbase.com/v2/exchange-rates?currency=ICP";
    await OutCall.httpGetRequest(url, [], transform);
  };

  public query ({ caller }) func getAllPaymentTransactions() : async [PaymentTransaction] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only administrators can view all payment transactions");
    };
    Iter.toArray(textMap.vals(paymentTransactions));
  };

  public query func getDailyCost() : async Float {
    paymentConfig.icpPerDay;
  };

  public query func getTotalCostForDays(days : Nat) : async Float {
    paymentConfig.icpPerDay * Float.fromInt(days);
  };

  public query ({ caller }) func canCreateProject() : async Bool {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let currentTime = Time.now();
        let daysSinceLastUpdate = (currentTime - profile.lastBalanceUpdate) / 86_400_000_000_000;
        let remainingBalance = if (daysSinceLastUpdate >= 0) {
          if (profile.timeBalance > Int.abs(daysSinceLastUpdate)) {
            profile.timeBalance - Int.abs(daysSinceLastUpdate);
          } else {
            0;
          };
        } else {
          profile.timeBalance;
        };

        let remainingDays = Float.fromInt(remainingBalance);
        remainingDays >= 1.0;
      };
      case (null) {
        true;
      };
    };
  };

  public query ({ caller }) func shouldShowWelcomeCreditNotification() : async Bool {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        not profile.hasReceivedWelcomeCredit;
      };
      case (null) {
        true;
      };
    };
  };

  public query ({ caller }) func shouldShowLowBalanceNotification() : async Bool {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let currentTime = Time.now();
        let daysSinceLastUpdate = (currentTime - profile.lastBalanceUpdate) / 86_400_000_000_000;
        let remainingBalance = if (daysSinceLastUpdate >= 0) {
          if (profile.timeBalance > Int.abs(daysSinceLastUpdate)) {
            profile.timeBalance - Int.abs(daysSinceLastUpdate);
          } else {
            0;
          };
        } else {
          profile.timeBalance;
        };

        remainingBalance <= 7 and not profile.hasReceivedLowBalanceNotification;
      };
      case (null) {
        false;
      };
    };
  };

  public shared ({ caller }) func markWelcomeCreditNotificationAsShown() : async () {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let updatedProfile = {
          profile with
          hasReceivedWelcomeCredit = true;
        };
        userProfiles := principalMap.put(userProfiles, caller, updatedProfile);
      };
      case (null) {};
    };
  };

  public shared ({ caller }) func markLowBalanceNotificationAsShown() : async () {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let updatedProfile = {
          profile with
          hasReceivedLowBalanceNotification = true;
        };
        userProfiles := principalMap.put(userProfiles, caller, updatedProfile);
      };
      case (null) {};
    };
  };

  public query ({ caller }) func getTimeCreditEndDate() : async Int {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let currentTime = Time.now();
        let daysSinceLastUpdate = (currentTime - profile.lastBalanceUpdate) / 86_400_000_000_000;
        if (daysSinceLastUpdate >= 0) {
          if (profile.timeBalance > Int.abs(daysSinceLastUpdate)) {
            profile.timeBalance - Int.abs(daysSinceLastUpdate);
          } else {
            0;
          };
        } else {
          profile.timeBalance;
        };
      };
      case (null) {
        Time.now();
      };
    };
  };

  public type TimeCreditEntry = {
    amount : Nat;
    date : Int;
    description : Text;
    userName : Text;
    isWelcomeCredit : Bool;
  };

  public query ({ caller }) func getTimeCreditHistory() : async [TimeCreditEntry] {
    var history = List.fromArray<TimeCreditEntry>([]);

    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        if (profile.hasReceivedWelcomeCredit) {
          history := List.push(
            {
              amount = 1;
              date = profile.lastBalanceUpdate;
              description = "Welcome credit";
              userName = profile.name;
              isWelcomeCredit = true;
            },
            history,
          );
        };

        for ((_, transaction) in textMap.entries(paymentTransactions)) {
          if (transaction.payer == caller) {
            history := List.push(
              {
                amount = transaction.projectDurationDays;
                date = transaction.paymentDate;
                description = "Top-up";
                userName = profile.name;
                isWelcomeCredit = false;
              },
              history,
            );
          };
        };
      };
      case (null) {};
    };

    List.toArray(history);
  };

  public query ({ caller }) func getExactTimeCreditEndDate() : async Int {
    switch (principalMap.get(userProfiles, caller)) {
      case (?profile) {
        let currentTime = Time.now();
        let daysSinceLastUpdate = (currentTime - profile.lastBalanceUpdate) / 86_400_000_000_000;
        let remainingBalance = if (daysSinceLastUpdate >= 0) {
          if (profile.timeBalance > Int.abs(daysSinceLastUpdate)) {
            profile.timeBalance - Int.abs(daysSinceLastUpdate);
          } else {
            0;
          };
        } else {
          profile.timeBalance;
        };

        let remainingDays = Float.fromInt(remainingBalance);
        let remainingDaysInt = Float.toInt(remainingDays);
        let fractionalDays = remainingDays - Float.fromInt(remainingDaysInt);

        let endDate = currentTime + (remainingDaysInt * 86_400_000_000_000) + Float.toInt(fractionalDays * 86_400_000_000_000);
        endDate;
      };
      case (null) {
        Time.now();
      };
    };
  };

  public query func getTimeCreditEndDateForDays(days : Nat) : async Int {
    let currentTime = Time.now();
    let endDate = currentTime + (Int.abs(days) * 86_400_000_000_000);
    endDate;
  };

  public type Translation = {
    de : Text;
    en : Text;
    fr : Text;
  };

  public type AdminDescription = {
    paymentConfigDescription : Translation;
    recipientWalletDescription : Translation;
  };

  public query func getAdminDescriptions() : async AdminDescription {
    {
      paymentConfigDescription = {
        de = "Konfiguration der Zahlungsparameter für Projekte";
        en = "Configuration of payment parameters for projects";
        fr = "Configuration des paramètres de paiement pour les projets";
      };
      recipientWalletDescription = {
        de = "Empfänger-Wallet für Zahlungen";
        en = "Recipient wallet for payments";
        fr = "Portefeuille de réception pour les paiements";
      };
    };
  };
};

