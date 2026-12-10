'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '@/lib/apiClient';
import { useAuth } from '@/components/providers/AuthProvider';
import { TaskItem, TaskPriority, TaskStatus } from '@/types';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { formatDateTime } from '@/lib/utils';

export function TasksBoard() {
  const { user, token } = useAuth();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    if (!token) return;
    try {
      const qs = statusFilter ? `?status=${statusFilter}&limit=50` : '?limit=50';
      const res = await apiRequest<{ success: boolean; items: TaskItem[] }>(`/tasks${qs}`);
      setTasks(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    }
  }, [token, statusFilter]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const handler = (e: Event) => {
      const evt = (e as CustomEvent).detail;
      if (evt?.type === 'TASK_UPDATED') {
        loadTasks();
      }
    };
    window.addEventListener('stockflow:realtime', handler);
    return () => window.removeEventListener('stockflow:realtime', handler);
  }, [loadTasks]);

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, description, priority }),
      });
      setTitle('');
      setDescription('');
      loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    }
  }

  async function handleStatusChange(taskId: string, status: TaskStatus) {
    try {
      await apiRequest(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
    }
  }

  const canWrite = user?.role === 'ADMIN' || user?.role === 'STAFF';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Warehouse Tasks &amp; Live Sync</h1>
          <p className="text-sm text-slate-500">
            Status updates broadcast in real time across web and synced mobile devices.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Task Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="COMPLETED">COMPLETED</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">
          {error}
        </div>
      )}

      {canWrite && (
        <Card>
          <form onSubmit={handleCreateTask} className="grid gap-4 sm:grid-cols-4">
            <Input
              label="Task Title"
              placeholder="Audit Aisle B4 Inventory"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Input
              label="Description"
              placeholder="Check damaged cartons"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">Assign Task</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {tasks.map((task) => (
          <Card key={task.taskId} className="flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold text-slate-900">{task.title}</h2>
                <Badge
                  tone={
                    task.status === 'COMPLETED'
                      ? 'success'
                      : task.status === 'IN_PROGRESS'
                        ? 'info'
                        : 'warning'
                  }
                >
                  {task.status}
                </Badge>
              </div>
              {task.description && <p className="text-xs text-slate-600">{task.description}</p>}
              <p className="text-[11px] text-slate-400">
                Priority: {task.priority} • {formatDateTime(task.createdAt)}
              </p>
            </div>

            {canWrite && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {(['PENDING', 'IN_PROGRESS', 'COMPLETED'] as TaskStatus[]).map((nextStatus) => (
                  <Button
                    key={nextStatus}
                    size="sm"
                    variant={task.status === nextStatus ? 'primary' : 'secondary'}
                    onClick={() => handleStatusChange(task.taskId, nextStatus)}
                    disabled={task.status === nextStatus}
                  >
                    {nextStatus.replace('_', ' ')}
                  </Button>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
