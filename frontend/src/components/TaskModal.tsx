import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Task, TaskType, DependencyType } from '../backend';
import { useAddTask, useUpdateTask, useDeleteTask, useGetProjectGroups, useGetProject } from '../hooks/useQueries';
import { useLanguage } from '../contexts/LanguageContext';
import { X, Trash2, Check, Clock } from 'lucide-react';
import { convertDurationToDays, formatDuration, formatDate, formatDateForInput, parseInputDate, calculateDurationDays, calculateEndDate } from '@/lib/utils';

interface TaskModalProps {
  projectId: string;
  task?: Task;
  onClose: () => void;
}

export default function TaskModal({ projectId, task, onClose }: TaskModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState(task?.name || '');
  const [taskType, setTaskType] = useState<'task' | 'group' | 'milestone'>(
    task ? (task.taskType === TaskType.task ? 'task' : task.taskType === TaskType.group ? 'group' : 'milestone') : 'task'
  );
  const [duration, setDuration] = useState(task ? convertDurationToDays(task.duration).toString() : '');
  const [startDate, setStartDate] = useState(
    task ? formatDateForInput(task.startDate) : 
    new Date().toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState(
    task ? formatDateForInput(task.endDate) : ''
  );
  const [progress, setProgress] = useState(task ? Math.round(Number(task.progress)).toString() : '0');
  const [milestoneStatus, setMilestoneStatus] = useState(task?.milestoneStatus ?? false);
  const [resources, setResources] = useState<string[]>(task?.resources || []);
  const [newResource, setNewResource] = useState('');
  const [parentId, setParentId] = useState<string | undefined>(task?.parentId);
  const [predecessorId, setPredecessorId] = useState<string | undefined>(task?.predecessorId);
  const [dependencyType, setDependencyType] = useState<DependencyType>(task?.dependencyType || DependencyType.finishToStart);
  const [bufferDays, setBufferDays] = useState(task ? Number(task.bufferDays).toString() : '0');

  const addTask = useAddTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const { data: projectGroups = [] } = useGetProjectGroups(projectId);
  const { data: project } = useGetProject(projectId);

  const isEditing = !!task;
  const isGroup = taskType === 'group';
  const isMilestone = taskType === 'milestone';
  const canHaveParent = taskType === 'task' || taskType === 'milestone';
  const canHaveDependencies = taskType === 'task';

  // Get available predecessor tasks (exclude current task and groups)
  const availablePredecessors = project?.tasks.filter(t => 
    t.taskType !== TaskType.group && 
    t.id !== task?.id
  ) || [];

  // Auto-calculate end date when start date and duration change
  useEffect(() => {
    if (startDate && duration && !isGroup) {
      const durationNum = parseInt(duration);
      if (!isNaN(durationNum) && durationNum > 0) {
        setEndDate(calculateEndDate(startDate, durationNum));
      }
    }
  }, [startDate, duration, isGroup]);

  // Auto-calculate duration when start and end date change (if no duration is set)
  useEffect(() => {
    if (startDate && endDate && !duration && !isGroup) {
      const durationNum = calculateDurationDays(startDate, endDate);
      if (durationNum > 0) {
        setDuration(durationNum.toString());
      }
    }
  }, [startDate, endDate, duration, isGroup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // For groups, progress is calculated automatically, so we don't validate it
    let progressNum = 0;
    if (!isGroup && !isMilestone) {
      progressNum = parseInt(progress);
      if (isNaN(progressNum) || progressNum < 0 || progressNum > 100) {
        return;
      }
    }

    // Validate buffer days
    let bufferDaysNum = 0;
    if (canHaveDependencies && predecessorId) {
      bufferDaysNum = parseInt(bufferDays);
      if (isNaN(bufferDaysNum) || bufferDaysNum < 0) {
        return;
      }
    }

    let startTimestamp: bigint;
    let endTimestamp: bigint;
    let durationDays: bigint;

    if (isGroup) {
      // For groups, use existing values as they will be recalculated by backend
      if (task) {
        startTimestamp = task.startDate;
        endTimestamp = task.endDate;
        durationDays = task.duration;
      } else {
        // Default values for new groups
        startTimestamp = BigInt(new Date().getTime() * 1000000);
        durationDays = BigInt(1);
        endTimestamp = startTimestamp + ((durationDays - BigInt(1)) * BigInt(24 * 60 * 60 * 1000 * 1000000));
      }
    } else {
      if (!startDate) return;
      
      startTimestamp = parseInputDate(startDate);
      
      if (duration) {
        // Calculate end date from duration (inclusive days calculation)
        durationDays = BigInt(parseInt(duration));
        const calculatedEndDate = calculateEndDate(startDate, parseInt(duration));
        endTimestamp = parseInputDate(calculatedEndDate);
      } else if (endDate) {
        // Calculate duration from end date (inclusive days calculation)
        endTimestamp = parseInputDate(endDate);
        const durationNum = calculateDurationDays(startDate, endDate);
        durationDays = BigInt(durationNum);
      } else {
        // Default to 1 day if neither duration nor end date is provided
        durationDays = BigInt(1);
        const calculatedEndDate = calculateEndDate(startDate, 1);
        endTimestamp = parseInputDate(calculatedEndDate);
      }
    }

    // Convert string taskType to enum value
    let taskTypeEnum: TaskType;
    switch (taskType) {
      case 'task':
        taskTypeEnum = TaskType.task;
        break;
      case 'group':
        taskTypeEnum = TaskType.group;
        break;
      case 'milestone':
        taskTypeEnum = TaskType.milestone;
        break;
      default:
        taskTypeEnum = TaskType.task;
    }

    const taskData: Task = {
      id: task?.id || Date.now().toString(),
      name: name.trim(),
      taskType: taskTypeEnum,
      duration: durationDays,
      startDate: startTimestamp,
      endDate: endTimestamp,
      resources,
      progress: BigInt(progressNum),
      parentId: canHaveParent ? parentId : undefined,
      milestoneStatus: isMilestone ? milestoneStatus : undefined,
      predecessorId: canHaveDependencies ? predecessorId : undefined,
      dependencyType: canHaveDependencies && predecessorId ? dependencyType : undefined,
      bufferDays: BigInt(bufferDaysNum),
    };

    if (isEditing) {
      updateTask.mutate(
        { projectId, taskId: task.id, task: taskData },
        { onSuccess: onClose }
      );
    } else {
      addTask.mutate(
        { projectId, task: taskData },
        { onSuccess: onClose }
      );
    }
  };

  const handleDeleteTask = () => {
    if (task) {
      deleteTask.mutate(
        { projectId, taskId: task.id },
        { onSuccess: onClose }
      );
    }
  };

  const addResource = () => {
    if (newResource.trim() && !resources.includes(newResource.trim())) {
      setResources([...resources, newResource.trim()]);
      setNewResource('');
    }
  };

  const removeResource = (resource: string) => {
    setResources(resources.filter(r => r !== resource));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addResource();
    }
  };

  // Reset parentId when taskType changes to group
  useEffect(() => {
    if (taskType === 'group') {
      setParentId(undefined);
    }
  }, [taskType]);

  // Reset dependencies when taskType changes away from task
  useEffect(() => {
    if (taskType !== 'task') {
      setPredecessorId(undefined);
      setBufferDays('0');
    }
  }, [taskType]);

  const getDependencyTypeLabel = (type: DependencyType): string => {
    return t(`dependency.${type}Standard`);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t('task.editTask') : t('task.createNew')}
          </DialogTitle>
          <DialogDescription>
            {isEditing ? t('task.editDescription') : t('task.newDescription')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="taskName">{t('task.name')}</Label>
              <Input
                id="taskName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('task.namePlaceholder')}
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="taskType">{t('task.type')}</Label>
              <Select value={taskType} onValueChange={(value: 'task' | 'group' | 'milestone') => setTaskType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="task">{t('taskType.task')}</SelectItem>
                  <SelectItem value="group">{t('taskType.taskGroup')}</SelectItem>
                  <SelectItem value="milestone">{t('taskType.milestone')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {canHaveParent && projectGroups.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="parentGroup">{t('task.parentGroup')}</Label>
                <Select value={parentId || 'none'} onValueChange={(value) => setParentId(value === 'none' ? undefined : value)}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('task.selectGroup')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('task.noGroup')}</SelectItem>
                    {projectGroups.map((group) => (
                      <SelectItem key={group.id} value={group.id}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {canHaveDependencies && availablePredecessors.length > 0 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="predecessor">{t('task.predecessorTask')}</Label>
                  <Select value={predecessorId || 'none'} onValueChange={(value) => setPredecessorId(value === 'none' ? undefined : value)}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('task.noDependency')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('task.noDependency')}</SelectItem>
                      {availablePredecessors.map((predecessor) => (
                        <SelectItem key={predecessor.id} value={predecessor.id}>
                          {predecessor.name} ({predecessor.taskType === TaskType.task ? t('taskType.task') : t('taskType.milestone')})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {predecessorId && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="dependencyType">{t('task.dependency')}</Label>
                      <Select value={dependencyType} onValueChange={(value: DependencyType) => setDependencyType(value)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={DependencyType.finishToStart}>
                            {getDependencyTypeLabel(DependencyType.finishToStart)}
                          </SelectItem>
                          <SelectItem value={DependencyType.startToStart}>
                            {getDependencyTypeLabel(DependencyType.startToStart)}
                          </SelectItem>
                          <SelectItem value={DependencyType.finishToFinish}>
                            {getDependencyTypeLabel(DependencyType.finishToFinish)}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="text-xs text-muted-foreground">
                        <p><strong>{t('dependency.finishToStart')}:</strong> {t('dependency.finishToStartDescription')}</p>
                        <p><strong>{t('dependency.startToStart')}:</strong> {t('dependency.startToStartDescription')}</p>
                        <p><strong>{t('dependency.finishToFinish')}:</strong> {t('dependency.finishToFinishDescription')}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="bufferDays">{t('task.bufferDays')}</Label>
                      <Input
                        id="bufferDays"
                        type="number"
                        min="0"
                        value={bufferDays}
                        onChange={(e) => setBufferDays(e.target.value)}
                        placeholder="0"
                      />
                      <div className="text-xs text-muted-foreground">
                        <p>{t('task.bufferDescription')}</p>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {isGroup ? (
              <div className="space-y-4">
                {isEditing && task && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('task.startDate')}</Label>
                      <div className="p-2 bg-muted/30 rounded border text-sm text-muted-foreground">
                        {formatDate(task.startDate)}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{t('task.endDate')}</Label>
                      <div className="p-2 bg-muted/30 rounded border text-sm text-muted-foreground">
                        {formatDate(task.endDate)}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{t('task.duration')}</Label>
                      <div className="p-2 bg-muted/30 rounded border text-sm text-muted-foreground">
                        {formatDuration(convertDurationToDays(task.duration))}
                      </div>
                    </div>
                  </div>
                )}
                {!isEditing && (
                  <div className="text-sm text-muted-foreground p-2 bg-muted/30 rounded border">
                    {t('task.groupDatesCalculated')}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate">{t('task.startDate')}</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="duration">{t('task.duration')} ({t('common.days')})</Label>
                    <Input
                      id="duration"
                      type="number"
                      min="1"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder={t('common.optional')}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">{t('task.endDate')}</Label>
                    <Input
                      id="endDate"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      placeholder={t('common.optional')}
                    />
                  </div>
                </div>
                
                <div className="text-xs text-muted-foreground">
                  {t('task.durationNote')}
                </div>
              </div>
            )}

            {isMilestone ? (
              <div className="space-y-2">
                <Label htmlFor="milestoneStatus">{t('task.status')}</Label>
                <div className="flex items-center space-x-3">
                  <Switch
                    id="milestoneStatus"
                    checked={milestoneStatus}
                    onCheckedChange={setMilestoneStatus}
                  />
                  <div className="flex items-center space-x-2">
                    {milestoneStatus ? (
                      <>
                        <Check className="h-4 w-4 text-green-600" />
                        <span className="text-sm font-medium text-green-600">{t('status.completed')}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-4 w-4 text-orange-600" />
                        <span className="text-sm font-medium text-orange-600">{t('status.pending')}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : isGroup ? (
              <div className="space-y-2">
                <Label htmlFor="progress">{t('task.progress')} (%)</Label>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium">
                    {t('task.currentProgress')}: {isEditing ? Math.round(Number(task?.progress)) : 0}%
                  </span>
                  <div className="text-xs text-muted-foreground">
                    {t('task.progressCalculated')}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="progress">{t('task.progress')} (%)</Label>
                <Input
                  id="progress"
                  type="number"
                  min="0"
                  max="100"
                  value={progress}
                  onChange={(e) => setProgress(e.target.value)}
                  placeholder="0-100"
                  required
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>{t('task.resources')}</Label>
              <div className="flex space-x-2">
                <Input
                  value={newResource}
                  onChange={(e) => setNewResource(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={t('task.resourcesPlaceholder')}
                />
                <Button type="button" onClick={addResource} variant="outline">
                  {t('task.resourcesAdd')}
                </Button>
              </div>
              {resources.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {resources.map((resource, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {resource}
                      <button
                        type="button"
                        onClick={() => removeResource(resource)}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="flex justify-between">
            <div>
              {isEditing && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="destructive" size="sm">
                      <Trash2 className="h-4 w-4 mr-2" />
                      {t('common.delete')}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t('task.delete')}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t('task.deleteConfirm')}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDeleteTask}>
                        {t('common.delete')}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
            <div className="flex space-x-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={!name.trim() || addTask.isPending || updateTask.isPending}
              >
                {(addTask.isPending || updateTask.isPending) ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    {isEditing ? t('task.updating') : t('task.creating')}
                  </>
                ) : (
                  isEditing ? t('task.update') : t('task.create')
                )}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
