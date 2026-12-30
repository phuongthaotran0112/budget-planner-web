(() => {
  "use strict";

  const F = window.FundFinance;
  const STORAGE_KEY = "family-fund-pwa-v1";
  const app = document.querySelector("#app");
  const title = document.querySelector("#page-title");
  const dialog = document.querySelector("#expense-dialog");
  const expenseForm = document.querySelector("#expense-form");
  const contributionDialog = document.querySelector("#contribution-dialog");
  const contributionForm = document.querySelector("#contribution-form");
  const goalDialog = document.querySelector("#goal-dialog");
  const goalForm = document.querySelector("#goal-form");
  const toast = document.querySelector("#toast");
  const moneyFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
  let installPrompt;
  let state = {
    screen: "overview",
    selectedMonth: currentMonth(),
    data: loadData()
  };

  function currentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }

  function blankData() {
    const month = currentMonth();
    const groups = [
      { id: "kids", name: "Con cái", ratio: 20 },
      { id: "food", name: "Ăn uống & đi chợ", ratio: 40 },
      { id: "home", name: "Nhà cửa & hóa đơn", ratio: 30 },
      { id: "health", name: "Sức khỏe", ratio: 5 },
      { id: "other", name: "Khác", ratio: 5 }
    ];
    const memberId = crypto.randomUUID();
    return {
      schemaVersion: 1,
      familyName: "Quỹ gia đình",
      members: [{ id: memberId, name: "Tôi" }],
      sources: [
        { id: crypto.randomUUID(), name: "Tiền mặt", openingBalance: 0 },
        { id: crypto.randomUUID(), name: "Tài khoản ngân hàng", openingBalance: 0 }
      ],
      defaultGroups: groups,
      plans: [{
        id: crypto.randomUUID(),
        month,
        copiedFromMonth: null,
        commitments: [{ memberId, amount: null }],
        groups
      }],
      contributions: [],
      expenses: [],
      goals: []
    };
  }

  function sampleData() {
    const groups = [
      { id: "kids", name: "Con cái", ratio: 20 },
      { id: "food", name: "Ăn uống & đi chợ", ratio: 40 },
      { id: "home", name: "Nhà cửa & hóa đơn", ratio: 30 },
      { id: "health", name: "Sức khỏe", ratio: 5 },
      { id: "other", name: "Khác", ratio: 5 }
    ];
    return {
      schemaVersion: 1,
      familyName: "Nhà Lan & Hùng",
      members: [
        { id: "lan", name: "Lan" },
        { id: "hung", name: "Hùng" }
      ],
      sources: [
        { id: "bank", name: "Tài khoản quỹ", openingBalance: 2_000_000 },
        { id: "cash", name: "Tiền mặt", openingBalance: 500_000 },
        { id: "wallet", name: "Ví điện tử", openingBalance: 300_000 }
      ],
      defaultGroups: groups,
      plans: [{
        id: "plan-2026-12",
        month: "2026-12",
        copiedFromMonth: null,
        commitments: [
          { memberId: "lan", amount: 10_000_000 },
          { memberId: "hung", amount: 12_000_000 }
        ],
        groups
      }],
      contributions: [
        { id: "c1", memberId: "lan", sourceId: "bank", amount: 10_000_000, date: "2026-12-01" },
        { id: "c2", memberId: "hung", sourceId: "bank", amount: 8_000_000, date: "2026-12-02" }
      ],
      expenses: [
        { id: "e1", description: "Tiền thuê nhà", amount: 4_000_000, groupId: "home", sourceId: "bank", date: "2026-12-01" },
        { id: "e2", description: "Đi chợ", amount: 1_200_000, groupId: "food", sourceId: "cash", date: "2026-12-06" },
        { id: "e3", description: "Học phí mẫu giáo", amount: 3_200_000, groupId: "kids", sourceId: "bank", date: "2026-12-10" }
      ],
      goals: [
        { id: "emergency", name: "Quỹ khẩn cấp", target: 100_000_000, saved: 35_000_000, monthlyIntent: 2_000_000, dueMonth: "2028-12", status: "active" },
        { id: "wedding", name: "Quỹ cưới", target: 200_000_000, saved: 50_000_000, monthlyIntent: 3_000_000, dueMonth: "2029-12", status: "active" }
      ]
    };
  }

  function loadData() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (isStoredDataValid(parsed)) return parsed;
      }
    } catch (error) {
      console.error("Cannot load local data", error);
    }
    const initial = blankData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }

  function isStoredDataValid(data) {
    if (data?.schemaVersion !== 1 || typeof data.familyName !== "string") return false;
    const collections = ["members", "sources", "defaultGroups", "plans", "contributions", "expenses", "goals"];
    if (collections.some(key => !Array.isArray(data[key]))) return false;
    if (!data.members.length || !data.sources.length) return false;
    const validId = item => typeof item?.id === "string" && item.id.length > 0;
    const validName = item => validId(item) && typeof item.name === "string" && item.name.trim().length > 0;
    const validMoney = value => Number.isSafeInteger(value) && value >= 0 && value <= F.MAX_SAFE_VND;
    const validDate = value => typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value);
    const memberIds = new Set(data.members.map(item => item.id));
    const sourceIds = new Set(data.sources.map(item => item.id));
    if (!data.members.every(validName) || !data.sources.every(item => validName(item) && validMoney(item.openingBalance))) return false;
    if (!data.defaultGroups.every(group => validName(group) && Number.isInteger(group.ratio) && group.ratio >= 0 && group.ratio <= 100)) return false;
    if (data.defaultGroups.reduce((sum, group) => sum + group.ratio, 0) !== 100) return false;
    if (memberIds.size !== data.members.length || sourceIds.size !== data.sources.length) return false;
    try {
      if (!data.plans.every(plan => {
        F.validatePlan(plan);
        return plan.commitments.every(item => memberIds.has(item.memberId));
      })) return false;
    } catch (error) {
      console.warn("Invalid saved plans", error.message);
      return false;
    }
    if (!data.contributions.every(item =>
      validId(item) && memberIds.has(item.memberId) && sourceIds.has(item.sourceId)
      && validMoney(item.amount) && item.amount > 0 && validDate(item.date))) return false;
    if (!data.expenses.every(item =>
      validId(item) && typeof item.description === "string" && item.description.trim()
      && typeof item.groupId === "string" && sourceIds.has(item.sourceId)
      && validMoney(item.amount) && item.amount > 0 && validDate(item.date))) return false;
    if (!data.goals.every(goal =>
      validName(goal) && validMoney(goal.target) && goal.target > 0
      && validMoney(goal.saved) && validMoney(goal.monthlyIntent) && F.validMonth(goal.dueMonth))) return false;
    return true;
  }

  function persist(nextData) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextData));
      state.data = nextData;
      return true;
    } catch (error) {
      console.error("Cannot save local data", error);
      showToast("Không thể lưu dữ liệu trên thiết bị.");
      return false;
    }
  }

  function money(value) {
    return `${moneyFormatter.format(value)} ₫`;
  }

  function monthLabel(month) {
    const [year, monthNumber] = month.split("-");
    return `Tháng ${monthNumber}/${year}`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    })[char]);
  }

  function currentPlan() {
    return F.draftPlan(state.data, state.selectedMonth);
  }

  function currentBalances() {
    return F.sourceBalances(state.data);
  }

  function render() {
    const labels = { overview: "Tổng quan", plan: "Kế hoạch", expenses: "Khoản chi", goals: "Mục tiêu", settings: "Cài đặt" };
    document.querySelector(".app-header .eyebrow").textContent = state.data.familyName.toLocaleUpperCase("vi-VN");
    title.textContent = labels[state.screen];
    document.querySelectorAll(".tab").forEach(button => {
      const active = button.dataset.screen === state.screen;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    const renderers = { overview: renderOverview, plan: renderPlan, expenses: renderExpenses, goals: renderGoals, settings: renderSettings };
    renderers[state.screen]();
    app.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function monthPicker() {
    return `
      <section class="month-picker" aria-label="Chọn tháng">
        <button type="button" data-month-offset="-1" aria-label="Tháng trước">‹</button>
        <strong>${monthLabel(state.selectedMonth)}</strong>
        <button type="button" data-month-offset="1" aria-label="Tháng sau">›</button>
      </section>`;
  }

  function renderOverview() {
    const plan = currentPlan();
    const balances = currentBalances();
    const sourceTotal = balances.reduce((sum, source) => sum + source.balance, 0);
    const goalTotal = state.data.goals.reduce((sum, goal) => sum + goal.saved, 0);
    const spending = F.monthlyExpenses(state.data, state.selectedMonth);
    const budget = F.budget(plan);
    const monthlyContributions = state.data.contributions
      .filter(item => item.date.startsWith(state.selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date));
    const contributionRows = state.data.members.map(member => {
      const actual = state.data.contributions
        .filter(item => item.memberId === member.id && item.date.startsWith(state.selectedMonth))
        .reduce((sum, item) => sum + item.amount, 0);
      const commitment = plan.commitments.find(item => item.memberId === member.id)?.amount;
      return `
        <div class="list-row">
          <div class="row-main">
            <strong>${escapeHtml(member.name)}</strong>
            ${commitment === null || commitment === undefined
              ? '<span class="state-badge">Chưa thiết lập mức góp</span>'
              : `<small>Cam kết ${money(commitment)}</small>`}
          </div>
          <span class="amount">${money(actual)}</span>
        </div>`;
    }).join("");

    app.innerHTML = `
      <div class="screen">
        <section class="balance-hero">
          <p class="hero-label">Số có thể chi hiện tại</p>
          <div class="hero-amount">${money(sourceTotal)}</div>
          <p class="hero-note">Dữ liệu chạy cục bộ trên thiết bị. Không có đồng bộ hoặc chuyển tiền thật.</p>
        </section>
        ${monthPicker()}
        <section class="metric-grid">
          ${metricCard("▦", "Kế hoạch", money(budget))}
          ${metricCard("−", "Đã chi", money(spending))}
          ${metricCard("⚑", "Tiền mục tiêu", money(goalTotal))}
          ${metricCard("Σ", "Tổng theo dõi", money(sourceTotal + goalTotal))}
        </section>
        <section class="card">
          <div class="card-title"><h3>Đóng góp tháng</h3><button id="new-contribution" class="text-button" type="button">+ Ghi góp</button></div>
          <div class="list">${contributionRows}</div>
          ${monthlyContributions.length ? `
            <div class="transaction-history">
              ${monthlyContributions.map(item => {
                const member = state.data.members.find(entry => entry.id === item.memberId);
                return `
                  <div class="list-row compact">
                    <div class="row-main">
                      <strong>${escapeHtml(member?.name ?? "Thành viên")}</strong>
                      <small>${formatDate(item.date)}</small>
                    </div>
                    <div class="row-actions">
                      <span class="amount">${money(item.amount)}</span>
                      <button class="delete-button" type="button" data-delete-contribution="${item.id}" aria-label="Xóa đóng góp của ${escapeHtml(member?.name ?? "thành viên")}">×</button>
                    </div>
                  </div>`;
              }).join("")}
            </div>` : ""}
        </section>
        <section class="card">
          <div class="card-title"><h3>Nguồn tiền</h3><span>Hiện tại</span></div>
          <div class="list">${balances.map(source => `
            <div class="list-row">
              <strong>${escapeHtml(source.name)}</strong>
              <span class="amount ${source.balance < 0 ? "negative" : ""}">${money(source.balance)}</span>
            </div>`).join("")}</div>
        </section>
      </div>`;
  }

  function metricCard(glyph, label, value) {
    return `<article class="card metric-card"><span class="glyph">${glyph}</span><span>${label}</span><strong>${value}</strong></article>`;
  }

  function renderPlan() {
    const plan = currentPlan();
    const budgetAmount = F.budget(plan);
    const allocations = F.allocate(plan);
    const commitments = state.data.members.map(member => {
      const item = plan.commitments.find(entry => entry.memberId === member.id);
      return `
        <div class="plan-group-row">
          <span>${escapeHtml(member.name)}</span>
          <input class="money-input" data-member-id="${member.id}" inputmode="numeric" pattern="[0-9]*"
            value="${item?.amount ?? ""}" aria-label="Mức góp của ${escapeHtml(member.name)}"
            placeholder="Chưa thiết lập">
        </div>`;
    }).join("");
    const groups = plan.groups.map(group => {
      const allocation = allocations.find(item => item.id === group.id)?.amount ?? 0;
      return `
        <div class="plan-group">
          <div class="plan-group-row">
            <input data-group-name="${group.id}" value="${escapeHtml(group.name)}" aria-label="Tên nhóm">
            <input class="group-ratio" data-group-ratio="${group.id}" type="number" min="0" max="100" step="1"
              value="${group.ratio}" aria-label="Tỷ lệ ${escapeHtml(group.name)} (%)">
          </div>
          <div class="row-main">
            <small id="allocation-${group.id}">Ngân sách dự kiến: ${money(allocation)}</small>
          </div>
        </div>`;
    }).join("");

    app.innerHTML = `
      <div class="screen">
        ${monthPicker()}
        ${plan.copiedFromMonth
          ? `<p class="notice">Bản nháp này được sao chép từ ${monthLabel(plan.copiedFromMonth)}. Bản sao chỉ được tạo sau khi bạn lưu.</p>`
          : ""}
        <form id="plan-form" class="card form-card">
          <div class="card-title"><h3>Mức góp mỗi tháng</h3><span id="plan-budget">${money(budgetAmount)}</span></div>
          <div class="list">${commitments}</div>
          <p class="muted" style="font-size:.72rem;margin:10px 0 0">Để trống = chưa thiết lập. Nhập 0 = không cam kết.</p>
        </form>
        <section class="card">
          <div class="card-title"><h3>Phân bổ ngân sách</h3><span>100%</span></div>
          ${groups}
          <div id="ratio-summary" class="ratio-summary"><span>Tổng tỷ lệ</span><span>${plan.groups.reduce((sum, g) => sum + g.ratio, 0)}%</span></div>
        </section>
        <p id="plan-error" class="form-error" role="alert"></p>
        <button id="save-plan" class="button primary full" type="button">Lưu kế hoạch</button>
      </div>`;
  }

  function renderExpenses() {
    const expenses = state.data.expenses
      .filter(item => item.date.startsWith(state.selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date));
    app.innerHTML = `
      <div class="screen">
        ${monthPicker()}
        <div class="screen-heading">
          <div><h2>${expenses.length} khoản chi</h2><span class="muted" style="font-size:.76rem">${money(F.monthlyExpenses(state.data, state.selectedMonth))}</span></div>
          <button id="new-expense" class="button primary" type="button">+ Thêm</button>
        </div>
        <section class="card">
          ${expenses.length ? `<div class="list">${expenses.map(expense => `
            <div class="list-row">
              <div class="row-main">
                <strong>${escapeHtml(expense.description)}</strong>
                <small>${escapeHtml(groupName(expense.groupId))} · ${formatDate(expense.date)}</small>
              </div>
              <div class="row-actions">
                <span class="amount">${money(expense.amount)}</span>
                <button class="delete-button" type="button" data-delete-expense="${expense.id}" aria-label="Xóa ${escapeHtml(expense.description)}">×</button>
              </div>
            </div>`).join("")}</div>` : `
            <div class="empty-state"><strong>Chưa có khoản chi</strong>Thêm khoản chi đầu tiên cho tháng này.</div>`}
        </section>
      </div>`;
  }

  function renderGoals() {
    app.innerHTML = `
      <div class="screen">
        <section class="balance-hero">
          <p class="hero-label">Tổng tiền mục tiêu</p>
          <div class="hero-amount">${money(state.data.goals.reduce((sum, goal) => sum + goal.saved, 0))}</div>
          <p class="hero-note">Tiền mục tiêu nằm ngoài các nguồn tiền đang dùng để chi.</p>
        </section>
        <div class="screen-heading">
          <div><h2>${state.data.goals.length} mục tiêu</h2></div>
          <button id="new-goal" class="button primary" type="button">+ Thêm</button>
        </div>
        ${state.data.goals.map(goal => {
          const progress = Math.min(100, Math.round(goal.saved / goal.target * 100));
          return `
            <article class="card">
              <div class="card-title"><h3>${escapeHtml(goal.name)}</h3><div><span>⚑ ${progress}%</span> <button class="delete-button" type="button" data-delete-goal="${goal.id}" aria-label="Xóa ${escapeHtml(goal.name)}">×</button></div></div>
              <div class="goal-track" aria-label="${progress}% đã đạt"><span style="width:${progress}%"></span></div>
              <strong>${money(goal.saved)}</strong>
              <span class="muted"> / ${money(goal.target)}</span>
              <div class="goal-footer" style="margin-top:13px">
                <span>${money(goal.monthlyIntent)}/tháng</span>
                <span>Hạn ${monthLabel(goal.dueMonth)}</span>
              </div>
            </article>`;
        }).join("")}
        ${state.data.goals.length ? "" : '<div class="empty-state"><strong>Chưa có mục tiêu</strong>Tạo mục tiêu đầu tiên để theo dõi khoản tiền đang tích lũy.</div>'}
      </div>`;
  }

  function renderSettings() {
    app.innerHTML = `
      <div class="screen">
        <form id="settings-form" class="card form-card">
          <div class="card-title"><h3>Thiết lập quỹ</h3><span>Lưu trên thiết bị</span></div>
          <label>
            Tên quỹ
            <input id="family-name" value="${escapeHtml(state.data.familyName)}" maxlength="80" required>
          </label>
          <div class="settings-section">
            <div class="settings-heading"><h3>Thành viên</h3><button id="add-member" class="text-button" type="button">+ Thêm</button></div>
            <div id="member-settings" class="settings-list">
              ${state.data.members.map(member => `
                <input data-setting-member="${member.id}" value="${escapeHtml(member.name)}" maxlength="60" aria-label="Tên thành viên" required>`).join("")}
            </div>
          </div>
          <div class="settings-section">
            <div class="settings-heading"><h3>Nguồn tiền</h3><button id="add-source" class="text-button" type="button">+ Thêm</button></div>
            <div id="source-settings" class="settings-list">
              ${state.data.sources.map(source => `
                <div class="settings-row">
                  <input data-setting-source="${source.id}" value="${escapeHtml(source.name)}" maxlength="60" aria-label="Tên nguồn tiền" required>
                  <input data-opening-source="${source.id}" class="money-input" value="${source.openingBalance}" inputmode="numeric" pattern="[0-9]*" aria-label="Số dư ban đầu của ${escapeHtml(source.name)}">
                </div>`).join("")}
            </div>
            <p class="muted" style="font-size:.72rem;margin:8px 0 0">Số dư ban đầu là số tiền có trước khi bắt đầu ghi sổ trên app.</p>
          </div>
          <p id="settings-error" class="form-error" role="alert"></p>
          <button class="button primary full" type="submit">Lưu thiết lập</button>
        </form>
        <section class="card">
          <div class="card-title"><h3>Sao lưu dữ liệu</h3><span>JSON</span></div>
          <div class="button-stack">
            <button id="export-data" class="button secondary full" type="button">Xuất bản sao lưu</button>
            <button id="import-data" class="button secondary full" type="button">Nhập bản sao lưu</button>
            <input id="import-file" type="file" accept="application/json,.json" hidden>
          </div>
          <p class="muted" style="font-size:.72rem;line-height:1.5;margin:12px 0 0">Xóa cache hoặc đổi trình duyệt có thể làm mất dữ liệu. Hãy xuất bản sao lưu định kỳ.</p>
        </section>
        <button id="clear-data" class="button danger full" type="button">Xóa hết và bắt đầu sổ mới</button>
        <button id="reset-data" class="button secondary full" type="button">Khôi phục dữ liệu mẫu</button>
      </div>`;
  }

  function groupName(groupId) {
    const fromCurrent = currentPlan().groups.find(group => group.id === groupId);
    const fallback = state.data.defaultGroups.find(group => group.id === groupId);
    return fromCurrent?.name ?? fallback?.name ?? "Chưa phân loại";
  }

  function formatDate(date) {
    return date.split("-").reverse().join("/");
  }

  function collectPlanDraft() {
    const old = currentPlan();
    const commitments = state.data.members.map(member => {
      const input = document.querySelector(`[data-member-id="${member.id}"]`);
      const raw = input.value.trim();
      return { memberId: member.id, amount: raw === "" ? null : F.parseMoney(raw) };
    });
    const groups = old.groups.map(group => ({
      id: group.id,
      name: document.querySelector(`[data-group-name="${group.id}"]`).value,
      ratio: Number(document.querySelector(`[data-group-ratio="${group.id}"]`).value)
    }));
    return { ...old, commitments, groups };
  }

  function updatePlanPreview() {
    try {
      const draft = collectPlanDraft();
      const ratio = draft.groups.reduce((sum, group) => sum + group.ratio, 0);
      const summary = document.querySelector("#ratio-summary");
      summary.classList.toggle("invalid", ratio !== 100);
      summary.innerHTML = `<span>Tổng tỷ lệ</span><span>${ratio}%</span>`;
      const allocation = F.allocate(draft);
      allocation.forEach(group => {
        document.querySelector(`#allocation-${group.id}`).textContent = `Ngân sách dự kiến: ${money(group.amount)}`;
      });
      document.querySelector("#plan-budget").textContent = money(F.budget(draft));
      document.querySelector("#plan-error").textContent = ratio === 100 ? "" : "Tổng tỷ lệ phải đúng 100%.";
      document.querySelector("#save-plan").disabled = false;
    } catch (error) {
      document.querySelector("#plan-error").textContent = error.message;
      document.querySelector("#save-plan").disabled = true;
    }
  }

  function savePlan() {
    try {
      const draft = F.validatePlan(collectPlanDraft());
      const next = structuredClone(state.data);
      next.plans = next.plans.filter(plan => plan.month !== draft.month);
      next.plans.push(draft);
      if (persist(next)) {
        showToast(`Đã lưu kế hoạch ${monthLabel(draft.month)}.`);
        render();
      }
    } catch (error) {
      document.querySelector("#plan-error").textContent = error.message;
    }
  }

  function showExpenseDialog() {
    const plan = currentPlan();
    document.querySelector("#expense-group").innerHTML =
      '<option value="">Chưa phân loại</option>' +
      plan.groups.map(group => `<option value="${group.id}">${escapeHtml(group.name)}</option>`).join("");
    document.querySelector("#expense-source").innerHTML = currentBalances()
      .map(source => `<option value="${source.id}">${escapeHtml(source.name)} · ${money(source.balance)}</option>`).join("");
    expenseForm.reset();
    const [year, month] = state.selectedMonth.split("-").map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    document.querySelector("#expense-date").value = `${state.selectedMonth}-${String(Math.min(30, lastDay)).padStart(2, "0")}`;
    document.querySelector("#expense-error").textContent = "";
    document.querySelector("#expense-warning").hidden = true;
    dialog.showModal();
    setTimeout(() => document.querySelector("#expense-description").focus(), 0);
  }

  function updateExpenseWarning() {
    const amountText = document.querySelector("#expense-amount").value.trim();
    const sourceId = document.querySelector("#expense-source").value;
    const warning = document.querySelector("#expense-warning");
    try {
      const amount = F.parseMoney(amountText);
      const source = currentBalances().find(item => item.id === sourceId);
      if (source && amount > source.balance) {
        warning.textContent = `Sau khi lưu, ${source.name} sẽ có số dư ${money(source.balance - amount)}.`;
        warning.hidden = false;
      } else {
        warning.hidden = true;
      }
    } catch {
      warning.hidden = true;
    }
  }

  function saveExpense(event) {
    event.preventDefault();
    const form = new FormData(expenseForm);
    const description = String(form.get("description") ?? "").trim();
    try {
      if (!description) throw new Error("Nội dung khoản chi không được để trống.");
      const amount = F.parseMoney(form.get("amount"));
      if (amount === 0) throw new Error("Số tiền phải lớn hơn 0.");
      const next = structuredClone(state.data);
      next.expenses.unshift({
        id: crypto.randomUUID(),
        description,
        amount,
        groupId: String(form.get("group") || ""),
        sourceId: String(form.get("source")),
        date: String(form.get("date"))
      });
      if (persist(next)) {
        dialog.close();
        state.selectedMonth = String(form.get("date")).slice(0, 7);
        render();
        showToast("Đã ghi khoản chi trên thiết bị.");
      }
    } catch (error) {
      document.querySelector("#expense-error").textContent = error.message;
    }
  }

  function showContributionDialog() {
    contributionForm.querySelector("[name=member]").innerHTML = state.data.members
      .map(member => `<option value="${member.id}">${escapeHtml(member.name)}</option>`).join("");
    contributionForm.querySelector("[name=source]").innerHTML = state.data.sources
      .map(source => `<option value="${source.id}">${escapeHtml(source.name)}</option>`).join("");
    contributionForm.reset();
    contributionForm.querySelector("[name=date]").value = todayForSelectedMonth();
    document.querySelector("#contribution-error").textContent = "";
    contributionDialog.showModal();
    setTimeout(() => document.querySelector("#contribution-amount").focus(), 0);
  }

  function todayForSelectedMonth() {
    const today = new Date();
    if (state.selectedMonth === currentMonth()) {
      return `${state.selectedMonth}-${String(today.getDate()).padStart(2, "0")}`;
    }
    return `${state.selectedMonth}-01`;
  }

  function saveContribution(event) {
    event.preventDefault();
    const form = new FormData(contributionForm);
    try {
      const amount = F.parseMoney(form.get("amount"));
      if (amount === 0) throw new Error("Số tiền góp phải lớn hơn 0.");
      const next = structuredClone(state.data);
      next.contributions.unshift({
        id: crypto.randomUUID(),
        memberId: String(form.get("member")),
        sourceId: String(form.get("source")),
        amount,
        date: String(form.get("date"))
      });
      if (persist(next)) {
        contributionDialog.close();
        state.selectedMonth = String(form.get("date")).slice(0, 7);
        render();
        showToast("Đã ghi đóng góp trên thiết bị.");
      }
    } catch (error) {
      document.querySelector("#contribution-error").textContent = error.message;
    }
  }

  function showGoalDialog() {
    goalForm.reset();
    const [year, month] = state.selectedMonth.split("-").map(Number);
    document.querySelector("#goal-due").value = `${year + 1}-${String(month).padStart(2, "0")}`;
    document.querySelector("#goal-error").textContent = "";
    goalDialog.showModal();
    setTimeout(() => document.querySelector("#goal-name").focus(), 0);
  }

  function saveGoal(event) {
    event.preventDefault();
    const form = new FormData(goalForm);
    try {
      const name = String(form.get("name") ?? "").trim();
      if (!name) throw new Error("Tên mục tiêu không được để trống.");
      const target = F.parseMoney(form.get("target"));
      const saved = F.parseMoney(String(form.get("saved") || "0"));
      const monthlyIntent = F.parseMoney(String(form.get("monthlyIntent") || "0"));
      if (target === 0) throw new Error("Số tiền mục tiêu phải lớn hơn 0.");
      const next = structuredClone(state.data);
      next.goals.push({
        id: crypto.randomUUID(),
        name,
        target,
        saved,
        monthlyIntent,
        dueMonth: String(form.get("dueMonth")),
        status: "active"
      });
      if (persist(next)) {
        goalDialog.close();
        render();
        showToast("Đã thêm mục tiêu.");
      }
    } catch (error) {
      document.querySelector("#goal-error").textContent = error.message;
    }
  }

  function saveSettings(event) {
    event.preventDefault();
    try {
      const next = structuredClone(state.data);
      const familyName = document.querySelector("#family-name").value.trim();
      if (!familyName) throw new Error("Tên quỹ không được để trống.");
      const members = Array.from(document.querySelectorAll("[data-setting-member]")).map(input => ({
        id: input.dataset.settingMember,
        name: input.value.trim()
      }));
      const sources = Array.from(document.querySelectorAll("[data-setting-source]")).map(input => ({
        id: input.dataset.settingSource,
        name: input.value.trim(),
        openingBalance: F.parseMoney(document.querySelector(`[data-opening-source="${input.dataset.settingSource}"]`).value)
      }));
      if (members.some(member => !member.name)) throw new Error("Tên thành viên không được để trống.");
      if (sources.some(source => !source.name)) throw new Error("Tên nguồn tiền không được để trống.");
      next.familyName = familyName;
      next.members = members;
      next.sources = sources;
      next.plans.forEach(plan => {
        members.forEach(member => {
          if (!plan.commitments.some(item => item.memberId === member.id)) {
            plan.commitments.push({ memberId: member.id, amount: null });
          }
        });
      });
      if (persist(next)) {
        render();
        showToast("Đã lưu thiết lập.");
      }
    } catch (error) {
      document.querySelector("#settings-error").textContent = error.message;
    }
  }

  function addMemberSetting() {
    const input = document.createElement("input");
    input.dataset.settingMember = crypto.randomUUID();
    input.maxLength = 60;
    input.required = true;
    input.placeholder = "Tên thành viên mới";
    input.setAttribute("aria-label", "Tên thành viên mới");
    document.querySelector("#member-settings").append(input);
    input.focus();
  }

  function addSourceSetting() {
    const sourceId = crypto.randomUUID();
    const row = document.createElement("div");
    row.className = "settings-row";
    row.innerHTML = `
      <input data-setting-source="${sourceId}" maxlength="60" required placeholder="Tên nguồn mới" aria-label="Tên nguồn mới">
      <input data-opening-source="${sourceId}" class="money-input" value="0" inputmode="numeric" pattern="[0-9]*" aria-label="Số dư ban đầu">`;
    document.querySelector("#source-settings").append(row);
    row.querySelector("input").focus();
  }

  function deleteExpense(id) {
    const item = state.data.expenses.find(expense => expense.id === id);
    if (!item || !window.confirm(`Xóa khoản chi "${item.description}"?`)) return;
    const next = structuredClone(state.data);
    next.expenses = next.expenses.filter(expense => expense.id !== id);
    if (persist(next)) {
      render();
      showToast("Đã xóa khoản chi.");
    }
  }

  function deleteGoal(id) {
    const item = state.data.goals.find(goal => goal.id === id);
    if (!item || !window.confirm(`Xóa mục tiêu "${item.name}" và số tiền đã tích lũy trong hồ sơ?`)) return;
    const next = structuredClone(state.data);
    next.goals = next.goals.filter(goal => goal.id !== id);
    if (persist(next)) {
      render();
      showToast("Đã xóa mục tiêu.");
    }
  }

  function deleteContribution(id) {
    const item = state.data.contributions.find(contribution => contribution.id === id);
    if (!item || !window.confirm(`Xóa khoản đóng góp ${money(item.amount)}?`)) return;
    const next = structuredClone(state.data);
    next.contributions = next.contributions.filter(contribution => contribution.id !== id);
    if (persist(next)) {
      render();
      showToast("Đã xóa đóng góp.");
    }
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `quy-gia-dinh-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Đã xuất bản sao lưu JSON.");
  }

  async function importData(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!isStoredDataValid(parsed)) throw new Error("Tệp không phải dữ liệu Quỹ Gia Đình hợp lệ.");
      if (!window.confirm("Thay thế toàn bộ dữ liệu hiện tại bằng bản sao lưu này?")) return;
      if (persist(parsed)) {
        state.selectedMonth = currentMonth();
        render();
        showToast("Đã nhập dữ liệu.");
      }
    } catch (error) {
      document.querySelector("#settings-error").textContent = `Không thể nhập dữ liệu: ${error.message}`;
    } finally {
      document.querySelector("#import-file").value = "";
    }
  }

  function resetData() {
    if (!window.confirm("Khôi phục toàn bộ dữ liệu mẫu? Các thay đổi cục bộ sẽ bị mất.")) return;
    if (persist(sampleData())) {
      state.selectedMonth = "2026-12";
      render();
      showToast("Đã khôi phục dữ liệu mẫu.");
    }
  }

  function clearData() {
    if (!window.confirm("Xóa toàn bộ dữ liệu hiện tại và bắt đầu một sổ mới? Hãy xuất bản sao lưu trước nếu cần.")) return;
    if (persist(blankData())) {
      state.selectedMonth = currentMonth();
      render();
      showToast("Đã tạo sổ local mới.");
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 2400);
  }

  document.querySelectorAll(".tab").forEach(button => {
    button.addEventListener("click", () => {
      state.screen = button.dataset.screen;
      render();
    });
  });

  app.addEventListener("click", event => {
    const monthButton = event.target.closest("[data-month-offset]");
    if (monthButton) {
      state.selectedMonth = F.adjacentMonth(state.selectedMonth, Number(monthButton.dataset.monthOffset));
      render();
      return;
    }
    if (event.target.closest("#save-plan")) savePlan();
    if (event.target.closest("#new-expense")) showExpenseDialog();
    if (event.target.closest("#new-contribution")) showContributionDialog();
    if (event.target.closest("#new-goal")) showGoalDialog();
    if (event.target.closest("#add-member")) addMemberSetting();
    if (event.target.closest("#add-source")) addSourceSetting();
    if (event.target.closest("#export-data")) exportData();
    if (event.target.closest("#import-data")) document.querySelector("#import-file").click();
    if (event.target.closest("#clear-data")) clearData();
    if (event.target.closest("#reset-data")) resetData();
    const expenseDelete = event.target.closest("[data-delete-expense]");
    if (expenseDelete) deleteExpense(expenseDelete.dataset.deleteExpense);
    const goalDelete = event.target.closest("[data-delete-goal]");
    if (goalDelete) deleteGoal(goalDelete.dataset.deleteGoal);
    const contributionDelete = event.target.closest("[data-delete-contribution]");
    if (contributionDelete) deleteContribution(contributionDelete.dataset.deleteContribution);
  });
  app.addEventListener("input", event => {
    if (state.screen === "plan" && event.target.matches("input")) updatePlanPreview();
  });
  app.addEventListener("submit", event => {
    if (event.target.id === "settings-form") saveSettings(event);
  });
  app.addEventListener("change", event => {
    if (event.target.id === "import-file") importData(event.target.files[0]);
  });
  expenseForm.addEventListener("submit", saveExpense);
  contributionForm.addEventListener("submit", saveContribution);
  goalForm.addEventListener("submit", saveGoal);
  document.querySelector("#expense-amount").addEventListener("input", updateExpenseWarning);
  document.querySelector("#expense-source").addEventListener("change", updateExpenseWarning);
  document.querySelector("#close-expense").addEventListener("click", () => dialog.close());
  document.querySelector("#cancel-expense").addEventListener("click", () => dialog.close());
  document.querySelector("#close-contribution").addEventListener("click", () => contributionDialog.close());
  document.querySelector("#cancel-contribution").addEventListener("click", () => contributionDialog.close());
  document.querySelector("#close-goal").addEventListener("click", () => goalDialog.close());
  document.querySelector("#cancel-goal").addEventListener("click", () => goalDialog.close());

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    const button = document.querySelector("#install-button");
    button.hidden = false;
    button.addEventListener("click", async () => {
      await installPrompt.prompt();
      button.hidden = true;
      installPrompt = null;
    }, { once: true });
  });

  window.addEventListener("appinstalled", () => showToast("Đã cài Quỹ Gia Đình."));
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(error => console.error("Service worker error", error));
    });
  }

  render();
})();
