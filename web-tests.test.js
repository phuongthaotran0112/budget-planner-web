const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./finance.js");

function plan() {
  return {
    month: "2026-12",
    commitments: [
      { memberId: "lan", amount: 10_001 },
      { memberId: "hung", amount: 22_003 }
    ],
    groups: [
      { id: "a", name: "A", ratio: 33 },
      { id: "b", name: "B", ratio: 67 }
    ]
  };
}

test("allocates whole dong while preserving the total", () => {
  const result = F.allocate(plan());
  assert.deepEqual(result.map(item => item.amount), [10_562, 21_442]);
  assert.equal(result.reduce((sum, item) => sum + item.amount, 0), 32_004);
});

test("rejects ratios that do not total 100", () => {
  const invalid = plan();
  invalid.groups[1].ratio = 66;
  assert.throws(() => F.allocate(invalid), /đúng 100%/);
});

test("keeps unset commitment distinct from zero", () => {
  const unset = plan();
  unset.commitments[0].amount = null;
  const zero = structuredClone(unset);
  zero.commitments[0].amount = 0;
  assert.equal(unset.commitments[0].amount, null);
  assert.equal(zero.commitments[0].amount, 0);
  assert.equal(F.budget(unset), F.budget(zero) - 0);
});

test("copies an earlier plan without modifying stored plans", () => {
  const data = {
    members: [{ id: "lan" }, { id: "hung" }],
    plans: [plan()],
    defaultGroups: []
  };
  const draft = F.draftPlan(data, "2027-01");
  assert.equal(draft.copiedFromMonth, "2026-12");
  assert.deepEqual(draft.commitments, plan().commitments);
  assert.equal(data.plans.length, 1);
});

test("calculates source balances and selected-month expenses", () => {
  const data = {
    sources: [{ id: "bank", name: "Bank", openingBalance: 2_000_000 }],
    contributions: [{ sourceId: "bank", amount: 10_000_000 }],
    expenses: [
      { sourceId: "bank", amount: 4_000_000, date: "2026-12-01" },
      { sourceId: "bank", amount: 1_000, date: "2027-01-01" }
    ]
  };
  assert.equal(F.sourceBalances(data)[0].balance, 7_999_000);
  assert.equal(F.monthlyExpenses(data, "2026-12"), 4_000_000);
  assert.equal(F.monthlyExpenses(data, "2027-02"), 0);
});
