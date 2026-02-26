import React, { useState, useEffect } from 'react';
import { Task, TaskType, DependencyType } from '../backend';
import { useAddTask, useUpdateTask, useDeleteTask, useGetProjectGroups, useGetProject } from '../hooks/useQueries';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Trash2, Plus, Check, X, CheckCircle, Clock, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { convertDurationToDays, formatDuration, formatDate, formatDateForInput, parseInputDate, calculateDurationDays, calculateEndDate } from '@/lib/utils';

interface EditableTaskTableProps {
  projectId: string;
  tasks: Task[];
}

interface EditableTask {
  id: string;
  name: string;
  taskType: TaskType;
  duration: string;
  startDate: string;
  endDate: string;
  resources: string;
  progress: string;
  milestoneStatus: boolean;
  parentId?: string;
  predecessorId?: string;
  dependencyType?: DependencyType;
  bufferDays: string;
  isNew?: boolean;
  isEditing?: boolean;
}

export default function EditableTaskTable({ projectId, tasks }: EditableTaskTableProps) {
  const { t } = useLanguage();
  const [editableTasks, setEditableTasks] = useState<EditableTask[]>([]);
  const [newTask, setNewTask] = useState<EditableTask | null>(null);
  
  const addTask = useAddTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const { data: projectGroups = [] } = useGetProjectGroups(projectId);
  const { data: project } = useGetProject(projectId);

  // Convert backend tasks to editable format and sort them
  useEffect(() => {
    const converted = tasks.map(task => ({
      id: task.id,
      name: task.name,
      taskType: task.taskType,
      duration: convertDurationToDays(task.duration).toString(),
      startDate: formatDateForInput(task.startDate),
      endDate: formatDateForInput(task.endDate),
      resources: task.resources.join(', '),
      progress: Math.round(Number(task.progress)).toString(),
      milestoneStatus: task.milestoneStatus ?? false,
      parentId: task.parentId,
      predecessorId: task.predecessorId,
      dependencyType: task.dependencyType,
      bufferDays: Number(task.bufferDays).toString(),
      isEditing: false,
    }));

    // Sort by start date, then by type (Gruppe, Aufgabe, Meilenstein)
    const sorted = converted.sort((a, b) => {
      // First sort by start date
      const dateComparison = a.startDate.localeCompare(b.startDate);
      if (dateComparison !== 0) return dateComparison;

      // Then sort by type priority: Gruppe (group), Aufgabe (task), Meilenstein (milestone)
      const getTypePriority = (taskType: TaskType) => {
        if (taskType === TaskType.group) return 1;
        if (taskType === TaskType.task) return 2;
        if (taskType === TaskType.milestone) return 3;
        return 2;
      };

      return getTypePriority(a.taskType) - getTypePriority(b.taskType);
    });

    setEditableTasks(sorted);
  }, [tasks]);

  const generateId = (): string => {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  };

  const getTaskTypeLabel = (taskType: TaskType): string => {
    switch (taskType) {
      case TaskType.task: return t('taskType.task');
      case TaskType.group: return t('taskType.group');
      case TaskType.milestone: return t('taskType.milestone');
      default: return t('taskType.task');
    }
  };

  const getGroupName = (groupId?: string): string => {
    if (!groupId) return t('table.noGroup');
    const group = projectGroups.find(g => g.id === groupId);
    return group ? group.name : t('table.noGroup');
  };

  const getPredecessorName = (predecessorId?: string): string => {
    if (!predecessorId) return t('table.noDependency');
    const predecessor = tasks.find(t => t.id === predecessorId);
    return predecessor ? predecessor.name : t('table.noDependency');
  };

  const getDependencyTypeLabel = (type?: DependencyType): string => {
    if (!type) return '';
    switch (type) {
      case DependencyType.finishToStart: return t('dependency.finishToStart');
      case DependencyType.startToStart: return t('dependency.startToStart');
      case DependencyType.finishToFinish: return t('dependency.finishToFinish');
      default: return t('dependency.finishToStart');
    }
  };

  const getAvailablePredecessors = (currentTaskId?: string) => {
    return tasks.filter(t => 
      t.taskType !== TaskType.group && 
      t.id !== currentTaskId
    );
  };

  const handleStartEdit = (taskId: string) => {
    setEditableTasks(prev => prev.map(task => 
      task.id === taskId ? { ...task, isEditing: true } : task
    ));
  };

  const handleCancelEdit = (taskId: string) => {
    // Reset to original values from backend
    const originalTask = tasks.find(t => t.id === taskId);
    if (originalTask) {
      setEditableTasks(prev => prev.map(task => 
        task.id === taskId ? {
          id: originalTask.id,
          name: originalTask.name,
          taskType: originalTask.taskType,
          duration: convertDurationToDays(originalTask.duration).toString(),
          startDate: formatDateForInput(originalTask.startDate),
          endDate: formatDateForInput(originalTask.endDate),
          resources: originalTask.resources.join(', '),
          progress: Math.round(Number(originalTask.progress)).toString(),
          milestoneStatus: originalTask.milestoneStatus ?? false,
          parentId: originalTask.parentId,
          predecessorId: originalTask.predecessorId,
          dependencyType: originalTask.dependencyType,
          bufferDays: Number(originalTask.bufferDays).toString(),
          isEditing: false,
        } : task
      ));
    }
  };

  const handleSaveEdit = async (taskId: string) => {
    const editableTask = editableTasks.find(t => t.id === taskId);
    if (!editableTask) return;

    if (!editableTask.name.trim()) {
      toast.error(t('validation.nameRequired'));
      return;
    }

    // Validate buffer days
    let bufferDaysNum = 0;
    if (editableTask.taskType === TaskType.task && editableTask.predecessorId) {
      bufferDaysNum = parseInt(editableTask.bufferDays);
      if (isNaN(bufferDaysNum) || bufferDaysNum < 0) {
        toast.error(t('validation.bufferPositive'));
        return;
      }
    }

    // For groups, dates and duration are calculated automatically
    let startDate: bigint;
    let endDate: bigint;
    let duration: bigint;

    if (editableTask.taskType === TaskType.group) {
      // For groups, use existing values as they will be recalculated by backend
      const originalTask = tasks.find(t => t.id === taskId);
      if (originalTask) {
        startDate = originalTask.startDate;
        endDate = originalTask.endDate;
        duration = originalTask.duration;
      } else {
        // Default values for new groups
        startDate = BigInt(new Date().getTime() * 1000000);
        duration = BigInt(1);
        endDate = startDate + ((duration - BigInt(1)) * BigInt(24 * 60 * 60 * 1000 * 1000000));
      }
    } else {
      if (!editableTask.startDate) {
        toast.error(t('validation.startDateRequired'));
        return;
      }

      startDate = parseInputDate(editableTask.startDate);

      // Calculate end date and duration based on available inputs
      if (editableTask.duration && parseInt(editableTask.duration) > 0) {
        // Calculate end date from duration (inclusive days calculation)
        const durationNum = parseInt(editableTask.duration);
        duration = BigInt(durationNum);
        const calculatedEndDate = calculateEndDate(editableTask.startDate, durationNum);
        endDate = parseInputDate(calculatedEndDate);
      } else if (editableTask.endDate) {
        // Calculate duration from end date (inclusive days calculation)
        endDate = parseInputDate(editableTask.endDate);
        const durationNum = calculateDurationDays(editableTask.startDate, editableTask.endDate);
        duration = BigInt(durationNum);
      } else {
        toast.error(t('validation.durationOrEndDateRequired'));
        return;
      }

      if (duration <= 0) {
        toast.error(t('validation.durationPositive'));
        return;
      }
    }

    // For groups, don't validate progress as it's calculated automatically
    // For milestones, don't validate progress as they use status instead
    let progressNum = 0;
    if (editableTask.taskType === TaskType.task) {
      progressNum = parseInt(editableTask.progress);
      if (isNaN(progressNum) || progressNum < 0 || progressNum > 100) {
        toast.error(t('validation.progressRange'));
        return;
      }
    }

    const task: Task = {
      id: taskId,
      name: editableTask.name.trim(),
      taskType: editableTask.taskType,
      duration: duration,
      startDate: startDate,
      endDate: endDate,
      resources: editableTask.resources.split(',').map(r => r.trim()).filter(r => r.length > 0),
      progress: BigInt(progressNum),
      parentId: editableTask.taskType === TaskType.group ? undefined : editableTask.parentId,
      milestoneStatus: editableTask.taskType === TaskType.milestone ? editableTask.milestoneStatus : undefined,
      predecessorId: editableTask.taskType === TaskType.task ? editableTask.predecessorId : undefined,
      dependencyType: editableTask.taskType === TaskType.task && editableTask.predecessorId ? editableTask.dependencyType : undefined,
      bufferDays: BigInt(bufferDaysNum),
    };

    try {
      await updateTask.mutateAsync({ projectId, taskId, task });
      setEditableTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, isEditing: false } : t
      ));
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const handleFieldChange = (taskId: string, field: keyof EditableTask, value: string | TaskType | boolean | DependencyType | undefined) => {
    setEditableTasks(prev => prev.map(task => {
      if (task.id === taskId) {
        const updatedTask = { ...task, [field]: value };
        
        // Reset parentId when changing to group type
        if (field === 'taskType' && value === TaskType.group) {
          updatedTask.parentId = undefined;
          updatedTask.predecessorId = undefined;
          updatedTask.dependencyType = undefined;
          updatedTask.bufferDays = '0';
        }
        
        // Reset dependencies when changing away from task type
        if (field === 'taskType' && value !== TaskType.task) {
          updatedTask.predecessorId = undefined;
          updatedTask.dependencyType = undefined;
          updatedTask.bufferDays = '0';
        }
        
        // Reset buffer days when removing predecessor
        if (field === 'predecessorId' && !value) {
          updatedTask.bufferDays = '0';
        }
        
        // Auto-calculate end date when start date and duration change
        if ((field === 'startDate' || field === 'duration') && updatedTask.taskType !== TaskType.group) {
          if (updatedTask.startDate && updatedTask.duration) {
            const durationNum = parseInt(updatedTask.duration);
            if (!isNaN(durationNum) && durationNum > 0) {
              updatedTask.endDate = calculateEndDate(updatedTask.startDate, durationNum);
            }
          }
        }
        
        // Auto-calculate duration when start and end date change (if no duration is set)
        if ((field === 'startDate' || field === 'endDate') && updatedTask.taskType !== TaskType.group) {
          if (updatedTask.startDate && updatedTask.endDate && !updatedTask.duration) {
            const durationNum = calculateDurationDays(updatedTask.startDate, updatedTask.endDate);
            if (durationNum > 0) {
              updatedTask.duration = durationNum.toString();
            }
          }
        }
        
        return updatedTask;
      }
      return task;
    }));
  };

  const handleAddNewTask = () => {
    const newTaskData: EditableTask = {
      id: generateId(),
      name: '',
      taskType: TaskType.task,
      duration: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      resources: '',
      progress: '0',
      milestoneStatus: false,
      parentId: undefined,
      predecessorId: undefined,
      dependencyType: DependencyType.finishToStart,
      bufferDays: '0',
      isNew: true,
      isEditing: true,
    };
    setNewTask(newTaskData);
  };

  const handleSaveNewTask = async () => {
    if (!newTask) return;

    if (!newTask.name.trim()) {
      toast.error(t('validation.nameRequired'));
      return;
    }

    // Validate buffer days
    let bufferDaysNum = 0;
    if (newTask.taskType === TaskType.task && newTask.predecessorId) {
      bufferDaysNum = parseInt(newTask.bufferDays);
      if (isNaN(bufferDaysNum) || bufferDaysNum < 0) {
        toast.error(t('validation.bufferPositive'));
        return;
      }
    }

    // For groups, dates and duration are calculated automatically
    let startDate: bigint;
    let endDate: bigint;
    let duration: bigint;

    if (newTask.taskType === TaskType.group) {
      // Default values for new groups - will be recalculated by backend
      startDate = BigInt(new Date().getTime() * 1000000);
      duration = BigInt(1);
      endDate = startDate + ((duration - BigInt(1)) * BigInt(24 * 60 * 60 * 1000 * 1000000));
    } else {
      if (!newTask.startDate) {
        toast.error(t('validation.startDateRequired'));
        return;
      }

      startDate = parseInputDate(newTask.startDate);

      // Calculate end date and duration based on available inputs
      if (newTask.duration && parseInt(newTask.duration) > 0) {
        // Calculate end date from duration (inclusive days calculation)
        const durationNum = parseInt(newTask.duration);
        duration = BigInt(durationNum);
        const calculatedEndDate = calculateEndDate(newTask.startDate, durationNum);
        endDate = parseInputDate(calculatedEndDate);
      } else if (newTask.endDate) {
        // Calculate duration from end date (inclusive days calculation)
        endDate = parseInputDate(newTask.endDate);
        const durationNum = calculateDurationDays(newTask.startDate, newTask.endDate);
        duration = BigInt(durationNum);
      } else {
        // Default to 1 day if neither duration nor end date is provided
        duration = BigInt(1);
        const calculatedEndDate = calculateEndDate(newTask.startDate, 1);
        endDate = parseInputDate(calculatedEndDate);
      }

      if (duration <= 0) {
        toast.error(t('validation.durationPositive'));
        return;
      }
    }

    // For groups, don't validate progress as it's calculated automatically
    // For milestones, don't validate progress as they use status instead
    let progressNum = 0;
    if (newTask.taskType === TaskType.task) {
      progressNum = parseInt(newTask.progress);
      if (isNaN(progressNum) || progressNum < 0 || progressNum > 100) {
        toast.error(t('validation.progressRange'));
        return;
      }
    }

    const task: Task = {
      id: newTask.id,
      name: newTask.name.trim(),
      taskType: newTask.taskType,
      duration: duration,
      startDate: startDate,
      endDate: endDate,
      resources: newTask.resources.split(',').map(r => r.trim()).filter(r => r.length > 0),
      progress: BigInt(progressNum),
      parentId: newTask.taskType === TaskType.group ? undefined : newTask.parentId,
      milestoneStatus: newTask.taskType === TaskType.milestone ? newTask.milestoneStatus : undefined,
      predecessorId: newTask.taskType === TaskType.task ? newTask.predecessorId : undefined,
      dependencyType: newTask.taskType === TaskType.task && newTask.predecessorId ? newTask.dependencyType : undefined,
      bufferDays: BigInt(bufferDaysNum),
    };

    try {
      await addTask.mutateAsync({ projectId, task });
      setNewTask(null);
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const handleCancelNewTask = () => {
    setNewTask(null);
  };

  const handleDeleteTask = async (taskId: string) => {
    if (window.confirm(t('table.deleteConfirm'))) {
      try {
        await deleteTask.mutateAsync({ projectId, taskId });
      } catch (error) {
        // Error is handled by the mutation
      }
    }
  };

  const handleNewTaskFieldChange = (field: keyof EditableTask, value: string | TaskType | boolean | DependencyType | undefined) => {
    if (!newTask) return;
    
    const updatedTask = { ...newTask, [field]: value };
    
    // Reset parentId when changing to group type
    if (field === 'taskType' && value === TaskType.group) {
      updatedTask.parentId = undefined;
      updatedTask.predecessorId = undefined;
      updatedTask.dependencyType = undefined;
      updatedTask.bufferDays = '0';
    }
    
    // Reset dependencies when changing away from task type
    if (field === 'taskType' && value !== TaskType.task) {
      updatedTask.predecessorId = undefined;
      updatedTask.dependencyType = undefined;
      updatedTask.bufferDays = '0';
    }
    
    // Reset buffer days when removing predecessor
    if (field === 'predecessorId' && !value) {
      updatedTask.bufferDays = '0';
    }
    
    // Auto-calculate end date when start date and duration change
    if ((field === 'startDate' || field === 'duration') && updatedTask.taskType !== TaskType.group) {
      if (updatedTask.startDate && updatedTask.duration) {
        const durationNum = parseInt(updatedTask.duration);
        if (!isNaN(durationNum) && durationNum > 0) {
          updatedTask.endDate = calculateEndDate(updatedTask.startDate, durationNum);
        }
      }
    }
    
    // Auto-calculate duration when start and end date change (if no duration is set)
    if ((field === 'startDate' || field === 'endDate') && updatedTask.taskType !== TaskType.group) {
      if (updatedTask.startDate && updatedTask.endDate && !updatedTask.duration) {
        const durationNum = calculateDurationDays(updatedTask.startDate, updatedTask.endDate);
        if (durationNum > 0) {
          updatedTask.duration = durationNum.toString();
        }
      }
    }
    
    setNewTask(updatedTask);
  };

  const renderEditableCell = (
    task: EditableTask,
    field: keyof EditableTask,
    type: 'text' | 'number' | 'date' | 'select' | 'parentSelect' | 'predecessorSelect' | 'dependencySelect' | 'milestoneStatus' = 'text'
  ) => {
    if (!task.isEditing) {
      if (field === 'taskType') {
        return (
          <Badge variant="outline" className="text-xs">
            {getTaskTypeLabel(task.taskType)}
          </Badge>
        );
      }
      if (field === 'parentId') {
        if (task.taskType === TaskType.group) {
          return <span className="text-muted-foreground text-sm">-</span>;
        }
        return (
          <Badge variant="secondary" className="text-xs">
            {getGroupName(task.parentId)}
          </Badge>
        );
      }
      if (field === 'predecessorId') {
        if (task.taskType !== TaskType.task) {
          return <span className="text-muted-foreground text-sm">-</span>;
        }
        if (!task.predecessorId) {
          return <span className="text-muted-foreground text-sm">{t('table.noDependency')}</span>;
        }
        return (
          <div className="flex items-center space-x-1">
            <Badge variant="outline" className="text-xs">
              {getPredecessorName(task.predecessorId)}
            </Badge>
            <ArrowRight className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {getDependencyTypeLabel(task.dependencyType)}
            </span>
            {task.bufferDays !== '0' && (
              <>
                <span className="text-xs text-muted-foreground">+</span>
                <span className="text-xs text-muted-foreground">
                  {task.bufferDays} {task.bufferDays === '1' ? t('common.day') : t('common.days')}
                </span>
              </>
            )}
          </div>
        );
      }
      if (field === 'startDate' || field === 'endDate') {
        const displayValue = new Date(task[field] as string).toLocaleDateString('de-DE');
        return displayValue;
      }
      if (field === 'duration') {
        const durationValue = parseInt(task[field] as string);
        const displayValue = formatDuration(durationValue);
        return displayValue;
      }
      if (field === 'progress') {
        if (task.taskType === TaskType.milestone) {
          return (
            <div className="flex items-center space-x-2">
              {task.milestoneStatus ? (
                <>
                  <Check className="h-4 w-4 text-green-600" />
                  <span className="text-sm text-green-600">{t('status.completed')}</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-orange-600" />
                  <span className="text-sm text-orange-600">{t('status.pending')}</span>
                </>
              )}
            </div>
          );
        }
        const progressValue = parseInt(task[field] as string);
        return (
          <div className="flex items-center space-x-2">
            <span>{progressValue}%</span>
            {progressValue === 100 && (
              <CheckCircle className="h-4 w-4 text-green-600" />
            )}
          </div>
        );
      }
      return task[field] as string;
    }

    if (field === 'taskType') {
      return (
        <Select
          value={task.taskType}
          onValueChange={(value: TaskType) => handleFieldChange(task.id, field, value)}
        >
          <SelectTrigger className="h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TaskType.task}>{t('taskType.task')}</SelectItem>
            <SelectItem value={TaskType.group}>{t('taskType.group')}</SelectItem>
            <SelectItem value={TaskType.milestone}>{t('taskType.milestone')}</SelectItem>
          </SelectContent>
        </Select>
      );
    }

    if (field === 'parentId') {
      if (task.taskType === TaskType.group) {
        return <span className="text-muted-foreground text-sm">-</span>;
      }
      
      return (
        <Select
          value={task.parentId || 'none'}
          onValueChange={(value) => handleFieldChange(task.id, field, value === 'none' ? undefined : value)}
        >
          <SelectTrigger className="h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t('table.noGroup')}</SelectItem>
            {projectGroups.map((group) => (
              <SelectItem key={group.id} value={group.id}>
                {group.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    if (field === 'predecessorId') {
      if (task.taskType !== TaskType.task) {
        return <span className="text-muted-foreground text-sm">-</span>;
      }

      const availablePredecessors = getAvailablePredecessors(task.id);
      
      return (
        <div className="space-y-1">
          <Select
            value={task.predecessorId || 'none'}
            onValueChange={(value) => handleFieldChange(task.id, field, value === 'none' ? undefined : value)}
          >
            <SelectTrigger className="h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('table.noDependency')}</SelectItem>
              {availablePredecessors.map((predecessor) => (
                <SelectItem key={predecessor.id} value={predecessor.id}>
                  {predecessor.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {task.predecessorId && (
            <>
              <Select
                value={task.dependencyType || DependencyType.finishToStart}
                onValueChange={(value: DependencyType) => handleFieldChange(task.id, 'dependencyType', value)}
              >
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={DependencyType.finishToStart}>{t('dependency.finishToStart')}</SelectItem>
                  <SelectItem value={DependencyType.startToStart}>{t('dependency.startToStart')}</SelectItem>
                  <SelectItem value={DependencyType.finishToFinish}>{t('dependency.finishToFinish')}</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="number"
                min="0"
                value={task.bufferDays}
                onChange={(e) => handleFieldChange(task.id, 'bufferDays', e.target.value)}
                className="h-8"
                placeholder={t('table.bufferPlaceholder')}
              />
            </>
          )}
        </div>
      );
    }

    if (field === 'startDate' || field === 'endDate' || field === 'duration') {
      // Date and duration fields are not editable for groups
      if (task.taskType === TaskType.group) {
        const displayValue = field === 'duration' 
          ? formatDuration(parseInt(task[field] as string))
          : new Date(task[field] as string).toLocaleDateString('de-DE');
        
        return (
          <span className="text-muted-foreground text-sm">{displayValue}</span>
        );
      }
      
      return (
        <Input
          type={type}
          value={task[field] as string}
          onChange={(e) => handleFieldChange(task.id, field, e.target.value)}
          className="h-8"
          placeholder={field === 'duration' ? t('table.durationOptional') : ''}
        />
      );
    }

    if (field === 'progress') {
      // Progress field is not editable for groups and milestones
      if (task.taskType === TaskType.group) {
        const progressValue = parseInt(task[field] as string);
        return (
          <span className="text-muted-foreground">{progressValue}%</span>
        );
      }
      
      if (task.taskType === TaskType.milestone) {
        return (
          <div className="flex items-center space-x-2">
            <Switch
              checked={task.milestoneStatus}
              onCheckedChange={(checked) => handleFieldChange(task.id, 'milestoneStatus', checked)}
            />
            <span className="text-xs">
              {task.milestoneStatus ? t('status.completed') : t('status.pending')}
            </span>
          </div>
        );
      }
      
      return (
        <Input
          type="number"
          min="0"
          max="100"
          value={task[field] as string}
          onChange={(e) => handleFieldChange(task.id, field, e.target.value)}
          className="h-8"
        />
      );
    }

    return (
      <Input
        type={type}
        value={task[field] as string}
        onChange={(e) => handleFieldChange(task.id, field, e.target.value)}
        className="h-8"
      />
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">{t('view.table')}</h3>
        <Button onClick={handleAddNewTask} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          {t('task.new')}
        </Button>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('table.task')}</TableHead>
              <TableHead>{t('table.type')}</TableHead>
              <TableHead>{t('table.group')}</TableHead>
              <TableHead>{t('table.dependency')}</TableHead>
              <TableHead>{t('table.duration')}</TableHead>
              <TableHead>{t('table.startDate')}</TableHead>
              <TableHead>{t('table.endDate')}</TableHead>
              <TableHead>{t('table.resources')}</TableHead>
              <TableHead>{t('table.statusProgress')}</TableHead>
              <TableHead className="w-24">{t('table.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {editableTasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell>
                  <div className="flex items-center space-x-2">
                    {renderEditableCell(task, 'name')}
                    {!task.isEditing && task.taskType === TaskType.task && parseInt(task.progress) === 100 && (
                      <CheckCircle className="h-4 w-4 text-green-600 shrink-0" />
                    )}
                    {!task.isEditing && task.taskType === TaskType.milestone && task.milestoneStatus && (
                      <Check className="h-4 w-4 text-green-600 shrink-0" />
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'taskType', 'select')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'parentId', 'parentSelect')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'predecessorId', 'predecessorSelect')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'duration', 'number')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'startDate', 'date')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'endDate', 'date')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'resources')}
                </TableCell>
                <TableCell>
                  {renderEditableCell(task, 'progress', 'number')}
                </TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    {task.isEditing ? (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleSaveEdit(task.id)}
                          disabled={updateTask.isPending}
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCancelEdit(task.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStartEdit(task.id)}
                        >
                          {t('table.edit')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteTask(task.id)}
                          disabled={deleteTask.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            
            {newTask && (
              <TableRow className="bg-muted/50">
                <TableCell>
                  <Input
                    value={newTask.name}
                    onChange={(e) => handleNewTaskFieldChange('name', e.target.value)}
                    placeholder={t('task.namePlaceholder')}
                    className="h-8"
                  />
                </TableCell>
                <TableCell>
                  <Select
                    value={newTask.taskType}
                    onValueChange={(value: TaskType) => handleNewTaskFieldChange('taskType', value)}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={TaskType.task}>{t('taskType.task')}</SelectItem>
                      <SelectItem value={TaskType.group}>{t('taskType.group')}</SelectItem>
                      <SelectItem value={TaskType.milestone}>{t('taskType.milestone')}</SelectItem>
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  {newTask.taskType === TaskType.group ? (
                    <span className="text-muted-foreground text-sm">-</span>
                  ) : (
                    <Select
                      value={newTask.parentId || 'none'}
                      onValueChange={(value) => handleNewTaskFieldChange('parentId', value === 'none' ? undefined : value)}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t('table.noGroup')}</SelectItem>
                        {projectGroups.map((group) => (
                          <SelectItem key={group.id} value={group.id}>
                            {group.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell>
                  {newTask.taskType !== TaskType.task ? (
                    <span className="text-muted-foreground text-sm">-</span>
                  ) : (
                    <div className="space-y-1">
                      <Select
                        value={newTask.predecessorId || 'none'}
                        onValueChange={(value) => handleNewTaskFieldChange('predecessorId', value === 'none' ? undefined : value)}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t('table.noDependency')}</SelectItem>
                          {getAvailablePredecessors().map((predecessor) => (
                            <SelectItem key={predecessor.id} value={predecessor.id}>
                              {predecessor.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {newTask.predecessorId && (
                        <>
                          <Select
                            value={newTask.dependencyType || DependencyType.finishToStart}
                            onValueChange={(value: DependencyType) => handleNewTaskFieldChange('dependencyType', value)}
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={DependencyType.finishToStart}>{t('dependency.finishToStart')}</SelectItem>
                              <SelectItem value={DependencyType.startToStart}>{t('dependency.startToStart')}</SelectItem>
                              <SelectItem value={DependencyType.finishToFinish}>{t('dependency.finishToFinish')}</SelectItem>
                            </SelectContent>
                          </Select>
                          <Input
                            type="number"
                            min="0"
                            value={newTask.bufferDays}
                            onChange={(e) => handleNewTaskFieldChange('bufferDays', e.target.value)}
                            className="h-8"
                            placeholder={t('table.bufferPlaceholder')}
                          />
                        </>
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  {newTask.taskType === TaskType.group ? (
                    <span className="text-muted-foreground text-sm">{t('table.calculated')}</span>
                  ) : (
                    <Input
                      type="number"
                      value={newTask.duration}
                      onChange={(e) => handleNewTaskFieldChange('duration', e.target.value)}
                      className="h-8"
                      min="1"
                      placeholder={t('table.durationOptional')}
                    />
                  )}
                </TableCell>
                <TableCell>
                  {newTask.taskType === TaskType.group ? (
                    <span className="text-muted-foreground text-sm">{t('table.calculated')}</span>
                  ) : (
                    <Input
                      type="date"
                      value={newTask.startDate}
                      onChange={(e) => handleNewTaskFieldChange('startDate', e.target.value)}
                      className="h-8"
                    />
                  )}
                </TableCell>
                <TableCell>
                  {newTask.taskType === TaskType.group ? (
                    <span className="text-muted-foreground text-sm">{t('table.calculated')}</span>
                  ) : (
                    <Input
                      type="date"
                      value={newTask.endDate}
                      onChange={(e) => handleNewTaskFieldChange('endDate', e.target.value)}
                      className="h-8"
                      placeholder={t('table.endDateOptional')}
                    />
                  )}
                </TableCell>
                <TableCell>
                  <Input
                    value={newTask.resources}
                    onChange={(e) => handleNewTaskFieldChange('resources', e.target.value)}
                    placeholder={t('table.resourcesPlaceholder')}
                    className="h-8"
                  />
                </TableCell>
                <TableCell>
                  {newTask.taskType === TaskType.group ? (
                    <span className="text-muted-foreground text-sm">{t('table.calculated')}</span>
                  ) : newTask.taskType === TaskType.milestone ? (
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={newTask.milestoneStatus}
                        onCheckedChange={(checked) => handleNewTaskFieldChange('milestoneStatus', checked)}
                      />
                      <span className="text-xs">
                        {newTask.milestoneStatus ? t('status.completed') : t('status.pending')}
                      </span>
                    </div>
                  ) : (
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={newTask.progress}
                      onChange={(e) => handleNewTaskFieldChange('progress', e.target.value)}
                      className="h-8"
                    />
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center space-x-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleSaveNewTask}
                      disabled={addTask.isPending}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={handleCancelNewTask}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {editableTasks.length === 0 && !newTask && (
        <div className="text-center py-8 text-muted-foreground">
          <p>{t('table.noTasks')}</p>
          <p className="text-sm">{t('table.noTasksDescription')}</p>
        </div>
      )}
    </div>
  );
}

