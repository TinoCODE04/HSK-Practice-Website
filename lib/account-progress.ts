import type { Pool } from "pg";
import { emptyProgress, validateBackup } from "./progress-core";
export async function readAccountProgress(pool: Pool, userId: string) {
  const result = await pool.query(
    "SELECT document,revision FROM hsk_learning_progress WHERE user_id=$1",
    [userId],
  );
  return result.rows[0]
    ? {
        document: validateBackup(result.rows[0].document),
        revision: result.rows[0].revision as number,
      }
    : { document: emptyProgress(), revision: 0 };
}
export async function writeAccountProgress(
  pool: Pool,
  userId: string,
  revision: number,
  input: unknown,
) {
  if (!Number.isSafeInteger(revision) || revision < 0)
    throw new Error("保存版本不正确。");
  const document = validateBackup(input);
  const result =
    revision === 0
      ? await pool.query(
          `INSERT INTO hsk_learning_progress(user_id,document,revision) VALUES($1,$2::jsonb,1)
        ON CONFLICT(user_id) DO NOTHING RETURNING revision`,
          [userId, JSON.stringify(document)],
        )
      : await pool.query(
          `UPDATE hsk_learning_progress SET document=$2::jsonb,revision=revision+1,updated_at=now()
        WHERE user_id=$1 AND revision=$3 RETURNING revision`,
          [userId, JSON.stringify(document), revision],
        );
  return result.rowCount
    ? { document, revision: result.rows[0].revision as number }
    : null;
}
