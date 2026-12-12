import { getPool } from "../lib/db";
import { avatarManager } from "../lib/avatar-blob";
const pool = getPool();
try {
  let cursor = "",
    accountsChecked = 0;
  let pending = 0;
  while (true) {
    const rows = await pool.query(
      `SELECT DISTINCT c.user_id FROM hsk_avatar_cleanup c
      LEFT JOIN hsk_user u ON u.id=c.user_id
      WHERE c.retained=false AND c.not_before <= now() AND c.user_id > $1
      AND u.image IS DISTINCT FROM '/api/account/avatar?v=' || c.version::text
      ORDER BY c.user_id LIMIT 100`,
      [cursor],
    );
    if (!rows.rowCount) break;
    for (const row of rows.rows) {
      accountsChecked++;
      if (!(await avatarManager().cleanup(row.user_id))) pending++;
    }
    cursor = rows.rows[rows.rows.length - 1].user_id;
  }
  console.log(
    JSON.stringify({
      accountsChecked,
      accountsNeedingRetry: pending,
    }),
  );
  if (pending) process.exitCode = 1;
} finally {
  await pool.end();
}
