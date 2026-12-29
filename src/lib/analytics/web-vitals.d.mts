export type WebVitalRating = "good" | "needs-improvement" | "poor";
export type ClsSessionState = {
  sessionStart: number | null;
  lastStart: number | null;
  sessionValue: number;
  maxSessionValue: number;
};
export function getWebVitalRating(metricName: string, value: number): WebVitalRating | null;
export function getInpValue(interactionDurations: Map<number, number> | number[]): number | null;
export function updateClsSession(state: ClsSessionState, entry: { startTime: number; value: number; hadRecentInput?: boolean }): ClsSessionState;
export function getClsValue(state: ClsSessionState): number;
