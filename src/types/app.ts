import type { DataSource } from '@sisense/sdk-data';

export type AppMode = 'online' | 'offline';

export type AppStep = 'connect' | 'dashboard' | 'paste' | 'filters';

export type { ConnectionInfo } from '@/shared/bootstrap';

export interface DashboardSummary {
  oid: string;
  title: string;
  dataSource: DataSource;
}
