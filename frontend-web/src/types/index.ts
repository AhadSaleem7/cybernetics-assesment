export type UserRole = 'ADMIN' | 'STAFF' | 'VIEWER';

export interface AuthUser {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
}

export type InventoryStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface InventoryItem {
  itemId: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  minThreshold: number;
  unitPrice: number;
  status: InventoryStatus;
  attachmentKey: string | null;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface TaskItem {
  taskId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignedTo: string;
  linkedItemId: string | null;
  attachmentKey: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus = 'CREATED' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface PaymentRecord {
  paymentId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountInr: number;
  description: string;
  status: PaymentStatus;
  failureReason: string | null;
  refundId: string | null;
  userEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  notifId: string;
  SK: string;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  auditId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  timestamp: string;
}

export interface DashboardSummary {
  totals: {
    inventoryCount: number;
    taskCount: number;
    paymentCount: number;
    totalRevenueInr: number;
    lowStockCount: number;
  };
  statusBreakdown: {
    inventory: Record<string, number>;
    tasks: Record<string, number>;
    payments: Record<string, number>;
  };
  dailyActivity: Array<{ date: string; count: number }>;
  recentAudits: AuditLogItem[];
}
