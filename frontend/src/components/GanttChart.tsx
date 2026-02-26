import React, { useMemo, useState, useRef, useCallback, useEffect } from 'react';
import { Task, TaskType, DependencyType, Project, Currency } from '../backend';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable';
import { Calendar, Users, Target, CheckCircle, ChevronLeft, ChevronRight, Check, Clock, Download, FileText, ZoomIn, ZoomOut, Euro, DollarSign, PoundSterling, ArrowRight, Timer } from 'lucide-react';
import { convertDurationToDays, formatDate } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

interface GanttChartProps {
  tasks: Task[];
  project?: Project | null;
}

interface TimelineHeader {
  start: Date;
  end: Date;
  widthPx: number;
  label: string;
  isWeekend?: boolean;
}

type TimeScale = 'days' | 'weeks' | 'months' | 'quarters';

interface TaskPosition {
  leftPx: number;
  widthPx: number;
  startDate: Date;
  endDate: Date;
  centerX: number;
  rightX: number;
}

interface DependencyTag {
  taskId: string;
  predecessorName: string;
  dependencyType: DependencyType;
  bufferDays: number;
  color: string;
}

const ROW_HEIGHT = 60; // Fixed row height for perfect alignment

// Color palette for dependency tags - vibrant and distinct colors
const DEPENDENCY_COLORS = [
  '#3b82f6', // blue-500
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#ef4444', // red-500
  '#8b5cf6', // violet-500
  '#06b6d4', // cyan-500
  '#84cc16', // lime-500
  '#f97316', // orange-500
  '#ec4899', // pink-500
  '#6366f1', // indigo-500
];

