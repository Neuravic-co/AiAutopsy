import { Pool } from 'pg';

// PostgreSQL is used when DATABASE_URL is set; otherwise reports stay in files and memory.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS audit_reports (
    run_id text NOT NULL,
    kind text NOT NULL,
    repo_name text NOT NULL,
    completed_at timestamptz NOT NULL,
    report jsonb NOT NULL,
    PRIMARY KEY (run_id, kind)
  );
  CREATE INDEX IF NOT EXISTS audit_reports_history ON audit_reports (kind, repo_name, completed_at DESC);
`;

let ready: Promise<Pool> | undefined;

export function database(): Promise<Pool> | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  if (!ready) {
    const pool = new Pool({ connectionString });
    pool.on('error', (err) => console.error('Database connection error:', err.message));
    ready = pool.query(SCHEMA).then(
      () => pool,
      async (err) => {
        ready = undefined; // try again on the next request
        await pool.end();
        throw err;
      }
    );
  }
  return ready;
}

export async function saveReportRow(
  kind: 'audit' | 'security',
  report: { runId: string; repoName: string; completedAt: string }
): Promise<void> {
  const pool = await database()!;
  await pool.query(
    `INSERT INTO audit_reports (run_id, kind, repo_name, completed_at, report) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (run_id, kind) DO UPDATE SET completed_at = excluded.completed_at, report = excluded.report`,
    [report.runId, kind, report.repoName, report.completedAt, JSON.stringify(report)]
  );
}

export async function loadReportRow<T>(kind: 'audit' | 'security', runId: string): Promise<T | null> {
  const pool = await database()!;
  const { rows } = await pool.query('SELECT report FROM audit_reports WHERE run_id = $1 AND kind = $2', [runId, kind]);
  return rows[0]?.report ?? null;
}
