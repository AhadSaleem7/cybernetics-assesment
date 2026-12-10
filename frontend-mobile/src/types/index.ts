export type UserRole = 'ADMIN' | 'STAFF' | 'VIEWER';

export interface MobileUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface MobileInventoryItem {
  itemId: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  minThreshold: number;
  unitPrice: number;
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  attachmentKey?: string | null;
  isOfflinePending?: boolean;
}

export interface MobileTaskItem {
  taskId: string;
  title: string;
  description: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  attachmentKey?: string | null;
  isOfflinePending?: boolean;
}

export interface OfflineMutation {
  offlineClientId: string;
  type: 'CREATE_TASK' | 'CREATE_INVENTORY' | 'ADJUST_STOCK' | 'UPDATE_TASK_STATUS';
  payload: Record<string, unknown>;
  queuedAt: string;
}
