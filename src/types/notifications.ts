import type { ScreenId } from './blueprint';

export type NotificationCategory = 'important'|'security'|'account'|'project'|'learning'|'practice'|'achievement'|'repository'|'product_update'|'ai'|'system';
export type NotificationPriority = 'low'|'normal'|'high'|'critical';
export type NotificationChannel = 'in_app'|'email'|'both';
export type EmailStatus = 'not_required'|'pending'|'sent'|'failed';

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  channel: NotificationChannel;
  read: boolean;
  actionLabel?: string;
  actionScreen?: ScreenId;
  actionUrl?: string;
  sourceId?: string;
  dedupeKey?: string;
  emailSent: boolean;
  emailStatus: EmailStatus;
  emailAttempts: number;
  createdAt: string;
  readAt?: string;
  expiresAt?: string;
}

export type ProductUpdateCategory = 'feature'|'academy'|'practice'|'ai'|'improvement';
export interface ProductUpdate {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: ProductUpdateCategory;
  version?: string;
  actionScreen?: ScreenId;
  published: boolean;
  publishedAt: string;
}
