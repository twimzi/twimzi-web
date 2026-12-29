export function getWebVitalRating(metricName, value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  if (metricName === "lcp_ms") return value <= 2500 ? "good" : value <= 4000 ? "needs-improvement" : "poor";
  if (metricName === "cls") return value <= 0.1 ? "good" : value <= 0.25 ? "needs-improvement" : "poor";
  if (metricName === "inp_ms") return value <= 200 ? "good" : value <= 500 ? "needs-improvement" : "poor";
  return null;
}

export function getInpValue(interactionDurations) {
  const values = Array.from(interactionDurations instanceof Map ? interactionDurations.values() : interactionDurations || [])
    .filter((value) => typeof value === "number" && Number.isFinite(value) && value >= 0)
    .sort((a, b) => a - b);
  if (!values.length) return null;
  return values[Math.min(values.length - 1, Math.ceil(values.length * 0.98) - 1)];
}

export function updateClsSession(state, entry) {
  if (!entry || entry.hadRecentInput === true || !Number.isFinite(entry.startTime) || !Number.isFinite(entry.value) || entry.value < 0) return state;
  const startTime = entry.startTime;
  const newSession = state.sessionStart === null
    || startTime - state.lastStart > 1000
    || startTime - state.sessionStart > 5000;
  if (newSession) {
    return {
      sessionStart: startTime,
      lastStart: startTime,
      sessionValue: entry.value,
      maxSessionValue: Math.max(state.maxSessionValue, state.sessionValue),
    };
  }
  const sessionValue = state.sessionValue + entry.value;
  return {
    sessionStart: state.sessionStart,
    lastStart: startTime,
    sessionValue,
    maxSessionValue: Math.max(state.maxSessionValue, sessionValue),
  };
}

export function getClsValue(state) {
  return Math.max(state?.maxSessionValue || 0, state?.sessionValue || 0);
}