export default function GanttChart({ tasks, project }: GanttChartProps) {
  const { t } = useLanguage();
  const [timeScale, setTimeScale] = useState<TimeScale>('weeks');
  const [zoomLevel, setZoomLevel] = useState<number>(100); // 100% = normal zoom
  const [hasInitiallyScrolled, setHasInitiallyScrolled] = useState(false); // Track if we've done initial scroll
  const chartRef = useRef<HTMLDivElement>(null);
  const timelineHeaderRef = useRef<HTMLDivElement>(null);
  const timelineContentRef = useRef<HTMLDivElement>(null);

  // Helper function to check if a date is a weekend (Saturday or Sunday)
  const isWeekend = (date: Date): boolean => {
    const dayOfWeek = date.getDay();
    return dayOfWeek === 0 || dayOfWeek === 6; // Sunday = 0, Saturday = 6
  };

  // Helper functions defined before useMemo
  const findLongestPath = (tasks: Task[]): string[] => {
    // Simple longest path calculation
    // In practice, this would use proper CPM algorithms
    const taskMap = new Map(tasks.map(t => [t.id, t]));
    let longestPath: string[] = [];
    let maxDuration = 0;
    
    // Find the task with the latest end date and trace back
    const latestTask = tasks.reduce((latest, current) => 
      Number(current.endDate) > Number(latest.endDate) ? current : latest
    );
    
    // Trace back through dependencies
    const path: string[] = [];
    let currentTask: Task | undefined = latestTask;
    
    while (currentTask) {
      path.unshift(currentTask.id);
      if (currentTask.predecessorId) {
        currentTask = taskMap.get(currentTask.predecessorId);
      } else {
        break;
      }
    }
    
    return path;
  };

  // Calculate critical path using CPM algorithm
  const calculateCriticalPath = (tasks: Task[]): Set<string> => {
    const criticalTasks = new Set<string>();
    
    // Simple critical path calculation based on dependencies
    // In a real implementation, this would use forward and backward pass algorithms
    const taskMap = new Map(tasks.map(t => [t.id, t]));
    const visited = new Set<string>();
    
    // Find tasks with no successors (end tasks)
    const endTasks = tasks.filter(task => 
      !tasks.some(t => t.predecessorId === task.id)
    );
    
    // For now, mark the longest path as critical
    // This is a simplified version - a full CPM implementation would be more complex
    const longestPath = findLongestPath(tasks);
    longestPath.forEach(taskId => criticalTasks.add(taskId));
    
    return criticalTasks;
  };

  const getCurrencySymbol = (currency: Currency) => {
    switch (currency) {
      case Currency.eur:
        return 'EUR';
      case Currency.usd:
        return 'USD';
      case Currency.gbp:
        return 'GBP';
      case Currency.chf:
        return 'CHF';
      default:
        return 'EUR';
    }
  };

  const formatBudget = (budget: bigint, currency: Currency) => {
    const amount = Number(budget);
    const symbol = getCurrencySymbol(currency);
    return `${symbol} ${amount.toLocaleString('de-DE')}`;
  };

  const formatProjectDate = (dateNs: bigint) => {
    const date = new Date(Number(dateNs) / 1000000);
    return date.toLocaleDateString('de-DE');
  };

  const chartData = useMemo(() => {
    if (tasks.length === 0) return null;

    // Hierarchical sorting: Groups as parent entries with their children directly underneath
    const sortedTasks: Task[] = [];
    
    // First, get all groups sorted by start date
    const groups = tasks
      .filter(task => task.taskType === TaskType.group)
      .sort((a, b) => Number(a.startDate) - Number(b.startDate));
    
    // Then get all tasks/milestones without parent (not belonging to any group)
    const orphanTasks = tasks
      .filter(task => task.taskType !== TaskType.group && !task.parentId)
      .sort((a, b) => {
        // Sort by start date first
        const dateComparison = Number(a.startDate) - Number(b.startDate);
        if (dateComparison !== 0) return dateComparison;
        
        // Then by type priority: task, milestone
        const getTypePriority = (taskType: TaskType) => {
          if (taskType === TaskType.task) return 1;
          if (taskType === TaskType.milestone) return 2;
          return 1;
        };
        
        return getTypePriority(a.taskType) - getTypePriority(b.taskType);
      });

    // Build the hierarchical structure
    for (const group of groups) {
      // Add the group
      sortedTasks.push(group);
      
      // Add all tasks and milestones that belong to this group, sorted by start date
      const groupChildren = tasks
        .filter(task => task.parentId === group.id)
        .sort((a, b) => {
          // Sort by start date first
          const dateComparison = Number(a.startDate) - Number(b.startDate);
          if (dateComparison !== 0) return dateComparison;
          
          // Then by type priority: task, milestone
          const getTypePriority = (taskType: TaskType) => {
            if (taskType === TaskType.task) return 1;
            if (taskType === TaskType.milestone) return 2;
            return 1;
          };
          
          return getTypePriority(a.taskType) - getTypePriority(b.taskType);
        });
      
      sortedTasks.push(...groupChildren);
    }
    
    // Add orphan tasks/milestones at the end
    sortedTasks.push(...orphanTasks);

    // Find the overall project timeline
    const minStart = Math.min(...tasks.map(t => Number(t.startDate)));
    const maxEnd = Math.max(...tasks.map(t => Number(t.endDate)));
    
    const startDate = new Date(minStart / 1000000);
    const endDate = new Date(maxEnd / 1000000);
    
    // Normalize dates to start of day
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);
    
    // Calculate total project duration in days (inclusive)
    const totalDays = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Calculate critical path
    const criticalPath = calculateCriticalPath(tasks);

    return {
      tasks: sortedTasks,
      startDate,
      endDate,
      totalDays,
      criticalPath,
    };
  }, [tasks]);

  // Calculate optimal time scale for PDF export based on project duration and task count
  const calculateOptimalTimeScale = (totalDays: number, taskCount: number): TimeScale => {
    // For PDF export, we need to fit everything on one page
    // Consider both time span and number of tasks
    
    if (totalDays <= 30 && taskCount <= 15) {
      return 'days'; // Short projects with few tasks can use daily view
    } else if (totalDays <= 120 && taskCount <= 25) {
      return 'weeks'; // Medium projects use weekly view
    } else if (totalDays <= 365 && taskCount <= 35) {
      return 'months'; // Long projects use monthly view
    } else {
      return 'quarters'; // Very long projects use quarterly view
    }
  };

  // Calculate pixel-based positioning for precise alignment with zoom
  const getPixelWidth = (timeScale: TimeScale, isForPrint: boolean = false): number => {
    const zoomMultiplier = isForPrint ? 1 : (zoomLevel / 100);
    
    if (isForPrint) {
      // Compressed widths for PDF export to fit on one page
      switch (timeScale) {
        case 'days': return 25; // Reduced from 40px
        case 'weeks': return 80; // Reduced from 120px
        case 'months': return 120; // Reduced from 200px
        case 'quarters': return 200; // Reduced from 300px
        default: return 80;
      }
    } else {
      // Normal widths for screen display with zoom
      switch (timeScale) {
        case 'days': return 40 * zoomMultiplier; // 40px per day
        case 'weeks': return 120 * zoomMultiplier; // 120px per week
        case 'months': return 200 * zoomMultiplier; // 200px per month
        case 'quarters': return 300 * zoomMultiplier; // 300px per quarter
        default: return 120 * zoomMultiplier;
      }
    }
  };

  const getTaskPosition = (task: Task, isForPrint: boolean = false): TaskPosition => {
    if (!chartData) return { leftPx: 0, widthPx: 0, startDate: new Date(), endDate: new Date(), centerX: 0, rightX: 0 };
    
    const taskStart = new Date(Number(task.startDate) / 1000000);
    const taskEnd = new Date(Number(task.endDate) / 1000000);
    
    // Normalize to start of day for consistent calculations
    taskStart.setHours(0, 0, 0, 0);
    taskEnd.setHours(0, 0, 0, 0);
    
    const startOffset = Math.floor((taskStart.getTime() - chartData.startDate.getTime()) / (1000 * 60 * 60 * 24));
    const duration = Math.floor((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    
    const currentTimeScale = isForPrint ? calculateOptimalTimeScale(chartData.totalDays, chartData.tasks.length) : timeScale;
    const pixelPerDay = getPixelWidth(currentTimeScale, isForPrint) / (
      currentTimeScale === 'days' ? 1 : 
      currentTimeScale === 'weeks' ? 7 : 
      currentTimeScale === 'months' ? 30 :
      currentTimeScale === 'quarters' ? 90 : 7
    );
    
    const leftPx = startOffset * pixelPerDay;
    const widthPx = Math.max(duration * pixelPerDay, 8); // Minimum 8px width
    const centerX = leftPx + (widthPx / 2);
    const rightX = leftPx + widthPx;
    
    return { leftPx, widthPx, startDate: taskStart, endDate: taskEnd, centerX, rightX };
  };

  // Generate dependency tags for tasks with dependencies
  const getDependencyTags = (): DependencyTag[] => {
    if (!chartData) return [];
    
    const tags: DependencyTag[] = [];
    const taskMap = new Map(chartData.tasks.map(t => [t.id, t]));
    
    chartData.tasks.forEach((task, index) => {
      if (task.predecessorId && task.dependencyType) {
        const predecessor = taskMap.get(task.predecessorId);
        if (predecessor) {
          const colorIndex = index % DEPENDENCY_COLORS.length;
          tags.push({
            taskId: task.id,
            predecessorName: predecessor.name,
            dependencyType: task.dependencyType,
            bufferDays: Number(task.bufferDays),
            color: DEPENDENCY_COLORS[colorIndex],
          });
        }
      }
    });
    
    return tags;
  };

  const getTodayPosition = (isForPrint: boolean = false): number => {
    if (!chartData) return -1;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Check if today is within the project timeline
    if (today < chartData.startDate || today > chartData.endDate) {
      return -1; // Today is outside the project timeline
    }
    
    const todayOffset = Math.floor((today.getTime() - chartData.startDate.getTime()) / (1000 * 60 * 60 * 24));
    const currentTimeScale = isForPrint ? calculateOptimalTimeScale(chartData.totalDays, chartData.tasks.length) : timeScale;
    const pixelPerDay = getPixelWidth(currentTimeScale, isForPrint) / (
      currentTimeScale === 'days' ? 1 : 
      currentTimeScale === 'weeks' ? 7 : 
      currentTimeScale === 'months' ? 30 :
      currentTimeScale === 'quarters' ? 90 : 7
    );
    
    return todayOffset * pixelPerDay;
  };

  const generateTimelineHeader = (isForPrint: boolean = false): { headers: TimelineHeader[], totalWidth: number } => {
    if (!chartData) return { headers: [], totalWidth: 0 };
    
    const headers: TimelineHeader[] = [];
    let current = new Date(chartData.startDate);
    const currentTimeScale = isForPrint ? calculateOptimalTimeScale(chartData.totalDays, chartData.tasks.length) : timeScale;
    const pixelWidth = getPixelWidth(currentTimeScale, isForPrint);
    
    while (current <= chartData.endDate) {
      let periodStart = new Date(current);
      let periodEnd = new Date(current);
      let label = '';
      
      switch (currentTimeScale) {
        case 'days':
          // Each day is one period
          periodEnd = new Date(periodStart);
          label = periodStart.toLocaleDateString('de-DE', { 
            day: '2-digit', 
            month: '2-digit',
            ...(chartData.totalDays > 31 ? {} : { year: '2-digit' })
          });
          current.setDate(current.getDate() + 1);
          break;
          
        case 'weeks':
          // Start of week (Monday)
          const dayOfWeek = periodStart.getDay();
          const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
          periodStart.setDate(periodStart.getDate() - daysToMonday);
          
          // Ensure we don't go before project start
          if (periodStart < chartData.startDate) {
            periodStart = new Date(chartData.startDate);
          }
          
          periodEnd = new Date(periodStart);
          periodEnd.setDate(periodEnd.getDate() + 6);
          
          // Ensure we don't go beyond project end
          if (periodEnd > chartData.endDate) {
            periodEnd = new Date(chartData.endDate);
          }
          
          label = `KW ${getWeekNumber(periodStart)}`;
          
          // Move to next week
          current = new Date(periodEnd);
          current.setDate(current.getDate() + 1);
          break;
          
        case 'months':
          // Start of month
          periodStart = new Date(periodStart.getFullYear(), periodStart.getMonth(), 1);
          
          // Ensure we don't go before project start
          if (periodStart < chartData.startDate) {
            periodStart = new Date(chartData.startDate);
          }
          
          // End of month
          periodEnd = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0);
          
          // Ensure we don't go beyond project end
          if (periodEnd > chartData.endDate) {
            periodEnd = new Date(chartData.endDate);
          }
          
          label = periodStart.toLocaleDateString('de-DE', { 
            month: 'short', 
            year: 'numeric' 
          });
          
          // Move to next month
          current = new Date(periodEnd);
          current.setDate(current.getDate() + 1);
          break;

        case 'quarters':
          // Start of quarter
          const quarter = Math.floor(periodStart.getMonth() / 3);
          periodStart = new Date(periodStart.getFullYear(), quarter * 3, 1);
          
          // Ensure we don't go before project start
          if (periodStart < chartData.startDate) {
            periodStart = new Date(chartData.startDate);
          }
          
          // End of quarter
          periodEnd = new Date(periodStart.getFullYear(), quarter * 3 + 3, 0);
          
          // Ensure we don't go beyond project end
          if (periodEnd > chartData.endDate) {
            periodEnd = new Date(chartData.endDate);
          }
          
          label = `Q${quarter + 1} ${periodStart.getFullYear()}`;
          
          // Move to next quarter
          current = new Date(periodEnd);
          current.setDate(current.getDate() + 1);
          break;
      }
      
      // Calculate the actual period within project bounds
      const actualStart = periodStart < chartData.startDate ? chartData.startDate : periodStart;
      const actualEnd = periodEnd > chartData.endDate ? chartData.endDate : periodEnd;
      
      const periodDays = Math.floor((actualEnd.getTime() - actualStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      const pixelPerDay = pixelWidth / (
        currentTimeScale === 'days' ? 1 : 
        currentTimeScale === 'weeks' ? 7 : 
        currentTimeScale === 'months' ? 30 :
        currentTimeScale === 'quarters' ? 90 : 7
      );
      const widthPx = periodDays * pixelPerDay;
      
      // Check if this period contains weekends (only relevant for daily view)
      const containsWeekend = currentTimeScale === 'days' && isWeekend(actualStart);
      
      headers.push({
        start: actualStart,
        end: actualEnd,
        widthPx,
        label,
        isWeekend: containsWeekend,
      });
      
      // Safety check to prevent infinite loops
      if (current > chartData.endDate) break;
    }
    
    const totalWidth = headers.reduce((sum, header) => sum + header.widthPx, 0);
    return { headers, totalWidth };
  };

  const getWeekNumber = (date: Date): number => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  };

  const generateWeekendColumns = (isForPrint: boolean = false): { leftPx: number; widthPx: number }[] => {
    if (!chartData) return [];
    
    const weekendColumns: { leftPx: number; widthPx: number }[] = [];
    const currentTimeScale = isForPrint ? calculateOptimalTimeScale(chartData.totalDays, chartData.tasks.length) : timeScale;
    
    // Only show weekend highlighting for daily and weekly views
    if (currentTimeScale !== 'days' && currentTimeScale !== 'weeks') {
      return weekendColumns;
    }
    
    const pixelPerDay = getPixelWidth(currentTimeScale, isForPrint) / (
      currentTimeScale === 'days' ? 1 : 
      currentTimeScale === 'weeks' ? 7 : 
      currentTimeScale === 'months' ? 30 :
      currentTimeScale === 'quarters' ? 90 : 7
    );
    
    let current = new Date(chartData.startDate);
    let dayOffset = 0;
    
    while (current <= chartData.endDate) {
      if (isWeekend(current)) {
        const leftPx = dayOffset * pixelPerDay;
        const widthPx = pixelPerDay;
        weekendColumns.push({ leftPx, widthPx });
      }
      
      current.setDate(current.getDate() + 1);
      dayOffset++;
    }
    
    return weekendColumns;
  };

  const getDependencyTypeLabel = (type: DependencyType): string => {
    switch (type) {
      case DependencyType.finishToStart:
        return t('dependency.finishToStart');
      case DependencyType.startToStart:
        return t('dependency.startToStart');
      case DependencyType.finishToFinish:
        return t('dependency.finishToFinish');
      default:
        return t('dependency.finishToStart');
    }
  };

  const generatePrintableGanttChart = (): string => {
    if (!chartData) return '';
    
    // Use optimal time scale for print
    const printTimeScale = calculateOptimalTimeScale(chartData.totalDays, chartData.tasks.length);
    const { headers: timelineHeaders, totalWidth } = generateTimelineHeader(true);
    const dependencyTags = getDependencyTags();
    const todayPosition = getTodayPosition(true);
    const weekendColumns = generateWeekendColumns(true);
    
    // Compressed row height for PDF to fit more content
    const printRowHeight = Math.max(35, Math.min(50, 400 / chartData.tasks.length)); // Dynamic row height based on task count
    
    // Generate weekend columns HTML for print
    const weekendColumnsHTML = weekendColumns.map((column, index) => `
      <div style="position: absolute; top: 0; bottom: 0; left: ${column.leftPx}px; width: ${column.widthPx}px; background-color: rgba(156, 163, 175, 0.1); z-index: 1; pointer-events: none;"></div>
    `).join('');
    
    // Generate task list HTML
    const taskListHTML = chartData.tasks.map((task, index) => {
      const isMilestone = task.taskType === TaskType.milestone;
      const isTaskCompleted = task.taskType === TaskType.task && Number(task.progress) === 100;
      const isMilestoneCompleted = task.taskType === TaskType.milestone && task.milestoneStatus === true;
      const isGroup = task.taskType === TaskType.group;
      const isChildTask = task.parentId !== undefined && task.parentId !== null;
      const isCritical = chartData.criticalPath.has(task.id);
      const taskDuration = convertDurationToDays(task.duration);
      
      // Get dependency tag for this task
      const dependencyTag = dependencyTags.find(tag => tag.taskId === task.id);
      
      return `
        <div class="gantt-task-list-row ${isChildTask ? 'bg-gray-50' : ''} ${isCritical ? 'bg-red-50' : ''}" style="height: ${printRowHeight}px; border-bottom: 1px solid #e5e7eb; padding: 8px; display: flex; flex-direction: column; justify-content: center;">
          <div class="flex items-center space-x-2 mb-1 ${isChildTask ? 'ml-4' : ''}">
            <span class="inline-flex items-center px-2 py-1 text-xs font-medium rounded-md border ${isCritical ? 'border-red-500 text-red-600' : 'border-gray-300 text-gray-700'}">
              ${task.taskType === TaskType.task ? '📅' : task.taskType === TaskType.group ? '👥' : '🎯'}
            </span>
            <span class="font-medium text-xs ${isGroup ? 'font-semibold' : ''} ${isCritical ? 'text-red-600 font-semibold' : ''}" style="line-height: 1.2;">
              ${task.name}${isCritical ? ' (Kritisch)' : ''}
            </span>
            ${isTaskCompleted ? '<span class="text-green-600">✓</span>' : ''}
            ${isMilestoneCompleted ? '<span class="text-green-600">✓</span>' : ''}
            ${dependencyTag ? `
              <span class="inline-flex items-center px-2 py-1 text-xs font-medium rounded-md" style="background-color: ${dependencyTag.color}20; color: ${dependencyTag.color}; border: 1px solid ${dependencyTag.color};">
                <span style="margin-right: 4px;">→</span>
                ${dependencyTag.predecessorName}
                ${dependencyTag.bufferDays > 0 ? ` (+${dependencyTag.bufferDays}d)` : ''}
              </span>
            ` : ''}
          </div>
          <div class="text-xs text-gray-600 ${isChildTask ? 'ml-4' : ''}" style="line-height: 1.1;">
            <span>${taskDuration} Tag${taskDuration !== 1 ? 'e' : ''}</span>
            <span> • </span>
            <span>
              ${isMilestone ? 
                (task.milestoneStatus ? '<span class="text-green-600">Erledigt</span>' : '<span class="text-orange-600">Pendent</span>') :
                `${Math.round(Number(task.progress))}%`
              }
            </span>
            ${task.resources.length > 0 ? `<span> • ${task.resources.join(', ')}</span>` : ''}
          </div>
        </div>
      `;
    }).join('');
    
    // Generate timeline header HTML
    const timelineHeaderHTML = timelineHeaders.map((header, index) => `
      <div class="gantt-header-cell ${header.isWeekend ? 'weekend-header' : ''}" style="width: ${header.widthPx}px; border-right: 1px solid #e5e7eb; display: flex; flex-direction: column; justify-content: center; align-items: center; padding: 6px 2px; font-size: 10px; text-align: center; height: 100%; ${header.isWeekend ? 'background-color: rgba(156, 163, 175, 0.15);' : ''}">
        <div class="font-medium">${header.label}</div>
        ${printTimeScale === 'weeks' || printTimeScale === 'months' || printTimeScale === 'quarters' ? `
          <div class="text-gray-600" style="font-size: 9px;">
            ${header.start.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}${header.start.getTime() !== header.end.getTime() ? ` - ${header.end.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}` : ''}
          </div>
        ` : ''}
      </div>
    `).join('');
    
    // Generate task bars HTML
    const taskBarsHTML = chartData.tasks.map((task, index) => {
      const position = getTaskPosition(task, true);
      const isMilestone = task.taskType === TaskType.milestone;
      const isTaskCompleted = task.taskType === TaskType.task && Number(task.progress) === 100;
      const isMilestoneCompleted = task.taskType === TaskType.milestone && task.milestoneStatus === true;
      const isGroup = task.taskType === TaskType.group;
      const isChildTask = task.parentId !== undefined && task.parentId !== null;
      const isCritical = chartData.criticalPath.has(task.id);
      
      // Get dependency tag for this task
      const dependencyTag = dependencyTags.find(tag => tag.taskId === task.id);
      
      const getTaskColor = (taskType: TaskType, isCritical: boolean = false) => {
        if (isCritical) return '#ef4444'; // red-500
        if (taskType === TaskType.task) return '#10b981'; // emerald-500
        if (taskType === TaskType.group) return '#3b82f6'; // blue-500
        if (taskType === TaskType.milestone) return '#f59e0b'; // amber-500
        return '#10b981';
      };
      
      return `
        <div class="gantt-task-row ${isChildTask ? 'bg-gray-50' : ''} ${isCritical ? 'bg-red-50' : ''}" style="height: ${printRowHeight}px; border-bottom: 1px solid #e5e7eb; display: flex; align-items: center; position: relative;">
          <div class="relative h-full p-1" style="width: 100%;">
            <div class="relative h-4" style="top: 50%; transform: translateY(-50%);">
              ${isMilestone ? `
                <div style="position: absolute; left: ${position.leftPx}px; width: 12px; height: 12px; background-color: ${getTaskColor(task.taskType, isCritical)}; transform: translateY(-50%) rotate(45deg); top: 50%; border: 1px solid white; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1); ${isMilestoneCompleted ? 'box-shadow: 0 0 0 2px #10b981;' : ''} ${isCritical ? 'box-shadow: 0 0 0 2px #ef4444;' : ''}" title="${task.name} - ${formatDate(task.startDate)} - ${task.milestoneStatus ? 'Erledigt' : 'Pendent'}${isCritical ? ' (Kritischer Pfad)' : ''}"></div>
              ` : `
                <div style="position: absolute; left: ${position.leftPx}px; width: ${position.widthPx}px; height: 12px; border-radius: 3px; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1); border: 1px solid rgba(255, 255, 255, 0.2); top: 50%; transform: translateY(-50%);">
                  <div style="height: 100%; background-color: ${getTaskColor(task.taskType, isCritical)}; opacity: 0.3; border-radius: 3px;"></div>
                  <div style="position: absolute; top: 0; left: 0; height: 100%; background-color: ${getTaskColor(task.taskType, isCritical)}; border-radius: 3px; width: ${Math.round(Number(task.progress))}%; ${isTaskCompleted ? 'box-shadow: 0 0 0 1px #10b981;' : ''} ${isCritical ? 'box-shadow: 0 0 0 1px #ef4444;' : ''}" title="${task.name} - ${formatDate(task.startDate)} bis ${formatDate(task.endDate)} - ${Math.round(Number(task.progress))}%${isTaskCompleted ? ' (Abgeschlossen)' : ''}${isCritical ? ' (Kritischer Pfad)' : ''}"></div>
                  ${isGroup ? `
                    <div style="position: absolute; left: 0; top: 50%; transform: translateY(-50%) translateX(-3px);">
                      <span style="color: white; font-size: 10px;">◀</span>
                    </div>
                    <div style="position: absolute; right: 0; top: 50%; transform: translateY(-50%) translateX(3px);">
                      <span style="color: white; font-size: 10px;">▶</span>
                    </div>
                  ` : ''}
                </div>
              `}
              ${dependencyTag ? `
                <div style="position: absolute; left: ${position.leftPx + position.widthPx + 8}px; top: 50%; transform: translateY(-50%); z-index: 10;">
                  <span style="display: inline-flex; align-items: center; padding: 2px 6px; font-size: 10px; font-weight: 500; border-radius: 4px; background-color: ${dependencyTag.color}20; color: ${dependencyTag.color}; border: 1px solid ${dependencyTag.color};">
                    <span style="margin-right: 2px;">→</span>
                    ${dependencyTag.predecessorName}
                    ${dependencyTag.bufferDays > 0 ? ` (+${dependencyTag.bufferDays}d)` : ''}
                  </span>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');
    
    return `
      <div style="display: flex; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; min-height: 300px;">
        <!-- Task List Panel -->
        <div style="width: 35%; min-width: 250px; display: flex; flex-direction: column;">
          <!-- Task List Header -->
          <div style="height: 50px; background-color: #f9fafb; border-bottom: 1px solid #e5e7eb; padding: 8px; display: flex; align-items: center;">
            <span style="font-weight: 500; font-size: 12px;">Aufgabe</span>
          </div>
          
          <!-- Task List Content -->
          <div style="flex: 1;">
            ${taskListHTML}
          </div>
        </div>

        <!-- Timeline Panel -->
        <div style="flex: 1; display: flex; flex-direction: column;">
          <!-- Timeline Header -->
          <div style="height: 50px; background-color: #f9fafb; border-bottom: 1px solid #e5e7eb; display: flex;">
            ${timelineHeaderHTML}
          </div>

          <!-- Timeline Content -->
          <div style="flex: 1; position: relative;">
            <!-- Weekend Columns -->
            ${weekendColumnsHTML}
            
            ${todayPosition >= 0 ? `
              <div style="position: absolute; top: 0; bottom: 0; width: 2px; background-color: #ef4444; z-index: 20; left: ${todayPosition}px;" title="Heute: ${new Date().toLocaleDateString('de-DE')}">
                <div style="position: absolute; top: -6px; left: -5px; width: 12px; height: 12px; background-color: #ef4444; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                  <div style="width: 6px; height: 6px; background-color: white; border-radius: 50%;"></div>
                </div>
              </div>
            ` : ''}

            <!-- Task Bars -->
            <div style="width: ${totalWidth}px;">
              ${taskBarsHTML}
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const exportToPDF = async () => {
    if (!chartData) return;
    
    try {
      // Generate the printable Gantt chart HTML with automatic scaling
      const ganttChartHTML = generatePrintableGanttChart();
      const optimalTimeScale = calculateOptimalTimeScale(chartData.totalDays, chartData.tasks.length);
      
      // Create a new window for printing
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert('Popup-Blocker verhindert den PDF-Export. Bitte erlauben Sie Popups für diese Seite.');
        return;
      }
      
      // Create a complete HTML document for printing with enhanced styling and automatic scaling
      const printHTML = `
        <!DOCTYPE html>
        <html lang="de">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Gantt-Diagramm Export - ${project?.name || 'Projekt'} - ${new Date().toLocaleDateString('de-DE')}</title>
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
              line-height: 1.3;
              color: #1f2937;
              background: white;
              margin: 0;
              padding: 15px;
              font-size: 11px;
            }
            
            .print-header {
              margin-bottom: 20px;
              border-bottom: 2px solid #e5e7eb;
              padding-bottom: 15px;
            }
            
            .print-header h1 {
              font-size: 22px;
              font-weight: 700;
              color: #111827;
              margin-bottom: 6px;
            }
            
            .print-header .meta {
              display: flex;
              justify-content: space-between;
              align-items: center;
              font-size: 12px;
              color: #6b7280;
            }
            
            .project-summary {
              background: #f9fafb;
              border: 1px solid #e5e7eb;
              border-radius: 6px;
              padding: 12px;
              margin-bottom: 20px;
            }
            
            .project-summary h2 {
              font-size: 16px;
              font-weight: 600;
              margin-bottom: 10px;
              color: #374151;
            }
            
            .summary-grid {
              display: grid;
              grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
              gap: 12px;
            }
            
            .summary-item {
              display: flex;
              justify-content: space-between;
              align-items: center;
              padding: 6px 0;
              border-bottom: 1px solid #e5e7eb;
              font-size: 11px;
            }
            
            .summary-item:last-child {
              border-bottom: none;
            }
            
            .summary-label {
              font-weight: 500;
              color: #374151;
            }
            
            .summary-value {
              font-weight: 600;
              color: #111827;
            }
            
            .gantt-container {
              margin-bottom: 20px;
              page-break-inside: avoid;
              transform-origin: top left;
            }
            
            .legend {
              background: #f9fafb;
              border: 1px solid #e5e7eb;
              border-radius: 6px;
              padding: 15px;
              margin-top: 20px;
            }
            
            .legend h3 {
              font-size: 14px;
              font-weight: 600;
              margin-bottom: 12px;
              color: #374151;
            }
            
            .legend-grid {
              display: grid;
              grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
              gap: 8px;
            }
            
            .legend-item {
              display: flex;
              align-items: center;
              gap: 6px;
              font-size: 11px;
            }
            
            .legend-color {
              width: 12px;
              height: 12px;
              border-radius: 3px;
              flex-shrink: 0;
            }
            
            .legend-diamond {
              width: 12px;
              height: 12px;
              transform: rotate(45deg);
              flex-shrink: 0;
            }
            
            .legend-tag {
              display: inline-flex;
              align-items: center;
              padding: 2px 6px;
              font-size: 10px;
              border-radius: 4px;
              background-color: #3b82f620;
              color: #3b82f6;
              border: 1px solid #3b82f6;
              flex-shrink: 0;
            }
            
            .weekend-header {
              background-color: rgba(156, 163, 175, 0.15) !important;
            }
            
            @media print {
              body {
                margin: 0;
                padding: 10mm;
                font-size: 10px;
              }
              
              .print-header h1 {
                font-size: 20px;
              }
              
              .gantt-container {
                page-break-inside: avoid;
                break-inside: avoid;
                ${chartData.tasks.length > 20 || chartData.totalDays > 180 ? 'transform: scale(0.85);' : ''}
                ${chartData.tasks.length > 30 || chartData.totalDays > 365 ? 'transform: scale(0.75);' : ''}
              }
              
              .legend {
                page-break-before: avoid;
                break-before: avoid;
              }
              
              .weekend-header {
                background-color: rgba(156, 163, 175, 0.15) !important;
                print-color-adjust: exact !important;
                -webkit-print-color-adjust: exact !important;
              }
              
              @page {
                margin: 10mm;
                size: A4 landscape;
              }
            }
          </style>
        </head>
        <body>
          <div class="print-header">
            <h1>Gantt-Diagramm${project ? ` - ${project.name}` : ''}</h1>
            <div class="meta">
              <span>Exportiert am: ${new Date().toLocaleDateString('de-DE', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}</span>
              <span>Zeitskala: ${optimalTimeScale === 'days' ? 'Tage' : optimalTimeScale === 'weeks' ? 'Wochen' : optimalTimeScale === 'months' ? 'Monate' : 'Quartale'} (automatisch angepasst)</span>
            </div>
          </div>
          
          <div class="project-summary">
            <h2>Projektübersicht</h2>
            <div class="summary-grid">
              ${project ? `
                <div class="summary-item">
                  <span class="summary-label">Projektname:</span>
                  <span class="summary-value">${project.name}</span>
                </div>
                ${project.description ? `
                  <div class="summary-item">
                    <span class="summary-label">Beschreibung:</span>
                    <span class="summary-value">${project.description}</span>
                  </div>
                ` : ''}
                <div class="summary-item">
                  <span class="summary-label">Auftragsdatum:</span>
                  <span class="summary-value">${formatProjectDate(project.orderDate)}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Budget:</span>
                  <span class="summary-value">${formatBudget(project.budget, project.currency)}</span>
                </div>
                <div class="summary-item">
                  <span class="summary-label">Projekt-Laufzeit:</span>
                  <span class="summary-value">${formatProjectDate(project.startDate)} - ${formatProjectDate(project.endDate)}</span>
                </div>
              ` : ''}
              <div class="summary-item">
                <span class="summary-label">Aufgaben-Zeitraum:</span>
                <span class="summary-value">${chartData.startDate.toLocaleDateString('de-DE')} - ${chartData.endDate.toLocaleDateString('de-DE')}</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">Aufgaben-Dauer:</span>
                <span class="summary-value">${chartData.totalDays} Tage</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">Anzahl Aufgaben:</span>
                <span class="summary-value">${tasks.filter(t => t.taskType === TaskType.task).length}</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">Anzahl Gruppen:</span>
                <span class="summary-value">${tasks.filter(t => t.taskType === TaskType.group).length}</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">Anzahl Meilensteine:</span>
                <span class="summary-value">${tasks.filter(t => t.taskType === TaskType.milestone).length}</span>
              </div>
              <div class="summary-item">
                <span class="summary-label">Kritische Aufgaben:</span>
                <span class="summary-value">${chartData.criticalPath.size}</span>
              </div>
            </div>
          </div>
          
          <div class="gantt-container">
            ${ganttChartHTML}
          </div>
          
          <div class="legend">
            <h3>Legende</h3>
            <div class="legend-grid">
              <div class="legend-item">
                <div class="legend-color" style="background-color: #10b981;"></div>
                <span>Aufgaben</span>
              </div>
              <div class="legend-item">
                <div class="legend-color" style="background-color: #3b82f6; position: relative;">
                  <span style="position: absolute; left: 0; top: 50%; transform: translateY(-50%) translateX(-1px); color: white; font-size: 6px;">◀</span>
                  <span style="position: absolute; right: 0; top: 50%; transform: translateY(-50%) translateX(1px); color: white; font-size: 6px;">▶</span>
                </div>
                <span>Aufgabengruppen</span>
              </div>
              <div class="legend-item">
                <div class="legend-diamond" style="background-color: #f59e0b;"></div>
                <span>Meilensteine</span>
              </div>
              <div class="legend-item">
                <div class="legend-color" style="background-color: #ef4444;"></div>
                <span>Kritischer Pfad</span>
              </div>
              <div class="legend-item">
                <div style="width: 2px; height: 12px; background-color: #ef4444; flex-shrink: 0;"></div>
                <span>Heute</span>
              </div>
              <div class="legend-item">
                <div class="legend-color" style="background-color: rgba(156, 163, 175, 0.2);"></div>
                <span>Wochenenden</span>
              </div>
              <div class="legend-item">
                <span style="color: #10b981; font-size: 12px; flex-shrink: 0;">✓</span>
                <span>Abgeschlossen (100%)</span>
              </div>
              <div class="legend-item">
                <span style="color: #10b981; font-size: 12px; flex-shrink: 0;">✓</span>
                <span>Meilenstein erledigt</span>
              </div>
              <div class="legend-item">
                <span style="color: #f59e0b; font-size: 12px; flex-shrink: 0;">⏰</span>
                <span>Meilenstein pendent</span>
              </div>
              <div class="legend-item">
                <div class="legend-tag">
                  <span style="margin-right: 2px;">→</span>
                  <span>Vorgänger</span>
                </div>
                <span>Abhängigkeits-Tags</span>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;
      
      printWindow.document.write(printHTML);
      printWindow.document.close();
      
      // Wait for content to load, then print
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        
        // Close window after printing (with delay to ensure print dialog appears)
        setTimeout(() => {
          printWindow.close();
        }, 1000);
      }, 500);
      
    } catch (error) {
      console.error('PDF-Export fehlgeschlagen:', error);
      alert('PDF-Export fehlgeschlagen. Bitte versuchen Sie es erneut.');
    }
  };

  // Handle mouse wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -10 : 10;
      setZoomLevel(prev => Math.max(25, Math.min(200, prev + delta)));
    }
  }, []);

  // Synchronized scroll handler for both header and content
  const handleTimelineScroll = useCallback((scrollLeft: number) => {
    if (timelineHeaderRef.current) {
      timelineHeaderRef.current.scrollLeft = scrollLeft;
    }
    if (timelineContentRef.current) {
      timelineContentRef.current.scrollLeft = scrollLeft;
    }
  }, []);

  // Handle scroll events from either header or content
  const onHeaderScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const scrollLeft = e.currentTarget.scrollLeft;
    if (timelineContentRef.current) {
      timelineContentRef.current.scrollLeft = scrollLeft;
    }
  }, []);

  const onContentScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const scrollLeft = e.currentTarget.scrollLeft;
    if (timelineHeaderRef.current) {
      timelineHeaderRef.current.scrollLeft = scrollLeft;
    }
  }, []);

  // Auto-center on today line when first opening the Gantt view
  useEffect(() => {
    if (!hasInitiallyScrolled && chartData && timelineContentRef.current && timelineHeaderRef.current) {
      const todayPosition = getTodayPosition();
      
      if (todayPosition >= 0) {
        // Calculate the center position to show today line in the middle of the visible area
        const containerWidth = timelineContentRef.current.clientWidth;
        const scrollPosition = Math.max(0, todayPosition - containerWidth / 2);
        
        // Set scroll position for both header and content
        timelineContentRef.current.scrollLeft = scrollPosition;
        timelineHeaderRef.current.scrollLeft = scrollPosition;
        
        // Mark that we've done the initial scroll
        setHasInitiallyScrolled(true);
      }
    }
  }, [chartData, hasInitiallyScrolled, timeScale, zoomLevel]);

  // Reset the initial scroll flag when tasks change (new project loaded)
  useEffect(() => {
    setHasInitiallyScrolled(false);
  }, [tasks]);

  if (!chartData || tasks.length === 0) {
    return (
      <div className="text-center py-12">
        <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground">
          {t('gantt.noTasks')}
        </p>
      </div>
    );
  }

  const getTaskTypeIcon = (taskType: TaskType) => {
    if (taskType === TaskType.task) return <Calendar className="h-3 w-3" />;
    if (taskType === TaskType.group) return <Users className="h-3 w-3" />;
    if (taskType === TaskType.milestone) return <Target className="h-3 w-3" />;
    return <Calendar className="h-3 w-3" />;
  };

  const getTaskTypeColor = (taskType: TaskType, isCritical: boolean = false) => {
    if (isCritical) return 'bg-red-500';
    if (taskType === TaskType.task) return 'bg-chart-1';
    if (taskType === TaskType.group) return 'bg-chart-2';
    if (taskType === TaskType.milestone) return 'bg-chart-3';
    return 'bg-chart-1';
  };

  const formatDateDisplay = (date: Date) => {
    return date.toLocaleDateString('de-DE', { 
      day: '2-digit', 
      month: '2-digit',
      year: 'numeric'
    });
  };

  const { headers: timelineHeaders, totalWidth } = generateTimelineHeader();
  const dependencyTags = getDependencyTags();
  const todayPosition = getTodayPosition();
  const weekendColumns = generateWeekendColumns();

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium">{t('gantt.timeScale')}:</label>
            <Select value={timeScale} onValueChange={(value: TimeScale) => setTimeScale(value)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="days">{t('gantt.days')}</SelectItem>
                <SelectItem value="weeks">{t('gantt.weeks')}</SelectItem>
                <SelectItem value="months">{t('gantt.months')}</SelectItem>
                <SelectItem value="quarters">{t('gantt.quarters')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium">{t('gantt.zoom')}:</label>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoomLevel(prev => Math.max(25, prev - 25))}
                disabled={zoomLevel <= 25}
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <div className="w-24">
                <Slider
                  value={[zoomLevel]}
                  onValueChange={(value) => setZoomLevel(value[0])}
                  min={25}
                  max={200}
                  step={5}
                  className="w-full"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setZoomLevel(prev => Math.min(200, prev + 25))}
                disabled={zoomLevel >= 200}
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground min-w-[3rem]">
                {zoomLevel}%
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button onClick={exportToPDF} variant="outline" size="sm" className="no-print">
            <Download className="h-4 w-4 mr-2" />
            {t('gantt.exportPDF')}
          </Button>
        </div>
      </div>

      {/* Project Timeline Summary */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{t('gantt.taskPeriod')}: {formatDateDisplay(chartData.startDate)} - {formatDateDisplay(chartData.endDate)}</span>
        <span>{chartData.totalDays} {t('gantt.days')}</span>
      </div>

      {/* Gantt Chart with Resizable Panels */}
      <div ref={chartRef} className="border rounded-lg overflow-hidden gantt-chart-container bg-background" onWheel={handleWheel}>
        <ResizablePanelGroup direction="horizontal" className="min-h-[400px]">
          {/* Task List Panel */}
          <ResizablePanel defaultSize={30} minSize={20} maxSize={50}>
            <div className="h-full flex flex-col bg-background">
              {/* Task List Header */}
              <div className="gantt-header-row bg-muted/50 border-b p-3 flex-shrink-0">
                <span className="font-medium text-sm">{t('table.task')}</span>
              </div>
              
              {/* Task List Content */}
              <div className="flex-1 overflow-y-auto">
                {chartData.tasks.map((task, index) => {
                  const isMilestone = task.taskType === TaskType.milestone;
                  const isTaskCompleted = task.taskType === TaskType.task && Number(task.progress) === 100;
                  const isMilestoneCompleted = task.taskType === TaskType.milestone && task.milestoneStatus === true;
                  const isGroup = task.taskType === TaskType.group;
                  const isChildTask = task.parentId !== undefined && task.parentId !== null;
                  const isCritical = chartData.criticalPath.has(task.id);
                  const taskDuration = convertDurationToDays(task.duration);
                  
                  // Get dependency tag for this task
                  const dependencyTag = dependencyTags.find(tag => tag.taskId === task.id);
                  
                  return (
                    <div 
                      key={task.id} 
                      className={`gantt-task-list-row p-3 border-b hover:bg-muted/30 transition-colors ${isChildTask ? 'bg-muted/10' : ''} ${isCritical ? 'bg-red-50' : ''}`}
                    >
                      <div className={`flex items-center space-x-2 mb-1 ${isChildTask ? 'ml-4' : ''}`}>
                        <Badge variant="outline" className={`text-xs ${isCritical ? 'border-red-500 text-red-600' : ''}`}>
                          {getTaskTypeIcon(task.taskType)}
                        </Badge>
                        <span className={`font-medium text-sm truncate ${isGroup ? 'font-semibold' : ''} ${isCritical ? 'text-red-600 font-semibold' : ''}`}>
                          {task.name}
                          {isCritical && <span className="ml-1 text-xs">({t('gantt.critical')})</span>}
                        </span>
                        {isTaskCompleted && (
                          <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                        )}
                        {isMilestoneCompleted && (
                          <Check className="h-4 w-4 text-green-600 flex-shrink-0" />
                        )}
                        {dependencyTag && (
                          <Badge 
                            variant="outline" 
                            className="text-xs flex items-center space-x-1"
                            style={{ 
                              backgroundColor: `${dependencyTag.color}20`, 
                              borderColor: dependencyTag.color,
                              color: dependencyTag.color 
                            }}
                          >
                            <ArrowRight className="h-3 w-3" />
                            <span>{dependencyTag.predecessorName}</span>
                            {dependencyTag.bufferDays > 0 && (
                              <span className="flex items-center space-x-1">
                                <Timer className="h-3 w-3" />
                                <span>{dependencyTag.bufferDays}d</span>
                              </span>
                            )}
                          </Badge>
                        )}
                      </div>
                      <div className={`text-xs text-muted-foreground ${isChildTask ? 'ml-4' : ''}`}>
                        <span>
                          {taskDuration} {taskDuration !== 1 ? t('common.days') : t('common.day')}
                        </span>
                        {' • '}
                        <span className="inline-flex items-center space-x-1 ml-1">
                          {isMilestone ? (
                            <span className="flex items-center space-x-1">
                              {task.milestoneStatus ? (
                                <>
                                  <Check className="h-3 w-3 text-green-600" />
                                  <span className="text-green-600">{t('status.completed')}</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3 text-orange-600" />
                                  <span className="text-orange-600">{t('status.pending')}</span>
                                </>
                              )}
                            </span>
                          ) : (
                            <span>{Math.round(Number(task.progress))}%</span>
                          )}
                        </span>
                        {task.resources.length > 0 && (
                          <span className="ml-2">• {task.resources.join(', ')}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </ResizablePanel>

          {/* Vertical Splitter */}
          <ResizableHandle withHandle />

          {/* Timeline Panel */}
          <ResizablePanel defaultSize={70} minSize={50}>
            <div className="h-full flex flex-col bg-background">
              {/* Timeline Header - Fixed, no independent scrolling */}
              <div className="gantt-header-row bg-muted/50 border-b flex-shrink-0 overflow-hidden">
                <div 
                  ref={timelineHeaderRef}
                  className="gantt-timeline-header-scroll"
                  onScroll={onHeaderScroll}
                >
                  <div className="flex" style={{ width: `${totalWidth}px` }}>
                    {timelineHeaders.map((header, index) => (
                      <div
                        key={index}
                        className={`gantt-header-cell ${header.isWeekend ? 'weekend-header' : ''}`}
                        style={{ width: `${header.widthPx}px` }}
                      >
                        <div className="font-medium">{header.label}</div>
                        {(timeScale === 'weeks' || timeScale === 'months' || timeScale === 'quarters') && (
                          <div className="text-muted-foreground">
                            {header.start.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}
                            {header.start.getTime() !== header.end.getTime() && 
                              ` - ${header.end.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}`
                            }
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Timeline Content - Scrollable area */}
              <div className="flex-1 overflow-y-auto">
                <div 
                  ref={timelineContentRef}
                  className="gantt-timeline-content-scroll overflow-x-auto"
                  onScroll={onContentScroll}
                >
                  <div className="relative" style={{ width: `${totalWidth}px` }}>
                    {/* Weekend Columns */}
                    {weekendColumns.map((column, index) => (
                      <div
                        key={index}
                        className="absolute top-0 bottom-0 bg-muted/20 z-[1] pointer-events-none weekend-column"
                        style={{ 
                          left: `${column.leftPx}px`, 
                          width: `${column.widthPx}px` 
                        }}
                        title={t('gantt.weekend')}
                      />
                    ))}

                    {/* Today Line */}
                    {todayPosition >= 0 && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20 pointer-events-none today-line"
                        style={{ left: `${todayPosition}px` }}
                        title={`${t('gantt.today')}: ${new Date().toLocaleDateString('de-DE')}`}
                      >
                        <div className="absolute -top-2 -left-2 today-marker flex items-center justify-center">
                          <div className="w-2 h-2 bg-white rounded-full"></div>
                        </div>
                      </div>
                    )}

                    {/* Task Bars */}
                    {chartData.tasks.map((task, index) => {
                      const position = getTaskPosition(task);
                      const isMilestone = task.taskType === TaskType.milestone;
                      const isTaskCompleted = task.taskType === TaskType.task && Number(task.progress) === 100;
                      const isMilestoneCompleted = task.taskType === TaskType.milestone && task.milestoneStatus === true;
                      const isGroup = task.taskType === TaskType.group;
                      const isChildTask = task.parentId !== undefined && task.parentId !== null;
                      const isCritical = chartData.criticalPath.has(task.id);
                      
                      // Get dependency tag for this task
                      const dependencyTag = dependencyTags.find(tag => tag.taskId === task.id);
                      
                      return (
                        <div 
                          key={task.id} 
                          className={`gantt-task-row ${isChildTask ? 'bg-muted/10' : ''} ${isCritical ? 'critical-path-highlight' : ''}`}
                        >
                          <div className="relative h-full p-2">
                            <div className="relative h-6 top-1/2 transform -translate-y-1/2">
                              {isMilestone ? (
                                // Milestone diamond
                                <div
                                  className={`gantt-milestone-diamond ${getTaskTypeColor(task.taskType, isCritical)} ${isMilestoneCompleted ? 'milestone-completed' : ''} ${isCritical ? 'ring-2 ring-red-500' : ''}`}
                                  style={{ left: `${position.leftPx}px` }}
                                  title={`${task.name} - ${formatDate(task.startDate)} - ${task.milestoneStatus ? t('status.completed') : t('status.pending')}${isCritical ? ` (${t('gantt.criticalPath')})` : ''}`}
                                />
                              ) : (
                                // Task bar with progress overlay
                                <div className="gantt-task-bar"
                                  style={{
                                    left: `${position.leftPx}px`,
                                    width: `${position.widthPx}px`,
                                  }}
                                >
                                  {/* Background bar */}
                                  <div className={`h-full ${getTaskTypeColor(task.taskType, isCritical)} opacity-30 rounded`} />
                                  {/* Progress bar */}
                                  <div 
                                    className={`absolute top-0 left-0 h-full ${getTaskTypeColor(task.taskType, isCritical)} rounded progress-bar ${isTaskCompleted ? 'ring-1 ring-green-500' : ''} ${isCritical ? 'ring-1 ring-red-500' : ''}`}
                                    style={{ width: `${Math.round(Number(task.progress))}%` }}
                                    title={`${task.name} - ${formatDate(task.startDate)} bis ${formatDate(task.endDate)} - ${Math.round(Number(task.progress))}%${isTaskCompleted ? ` (${t('gantt.legend.completed')})` : ''}${isCritical ? ` (${t('gantt.criticalPath')})` : ''}`}
                                  />
                                  
                                  {/* Group arrows - only for group tasks */}
                                  {isGroup && (
                                    <>
                                      {/* Left arrow */}
                                      <div className="absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-1">
                                        <ChevronRight className={`h-3 w-3 ${getTaskTypeColor(task.taskType, isCritical)} group-arrow rotate-180`} />
                                      </div>
                                      {/* Right arrow */}
                                      <div className="absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-1">
                                        <ChevronRight className={`h-3 w-3 ${getTaskTypeColor(task.taskType, isCritical)} group-arrow`} />
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}
                              
                              {/* Dependency Tag */}
                              {dependencyTag && (
                                <div 
                                  className="absolute z-10"
                                  style={{ 
                                    left: `${position.leftPx + position.widthPx + 8}px`,
                                    top: '50%',
                                    transform: 'translateY(-50%)'
                                  }}
                                >
                                  <Badge 
                                    variant="outline" 
                                    className="text-xs flex items-center space-x-1 whitespace-nowrap"
                                    style={{ 
                                      backgroundColor: `${dependencyTag.color}20`, 
                                      borderColor: dependencyTag.color,
                                      color: dependencyTag.color 
                                    }}
                                  >
                                    <ArrowRight className="h-3 w-3" />
                                    <span>{dependencyTag.predecessorName}</span>
                                    <span className="text-xs">({getDependencyTypeLabel(dependencyTag.dependencyType)})</span>
                                    {dependencyTag.bufferDays > 0 && (
                                      <span className="flex items-center space-x-1">
                                        <Timer className="h-3 w-3" />
                                        <span>+{dependencyTag.bufferDays}d</span>
                                      </span>
                                    )}
                                  </Badge>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* Legend */}
      <div className="flex items-center space-x-6 text-sm flex-wrap">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-chart-1 rounded"></div>
          <span>{t('gantt.legend.tasks')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-chart-2 rounded relative">
            <ChevronRight className="h-2 w-2 text-white absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-0.5 rotate-180" />
            <ChevronRight className="h-2 w-2 text-white absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-0.5" />
          </div>
          <span>{t('gantt.legend.groups')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-chart-3 rotate-45"></div>
          <span>{t('gantt.legend.milestones')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-red-500 rounded"></div>
          <span>{t('gantt.legend.criticalPath')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-0.5 h-4 bg-red-500"></div>
          <span>{t('gantt.legend.today')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 bg-muted/40 rounded"></div>
          <span>{t('gantt.legend.weekends')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <span>{t('gantt.legend.completed')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <Check className="h-4 w-4 text-green-600" />
          <span>{t('gantt.legend.milestoneCompleted')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <Clock className="h-4 w-4 text-orange-600" />
          <span>{t('gantt.legend.milestonePending')}</span>
        </div>
        <div className="flex items-center space-x-2">
          <Badge 
            variant="outline" 
            className="text-xs flex items-center space-x-1"
            style={{ 
              backgroundColor: '#3b82f620', 
              borderColor: '#3b82f6',
              color: '#3b82f6' 
            }}
          >
            <ArrowRight className="h-3 w-3" />
            <span>Vorgänger</span>
          </Badge>
          <span>{t('gantt.legend.dependencies')}</span>
        </div>
      </div>
    </div>
  );
}
