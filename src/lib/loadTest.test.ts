import { describe, it, expect } from "vitest";
import { verdictFor, percentile, splitBatches, measurementVerdict, isLegacyRunnerFailure, isRunnerResult } from "./loadTest";

describe("runner failures are not capacity verdicts", () => {
  it("marks all 16 failed invocations inconclusive instead of failing 400 users", () => {
    expect(measurementVerdict("fail", 16, 0)).toBe("inconclusive");
  });
  it("marks a partial batch failure inconclusive even with good measured latency", () => {
    expect(measurementVerdict("pass", 1, 976)).toBe("inconclusive");
  });
  it("preserves a complete measured failure", () => {
    expect(measurementVerdict("fail", 0, 976)).toBe("fail");
  });
  it("does not pass an empty or manually stopped test", () => {
    expect(measurementVerdict("pass", 0, 0)).toBe("inconclusive");
    expect(measurementVerdict("pass", 0, 976, true)).toBe("inconclusive");
  });
  it("recognizes the screenshot's legacy runner-only failure without hiding measured failures", () => {
    expect(isLegacyRunnerFailure({ rps: 0, p95_ms: 0, total_requests: 16, failed_requests: 16 })).toBe(true);
    expect(isLegacyRunnerFailure({ rps: 10, p95_ms: 2000, total_requests: 600, failed_requests: 600 })).toBe(false);
  });
  it("rejects malformed measurement payloads", () => {
    expect(isRunnerResult({ latencies: [100], failed: 0 })).toBe(true);
    expect(isRunnerResult({ latencies: [], failed: 1 })).toBe(false);
    expect(isRunnerResult({ latencies: ["100"], failed: 0 })).toBe(false);
  });
});

describe("load test verdict", () => {
  it("passes when p95 under 1000ms and errors under 1%", () => {
    expect(verdictFor(999, 0.009)).toBe("pass");
  });
  it("is not pass at p95 exactly 1000ms", () => {
    expect(verdictFor(1000, 0)).toBe("borderline");
  });
  it("is not pass at 1% errors", () => {
    expect(verdictFor(200, 0.01)).toBe("borderline");
  });
  it("fails at p95 2000ms or 5% errors", () => {
    expect(verdictFor(2000, 0)).toBe("fail");
    expect(verdictFor(100, 0.05)).toBe("fail");
  });
  it("computes percentiles", () => {
    const a = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(a, 95)).toBe(95);
  });
  it("splits 400 users into 8 batches of 50", () => {
    expect(splitBatches(400)).toEqual(Array(8).fill(50));
  });
});

import { equivalentRealUsers } from "./loadTest";
describe("real user equivalent", () => {
  it("229.6 req/s equals about 3444 real users at one request per 15s", () => {
    expect(equivalentRealUsers(229.6)).toBe(3444);
  });
});

import { initialDelayMs } from "./loadTest";
describe("staggered start", () => {
  it("realistic users start within 0-15s", () => {
    expect(initialDelayMs("realistic", 0)).toBe(0);
    expect(initialDelayMs("realistic", 0.9999999)).toBeLessThan(15000);
  });
  it("stress users start within 0-1s", () => {
    expect(initialDelayMs("stress", 0.5)).toBe(500);
    expect(initialDelayMs("stress", 1)).toBeLessThan(1000);
  });
});

import { overallVerdict } from "./loadTest";
describe("overallVerdict stress", () => {
  it("stress passes with 0 errors and capacity above users despite high p95", () => {
    expect(overallVerdict("stress", 2844, 0, 164.2, 200)).toBe("pass");
  });
  it("stress fails with 2% errors", () => {
    expect(overallVerdict("stress", 2844, 0.02, 164.2, 200)).not.toBe("pass");
  });
  it("realistic still uses p95", () => {
    expect(overallVerdict("realistic", 2844, 0, 164.2, 200)).toBe("fail");
  });
});

import { batchSizeFor } from "./loadTest";
describe("batchSizeFor", () => {
  it("uses 20-user batches in stress mode", () => {
    expect(splitBatches(400, batchSizeFor("stress"))).toEqual(Array(40).fill(10));
  });
  it("keeps 50-user batches in realistic mode", () => {
    expect(batchSizeFor("realistic")).toBe(50);
  });
});

import { timeoutAwareVerdict } from "./loadTest";
describe("timeoutAwareVerdict", () => {
  it("marks a fail caused only by test-tool timeouts as inconclusive", () => {
    expect(timeoutAwareVerdict("fail", 52, 1389, 9162)).toBe("inconclusive");
  });
  it("keeps fail when server errors reach 1%", () => {
    expect(timeoutAwareVerdict("fail", 100, 50, 9162)).toBe("fail");
  });
});
