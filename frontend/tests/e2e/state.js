import path from 'node:path';
import os from 'node:os';

export const STATE_PATH = path.join(os.tmpdir(), 'pilahin-e2e-state.json');
export const RECOMMENDATION_STATE_PATH = path.join(os.tmpdir(), 'pilahin-e2e-recommendation-state.json');
export const TRANSACTIONS_STATE_PATH = path.join(os.tmpdir(), 'pilahin-e2e-transactions-state.json');
export const REWARDS_STATE_PATH = path.join(os.tmpdir(), 'pilahin-e2e-rewards-state.json');
