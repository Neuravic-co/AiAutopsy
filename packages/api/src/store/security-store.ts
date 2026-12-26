import type { SecurityAuditReport } from '@ai-autopsy/shared';
import { database, loadReportRow, saveReportRow } from './database';

class SecurityStore {
  private reports = new Map<string, SecurityAuditReport>();

  async save(report: SecurityAuditReport): Promise<void> {
    this.reports.set(report.runId, report);
    if (database()) await saveReportRow('security', report);
  }

  async get(runId: string): Promise<SecurityAuditReport | undefined> {
    const cached = this.reports.get(runId);
    if (cached || !database()) return cached;
    return (await loadReportRow<SecurityAuditReport>('security', runId)) ?? undefined;
  }
}

export const securityStore = new SecurityStore();
