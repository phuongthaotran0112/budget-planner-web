(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.FundFinance = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MAX_SAFE_VND = 1_000_000_000_000;

  function assertMoney(value, field = "Số tiền") {
    if (!Number.isSafeInteger(value) || value < 0 || value > MAX_SAFE_VND) {
      throw new Error(`${field} phải là số đồng hợp lệ từ 0 đến ${MAX_SAFE_VND.toLocaleString("vi-VN")}.`);
    }
    return value;
  }

  function validMonth(month) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  }

  function parseMoney(value) {
    const compact = String(value).trim();
    if (!/^\d+$/.test(compact)) throw new Error("Vui lòng nhập số đồng bằng chữ số.");
    return assertMoney(Number(compact));
  }

  function validatePlan(plan) {
    if (!validMonth(plan.month)) throw new Error("Tháng phải có định dạng YYYY-MM.");
    const memberIds = plan.commitments.map(item => item.memberId);
    if (new Set(memberIds).size !== memberIds.length) throw new Error("Mỗi thành viên chỉ có một mức góp.");
    plan.commitments.forEach(item => {
      if (item.amount !== null) assertMoney(item.amount, `Mức góp ${item.memberId}`);
    });
    plan.groups.forEach(group => {
      if (!group.name.trim()) throw new Error("Tên nhóm không được để trống.");
      if (!Number.isInteger(group.ratio) || group.ratio < 0 || group.ratio > 100) {
        throw new Error("Tỷ lệ nhóm phải là số nguyên từ 0 đến 100.");
      }
    });
    if (plan.groups.reduce((total, group) => total + group.ratio, 0) !== 100) {
      throw new Error("Tổng tỷ lệ phải đúng 100%.");
    }
    return plan;
  }

  function budget(plan) {
    validatePlan(plan);
    return plan.commitments.reduce((total, item) => {
      return assertMoney(total + (item.amount ?? 0), "Tổng kế hoạch");
    }, 0);
  }

  function allocate(plan) {
    const total = budget(plan);
    const parts = plan.groups.map(group => Math.floor(total / 100) * group.ratio + Math.floor((total % 100) * group.ratio / 100));
    const allocated = parts.reduce((sum, amount) => sum + amount, 0);
    const firstPositive = plan.groups.findIndex(group => group.ratio > 0);
    if (firstPositive >= 0) parts[firstPositive] += total - allocated;
    return plan.groups.map((group, index) => ({ ...group, amount: parts[index] }));
  }

  function draftPlan(data, month) {
    if (!validMonth(month)) throw new Error("Tháng phải có định dạng YYYY-MM.");
    const existing = data.plans.find(plan => plan.month === month);
    if (existing) return structuredClone(existing);
    const previous = data.plans.filter(plan => plan.month < month).sort((a, b) => b.month.localeCompare(a.month))[0];
    return {
      id: crypto.randomUUID(),
      month,
      copiedFromMonth: previous?.month ?? null,
      commitments: data.members.map(member => ({
        memberId: member.id,
        amount: previous?.commitments.find(item => item.memberId === member.id)?.amount ?? null
      })),
      groups: structuredClone(previous?.groups ?? data.defaultGroups)
    };
  }

  function sourceBalances(data) {
    return data.sources.map(source => {
      let balance = source.openingBalance;
      data.contributions.filter(item => item.sourceId === source.id).forEach(item => {
        balance = assertMoney(balance + item.amount, "Số dư nguồn");
      });
      data.expenses.filter(item => item.sourceId === source.id).forEach(item => {
        const next = balance - item.amount;
        if (!Number.isSafeInteger(next)) throw new Error("Số dư vượt giới hạn xử lý an toàn.");
        balance = next;
      });
      return { ...source, balance };
    });
  }

  function monthlyExpenses(data, month) {
    return data.expenses.filter(item => item.date.startsWith(month)).reduce((total, item) => {
      return assertMoney(total + item.amount, "Tổng chi");
    }, 0);
  }

  function adjacentMonth(month, offset) {
    if (!validMonth(month)) return month;
    const [year, monthNumber] = month.split("-").map(Number);
    const next = new Date(year, monthNumber - 1 + offset, 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
  }

  return {
    MAX_SAFE_VND,
    adjacentMonth,
    allocate,
    assertMoney,
    budget,
    draftPlan,
    monthlyExpenses,
    parseMoney,
    sourceBalances,
    validMonth,
    validatePlan
  };
});
