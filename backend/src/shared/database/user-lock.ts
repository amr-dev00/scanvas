import type { Transaction } from 'sequelize';
import type { Sequelize } from 'sequelize-typescript';

/**
 * Runs `work` in a transaction while holding the user's row, so one account's "count, then insert" limit checks
 * run one at a time. Every query inside `work` must use the transaction: waiting requests hold pool connections.
 * NO KEY UPDATE leaves inserts that only reference the user (foreign keys) free to proceed.
 */
export function withUserLock<T>(sequelize: Sequelize, userId: string, work: (transaction: Transaction) => Promise<T>): Promise<T> {
  return sequelize.transaction(async (transaction) => {
    await sequelize.query('SELECT 1 FROM users WHERE id = :userId FOR NO KEY UPDATE', { replacements: { userId }, transaction });
    return work(transaction);
  });
}
