import { randomUUID } from 'node:crypto';

export type SimulatorName =
  | 'payment-gateway'
  | 'sms-vendor'
  | 'whatsapp-vendor'
  | 'scanning-hub'
  | 'department-endpoint';

export type FailureMode =
  | 'SERVICE_UNAVAILABLE'
  | 'HTTP_500'
  | 'TIMEOUT'
  | 'DELAY'
  | 'DUPLICATE_CALLBACK'
  | 'RESPONSE_LOST'
  | 'RATE_LIMITED';

export interface FailureRule {
  id: string;
  simulator: SimulatorName;
  mode: FailureMode;
  delayMs?: number;
  maxActivations?: number;
  activations: number;
  enabled: boolean;
  createdAt: string;
}

export interface SimulatorHistoryEntry {
  id: string;
  simulator: SimulatorName;
  operation: string;
  status: 'SUCCESS' | 'FAILED';
  failureMode?: FailureMode;
  timestamp: string;
}

const SIMULATORS: SimulatorName[] = [
  'payment-gateway',
  'sms-vendor',
  'whatsapp-vendor',
  'scanning-hub',
  'department-endpoint',
];

const rules = new Map<string, FailureRule>();
const history: SimulatorHistoryEntry[] = [];

export const failureEngine = {
  listSimulators() {
    return SIMULATORS.map((name) => ({
      name,
      healthy: !Array.from(rules.values()).some(
        (r) => r.simulator === name && r.enabled && r.mode === 'SERVICE_UNAVAILABLE',
      ),
      activeRules: Array.from(rules.values()).filter((r) => r.simulator === name && r.enabled),
    }));
  },

  addFailureRule(input: {
    simulator: SimulatorName;
    mode: FailureMode;
    delayMs?: number;
    maxActivations?: number;
  }): FailureRule {
    const rule: FailureRule = {
      id: randomUUID(),
      simulator: input.simulator,
      mode: input.mode,
      delayMs: input.delayMs,
      maxActivations: input.maxActivations,
      activations: 0,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    rules.set(rule.id, rule);
    return rule;
  },

  removeFailureRule(id: string): boolean {
    return rules.delete(id);
  },

  resetAll(): void {
    rules.clear();
    history.length = 0;
  },

  recordHistory(entry: Omit<SimulatorHistoryEntry, 'id' | 'timestamp'>): void {
    history.unshift({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      ...entry,
    });
    if (history.length > 200) history.pop();
  },

  getHistory(simulator?: SimulatorName): SimulatorHistoryEntry[] {
    return simulator ? history.filter((h) => h.simulator === simulator) : [...history];
  },

  evaluate(simulator: SimulatorName): FailureRule | null {
    for (const rule of rules.values()) {
      if (rule.simulator !== simulator || !rule.enabled) continue;
      if (rule.maxActivations !== undefined && rule.activations >= rule.maxActivations) continue;
      rule.activations++;
      return rule;
    }
    return null;
  },
};
