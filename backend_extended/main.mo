import Cycles "mo:base/ExperimentalCycles";
import Nat "mo:base/Nat";
import AccessControl "authorization/access-control";
import OrderedMap "mo:base/OrderedMap";
import Principal "mo:base/Principal";
import Iter "mo:base/Iter";
import Debug "mo:base/Debug";
import Time "mo:base/Time";
import Text "mo:base/Text";
import Int "mo:base/Int";
import List "mo:base/List";
import Registry "blob-storage/registry";
import InviteLinksModule "invite-links/invite-links-module";
import Random "mo:base/Random";

persistent actor Main {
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
  };

  public type ProjectStats = {
    taskCount : Nat;
    groupCount : Nat;
    milestoneCount : Nat;
    completedTaskCount : Nat;
    completedMilestoneCount : Nat;
    totalEntries : Nat;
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

  transient let textMap = OrderedMap.Make<Text>(Text.compare);
  var projects = textMap.empty<Project>();

  public shared ({ caller }) func createProject(name : Text, description : Text, orderDate : Int, budget : Int, currency : Currency, startDate : Int, endDate : Int) : async Text {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Debug.trap("Nicht autorisiert: Nur angemeldete Benutzer können Projekte erstellen");
    };

    if (endDate < startDate) {
      Debug.trap("Ungültige Datumsangabe: Das Enddatum muss nach dem Startdatum liegen");
    };

    if (budget < 0) {
      Debug.trap("Ungültiger Budgetwert: Das Budget muss eine positive Zahl sein");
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
    };

    projects := textMap.put(projects, projectId, newProject);
    projectId;
  };

  public shared ({ caller }) func updateProject(projectId : Text, name : Text, description : Text, orderDate : Int, budget : Int, currency : Currency, startDate : Int, endDate : Int) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer oder ein Admin kann dieses Projekt aktualisieren");
        };

        if (endDate < startDate) {
          Debug.trap("Ungültige Datumsangabe: Das Enddatum muss nach dem Startdatum liegen");
        };

        if (budget < 0) {
          Debug.trap("Ungültiger Budgetwert: Das Budget muss eine positive Zahl sein");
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer oder ein Admin kann dieses Projekt löschen");
        };
        projects := textMap.delete(projects, projectId);
      };
    };
  };

  public shared ({ caller }) func addTask(projectId : Text, task : Task) : async () {
    if (task.progress < 0 or task.progress > 100) {
      Debug.trap("Ungültiger Fortschrittswert: Der Fortschritt muss zwischen 0 und 100 liegen");
    };

    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not isCollaborator(project, caller) and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer, ein Mitarbeiter oder ein Admin kann Aufgaben hinzufügen");
        };

        switch (task.taskType) {
          case (#task) {
            switch (task.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Ungültige Gruppen-ID: Die angegebene Gruppe existiert nicht");
                };
              };
              case (null) {};
            };
          };
          case (#milestone) {
            switch (task.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Ungültige Gruppen-ID: Die angegebene Gruppe existiert nicht");
                };
              };
              case (null) {};
            };
          };
          case (#group) {
            if (task.parentId != null) {
              Debug.trap("Ungültige Zuordnung: Gruppen können keine übergeordnete Gruppe haben");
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
      Debug.trap("Ungültiger Fortschrittswert: Der Fortschritt muss zwischen 0 und 100 liegen");
    };

    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not isCollaborator(project, caller) and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer, ein Mitarbeiter oder ein Admin kann Aufgaben aktualisieren");
        };

        switch (updatedTask.taskType) {
          case (#task) {
            switch (updatedTask.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Ungültige Gruppen-ID: Die angegebene Gruppe existiert nicht");
                };
              };
              case (null) {};
            };
          };
          case (#milestone) {
            switch (updatedTask.parentId) {
              case (?parentId) {
                if (not isValidGroupId(project.tasks, parentId)) {
                  Debug.trap("Ungültige Gruppen-ID: Die angegebene Gruppe existiert nicht");
                };
              };
              case (null) {};
            };
          };
          case (#group) {
            if (updatedTask.parentId != null) {
              Debug.trap("Ungültige Zuordnung: Gruppen können keine übergeordnete Gruppe haben");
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not isCollaborator(project, caller) and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer, ein Mitarbeiter oder ein Admin kann Aufgaben löschen");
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer oder ein Admin kann Mitarbeiter hinzufügen");
        };

        if (isCollaborator(project, collaborator)) {
          Debug.trap("Der Benutzer ist bereits ein Mitarbeiter dieses Projekts");
        };

        let updatedCollaborators = List.toArray(List.push(collaborator, List.fromArray(project.collaborators)));
        let updatedProject = { project with collaborators = updatedCollaborators };
        projects := textMap.put(projects, projectId, updatedProject);
      };
    };
  };

  public shared ({ caller }) func removeCollaborator(projectId : Text, collaborator : Principal) : async () {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer oder ein Admin kann Mitarbeiter entfernen");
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        calculateProjectStats(project.tasks);
      };
    };
  };

  public query func getProjectCollaboratorsWithNames(projectId : Text) : async [(Principal, Text)] {
    switch (textMap.get(projects, projectId)) {
      case (null) { Debug.trap("Projekt nicht gefunden") };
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

  let registry = Registry.new();

  public shared func registerFileReference(path : Text, hash : Text) : async () {
    Registry.add(registry, path, hash);
  };

  public query func getFileReference(path : Text) : async Registry.FileReference {
    Registry.get(registry, path);
  };

  public query func listFileReferences() : async [Registry.FileReference] {
    Registry.list(registry);
  };

  public shared func dropFileReference(path : Text) : async () {
    Registry.remove(registry, path);
  };

  let inviteState = InviteLinksModule.initState();

  public shared ({ caller }) func generateInviteCode() : async Text {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can generate invite codes");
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
      Debug.trap("Unauthorized: Only admins can view RSVPs");
    };
    InviteLinksModule.getAllRSVPs(inviteState);
  };

  public query ({ caller }) func getInviteCodes() : async [InviteLinksModule.InviteCode] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Debug.trap("Unauthorized: Only admins can view invite codes");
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
      case (null) { Debug.trap("Projekt nicht gefunden") };
      case (?project) {
        if (project.owner != caller and not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
          Debug.trap("Nicht autorisiert: Nur der Projekteigentümer oder ein Admin kann Einladungen generieren");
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
      case (null) { Debug.trap("Ungültiger Einladungscode") };
      case (?invite) {
        if (invite.used) {
          Debug.trap("Einladungscode wurde bereits verwendet");
        };

        switch (textMap.get(projects, invite.projectId)) {
          case (null) { Debug.trap("Projekt nicht gefunden") };
          case (?project) {
            if (isCollaborator(project, caller)) {
              Debug.trap("Benutzer ist bereits Mitarbeiter dieses Projekts");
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
      Debug.trap("Nicht autorisiert: Nur Admins können Einladungen anzeigen");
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
      Debug.trap("Nicht autorisiert: Nur Admins können die App-Version aktualisieren");
    };
    appVersion := ?{
      version;
      releaseDate;
    };
  };

type __CAFFEINE_STORAGE_RefillInformation = {
    proposed_top_up_amount: ?Nat;
};

type __CAFFEINE_STORAGE_RefillResult = {
    success: ?Bool;
    topped_up_amount: ?Nat;
};

    public shared (msg) func __CAFFEINE_STORAGE_refillCashier(refill_information: ?__CAFFEINE_STORAGE_RefillInformation) : async __CAFFEINE_STORAGE_RefillResult {
    let cashier = Principal.fromText("72ch2-fiaaa-aaaar-qbsvq-cai");
    
    assert (cashier == msg.caller);
    
    let current_balance = Cycles.balance();
    let reserved_cycles : Nat = 400_000_000_000;
    
    let current_free_cycles_count : Nat = Nat.sub(current_balance, reserved_cycles);
    
    let cycles_to_send : Nat = switch (refill_information) {
        case null { current_free_cycles_count };
        case (?info) {
            switch (info.proposed_top_up_amount) {
                case null { current_free_cycles_count };
                case (?proposed) { Nat.min(proposed, current_free_cycles_count) };
            }
        };
    };

    let target_canister = actor(Principal.toText(cashier)) : actor {
        account_top_up_v1 : ({ account : Principal }) -> async ();
    };
    
    let current_principal = Principal.fromActor(Main);
    
    await (with cycles = cycles_to_send) target_canister.account_top_up_v1({ account = current_principal });
    
    return {
        success = ?true;
        topped_up_amount = ?cycles_to_send;
    };
};
    public shared (msg) func __CAFFEINE_STORAGE_blobsToRemove() : async [Text] {
    await Registry.requireAuthorized(registry, msg.caller, "72ch2-fiaaa-aaaar-qbsvq-cai");
    
    Registry.getBlobsToRemove(registry);
};
    public shared (msg) func __CAFFEINE_STORAGE_blobsRemoved(hashes : [Text]) : async Nat {
    await Registry.requireAuthorized(registry, msg.caller, "72ch2-fiaaa-aaaar-qbsvq-cai");
    
    Registry.clearBlobsRemoved(registry, hashes);
};
    public shared (msg) func __CAFFEINE_STORAGE_updateGatewayPrincipals() : async () {
    await Registry.requireAuthorized(registry, msg.caller, "72ch2-fiaaa-aaaar-qbsvq-cai");
    await Registry.updateGatewayPrincipals(registry, "72ch2-fiaaa-aaaar-qbsvq-cai");
};
};
