import assert from "node:assert/strict";
import test from "node:test";
import { ReportRequestError } from "./read-report.ts";
import { blocksCachedData, reportIssue } from "./report-issue.ts";

test("permission and filter errors hide previously loaded financial data even when offline", () => {
  for (const [status, expected] of [[401, "session"], [403, "denied"], [400, "filters"]]) {
    const issue = reportIssue(new ReportRequestError(status, "private server detail"), true);
    assert.equal(issue, expected);
    assert.equal(blocksCachedData(issue), true);
  }
});

test("transient errors keep previously loaded data and paused reads show an offline state", () => {
  assert.equal(reportIssue(null), null);
  assert.equal(reportIssue(null, true), "offline");
  for (const failure of [new TypeError("Failed to fetch"), new ReportRequestError(503, "unavailable")]) {
    assert.equal(reportIssue(failure), "failed");
    assert.equal(reportIssue(failure, true), "offline");
    assert.equal(blocksCachedData(reportIssue(failure)), false);
  }
});
