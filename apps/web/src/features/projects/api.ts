import { api } from '@/lib/api';

export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'PAUSED' | 'COMPLETE' | 'CANCELLED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'DONE';

export type ProjectSummary = {
  id: string;
  name: string;
  category: string;
  budget: string;
  raised: string;
  spent: string;
  progressPct: number;
  status: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
  orgUnitName: string;
  taskCount: number;
  milestoneCount: number;
};

export type ProjectMilestone = {
  id: string;
  projectId: string;
  name: string;
  dueDate?: string | null;
  completed: boolean;
};

export type ProjectTask = {
  id: string;
  tenantId: string;
  projectId: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  assigneeMemberId?: string | null;
  dueDate?: string | null;
  createdAt: string;
  updatedAt: string;
  assignee?: {
    memberNumber: string;
    fullName: string;
  } | null;
};

export type ProjectDetail = {
  id: string;
  tenantId: string;
  orgUnitId: string;
  name: string;
  category: string;
  budget: string;
  raised: string;
  spent: string;
  progressPct: number;
  status: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
  orgUnit: {
    code: string;
    name: string;
    level: string;
  };
  milestones: ProjectMilestone[];
  tasks: ProjectTask[];
  pledges: Array<{
    id: string;
    amount: string;
    fulfilled: string;
    member?: { memberNumber: string; fullName: string } | null;
    fund?: { code: string; name: string } | null;
  }>;
};

export type CreateProjectInput = {
  name: string;
  category: string;
  budget: number;
  orgUnitId: string;
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
};

export type UpdateProjectInput = {
  name?: string;
  category?: string;
  budget?: number;
  raised?: number;
  spent?: number;
  progressPct?: number;
  status?: ProjectStatus;
  startDate?: string;
  endDate?: string;
};

export type CreateTaskInput = {
  title: string;
  description?: string;
  assigneeMemberId?: string;
  dueDate?: string;
  status?: TaskStatus;
};

export type UpdateTaskInput = {
  title?: string;
  description?: string;
  status?: TaskStatus;
  assigneeMemberId?: string;
  dueDate?: string;
};

export type UpdateMilestoneInput = {
  completed?: boolean;
  name?: string;
  dueDate?: string;
};

export async function loadProjects() {
  const response = await api.get<ProjectSummary[]>('/projects');
  return response.data;
}

export async function loadProject(projectId: string) {
  const response = await api.get<ProjectDetail>(`/projects/${projectId}`);
  return response.data;
}

export async function createProject(input: CreateProjectInput) {
  const response = await api.post<ProjectDetail>('/projects', input);
  return response.data;
}

export async function updateProject(projectId: string, input: UpdateProjectInput) {
  const response = await api.patch<ProjectDetail>(`/projects/${projectId}`, input);
  return response.data;
}

export async function loadTasks(projectId: string) {
  const response = await api.get<ProjectTask[]>(`/projects/${projectId}/tasks`);
  return response.data;
}

export async function createTask(projectId: string, input: CreateTaskInput) {
  const response = await api.post<ProjectTask>(`/projects/${projectId}/tasks`, input);
  return response.data;
}

export async function updateTask(taskId: string, input: UpdateTaskInput) {
  const response = await api.patch<ProjectTask>(`/projects/tasks/${taskId}`, input);
  return response.data;
}

export async function deleteTask(taskId: string) {
  const response = await api.delete<{ id: string }>(`/projects/tasks/${taskId}`);
  return response.data;
}

export async function updateMilestone(milestoneId: string, input: UpdateMilestoneInput) {
  const response = await api.patch<ProjectMilestone>(`/projects/milestones/${milestoneId}`, input);
  return response.data;
}
