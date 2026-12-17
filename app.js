(function () {
  "use strict";

  const finance = window.AutopilotFinance;
  const STORAGE_KEY = "autopilot-stage1-state";
  const today = new Date();
  const isoDate = (offset) => {
    const date = new Date(today);
    date.setDate(date.getDate() + offset);
    return date.toISOString().slice(0, 10);
  };

  const defaults = {
    balanceCents: 500000,
    reserveCents: 300000,
    reserveCategories: ["Moradia", "Alimentação", "Saúde", "Emergências"],
    transactions: [
      { id: "tx-1", date: isoDate(-2), description: "Supermercado", amountCents: -32000, category: "Alimentação", type: "essential" },
      { id: "tx-2", date: isoDate(-3), description: "Netflix", amountCents: -5590, category: "Entretenimento", type: "discretionary" },
      { id: "tx-3", date: isoDate(-4), description: "Uber", amountCents: -2890, category: "Transporte", type: "discretionary" },
      { id: "tx-4", date: isoDate(-5), description: "Farmácia", amountCents: -14500, category: "Saúde", type: "essential" },
      { id: "tx-5", date: isoDate(-6), description: "Ifood", amountCents: -8760, category: "Alimentação", type: "discretionary" }
    ],
    bills: [
      { id: "bill-1", name: "Aluguel", description: "Residência", amountCents: 180000, category: "Moradia", dueDate: isoDate(3), priority: 3, status: "pending", recurrence: "Mensal", notes: "" },
      { id: "bill-2", name: "Energia", description: "Conta mensal", amountCents: 28500, category: "Moradia", dueDate: isoDate(5), priority: 2, status: "pending", recurrence: "Mensal", notes: "" },
      { id: "bill-3", name: "Internet", description: "Plano residencial", amountCents: 11990, category: "Moradia", dueDate: isoDate(8), priority: 2, status: "pending", recurrence: "Mensal", notes: "" },
      { id: "bill-4", name: "Supermercado", description: "Compras essenciais", amountCents: 65000, category: "Alimentação", dueDate: isoDate(12), priority: 3, status: "pending", recurrence: "Não recorrente", notes: "" }
    ]
  };

  function loadState() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (stored && Array.isArray(stored.bills)) {
        if (!Array.isArray(stored.transactions)) stored.transactions = JSON.parse(JSON.stringify(defaults.transactions));
        return stored;
      }
    } catch (error) {
      console.warn("Não foi possível carregar os dados locais.", error);
    }
    return JSON.parse(JSON.stringify(defaults));
  }

  let state = loadState();

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
  }

  function formatDate(date) {
    if (!date) return "-";
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${date}T12:00:00`));
  }

  function priorityName(priority) {
    return priority === 3 ? "Alta" : priority === 2 ? "Média" : "Baixa";
  }

  function openModal(modal) { modal.classList.add("open"); }
  function closeModal(modal) { modal.classList.remove("open"); }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === viewName));
    const view = document.getElementById(`${viewName}View`);
    if (view) view.classList.add("active");
    const titles = { dashboard: "Visão geral", bills: "Contas", statement: "Extrato", reserve: "Reserva financeira", simulation: "Simulação", assistant: "AUTOPILOT AI" };
    document.getElementById("pageTitle").textContent = titles[viewName] || "Autopilot";
    document.getElementById("sidebar").classList.remove("open");
    if (viewName === "assistant") renderAssistant();
  }

  function render() {
    const scenario = finance.calculateScenario(state.balanceCents, state.reserveCents, state.bills);
    const score = finance.calculateHealthScore(state.balanceCents, state.reserveCents, state.bills);
    const reservePercent = scenario.balance ? Math.round(scenario.reserve / scenario.balance * 100) : 0;

    document.getElementById("totalBalance").textContent = finance.formatCurrency(scenario.balance);
    document.getElementById("protectedBalance").textContent = finance.formatCurrency(scenario.reserve);
    document.getElementById("availableBalance").textContent = finance.formatCurrency(scenario.available);
    document.getElementById("reserveProgress").style.width = `${Math.min(100, reservePercent)}%`;
    document.getElementById("reserveProgressText").textContent = `${reservePercent}% do saldo protegido`;
    document.getElementById("availableHint").textContent = scenario.available > 0 ? "Após proteger sua reserva" : "Reserva maior que o saldo disponível";

    document.getElementById("totalBills").textContent = scenario.totalBills;
    document.getElementById("plannedPayments").textContent = finance.formatCurrency(scenario.pendingTotal);
    document.getElementById("pendingBills").textContent = scenario.pendingCount;
    document.getElementById("pendingCount").textContent = scenario.pendingCount;
    document.getElementById("paidBills").textContent = state.bills.filter((bill) => bill.status === "paid").length;

    document.getElementById("healthScore").textContent = score;
    document.getElementById("healthRing").style.setProperty("--score", `${score}%`);
    document.getElementById("healthBadge").textContent = score >= 70 ? "Saudável" : score >= 40 ? "Em atenção" : "Crítico";
    document.getElementById("healthTitle").textContent = score >= 70 ? "Planejamento protegido" : score >= 40 ? "Há espaço para melhorar" : "Reserva ou caixa insuficientes";
    document.getElementById("healthDescription").textContent = scenario.available >= scenario.pendingTotal
      ? "Sua reserva está protegida e o saldo cobre os pagamentos pendentes."
      : "O saldo disponível não cobre todas as contas pendentes. Priorize os vencimentos essenciais.";

    renderUpcoming();
    renderBillsTable();
    renderStatement();
    renderReserve();
    renderSimulationList();
  }

  function classifyTransaction(description) {
    const text = description.toLowerCase();
    const essential = ["mercado", "supermercado", "farmácia", "farmacia", "aluguel", "energia", "agua", "água", "internet", "escola", "hospital", "plano de saúde", "transporte", "uber", "99", "ônibus", "onibus", "metro", "metrô"];
    const discretionary = ["netflix", "spotify", "ifood", "ifood", "delivery", "restaurante", "lanches", "pizza", "bar", "shopping", "jogo", "games", "steam", "amazon", "loja", "cinema", "academia"];
    if (essential.some((word) => text.includes(word))) return "essential";
    if (discretionary.some((word) => text.includes(word))) return "discretionary";
    return "essential";
  }

  function renderStatement() {
    const filter = document.getElementById("statementFilter")?.value || "all";
    const transactions = [...(state.transactions || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const debitTransactions = transactions.filter((transaction) => transaction.amountCents < 0);
    const waste = debitTransactions.filter((transaction) => transaction.type === "discretionary");
    const spending = debitTransactions.reduce((sum, transaction) => sum + Math.abs(transaction.amountCents), 0);
    const wasteTotal = waste.reduce((sum, transaction) => sum + Math.abs(transaction.amountCents), 0);

    document.getElementById("statementSpending").textContent = finance.formatCurrency(spending);
    document.getElementById("statementWaste").textContent = finance.formatCurrency(wasteTotal);
    document.getElementById("statementSavings").textContent = finance.formatCurrency(wasteTotal);

    const visible = transactions.filter((transaction) => filter === "all" || transaction.type === filter);
    const list = document.getElementById("statementList");
    if (!visible.length) {
      list.innerHTML = '<div class="empty-insight">Nenhuma movimentação encontrada neste filtro.</div>';
    } else {
      list.innerHTML = visible.map((transaction) => `
        <div class="statement-row">
          <div class="statement-row-icon">${transaction.amountCents < 0 ? "↓" : "↑"}</div>
          <div class="statement-row-info"><strong>${escapeHtml(transaction.description)}</strong><span>${escapeHtml(transaction.category)} · ${formatDate(transaction.date)}</span></div>
          <span class="statement-type ${transaction.type}">${transaction.type === "discretionary" ? "Supérfluo" : "Essencial"}</span>
          <strong class="statement-row-value ${transaction.amountCents > 0 ? "credit" : ""}">${finance.formatCurrency(transaction.amountCents)}</strong>
        </div>`).join("");
    }

    const insight = document.getElementById("statementInsight");
    if (!waste.length) {
      insight.innerHTML = '<div class="empty-insight">Nenhum gasto supérfluo identificado no extrato atual.</div>';
    } else {
      const byCategory = {};
      waste.forEach((transaction) => {
        byCategory[transaction.category] = (byCategory[transaction.category] || 0) + Math.abs(transaction.amountCents);
      });
      const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3);
      insight.innerHTML = categories.map(([category, amount]) => `
        <div class="insight-card">
          <strong>${escapeHtml(category)}: ${finance.formatCurrency(amount)}</strong>
          <span>Considere reduzir ou adiar estas despesas antes de comprometer a reserva financeira.</span>
        </div>`).join("");
    }
  }

  function parseBrazilianAmount(raw) {
    if (!raw) return 0;
    let cleaned = String(raw).trim().replace(/[R$\s]/gi, "");
    const negative = /^\(/.test(cleaned) || cleaned.includes("-");
    cleaned = cleaned.replace(/[()\-]/g, "").replace(/\./g, "").replace(",", ".");
    const amount = Number(cleaned);
    if (!Number.isFinite(amount)) return 0;
    return Math.round(amount * 100) * (negative ? -1 : 1);
  }

  function parseStatementText(text) {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return [];
    const separator = lines[0].includes(";") ? ";" : lines[0].includes("\t") ? "\t" : ",";
    const firstCells = lines[0].split(separator).map((cell) => cell.trim().toLowerCase());
    const hasHeader = firstCells.some((cell) => ["data", "date", "descrição", "descricao", "description", "valor", "amount", "lançamento", "lancamento"].includes(cell));
    const rows = hasHeader ? lines.slice(1) : lines;
    const header = hasHeader ? firstCells : null;

    return rows.map((line, index) => {
      const cells = line.split(separator).map((cell) => cell.trim().replace(/^"|"$/g, ""));
      let date = "";
      let description = "";
      let amountCents = 0;

      if (header) {
        const dateIndex = header.findIndex((cell) => ["data", "date"].includes(cell));
        const descriptionIndex = header.findIndex((cell) => ["descrição", "descricao", "description", "lançamento", "lancamento", "histórico", "historico"].includes(cell));
        const amountIndex = header.findIndex((cell) => ["valor", "amount", "value"].includes(cell));
        date = dateIndex >= 0 ? cells[dateIndex] : "";
        description = descriptionIndex >= 0 ? cells[descriptionIndex] : cells.join(" ");
        amountCents = amountIndex >= 0 ? parseBrazilianAmount(cells[amountIndex]) : 0;
      } else if (cells.length >= 3) {
        date = cells[0];
        description = cells[1];
        amountCents = parseBrazilianAmount(cells[2]);
      } else {
        return null;
      }

      const isoDateMatch = date.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
      if (isoDateMatch) date = `${isoDateMatch[3]}-${isoDateMatch[2]}-${isoDateMatch[1]}`;
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = isoDate(-index);
      if (!description || amountCents === 0) return null;

      return {
        id: `tx-${Date.now()}-${index}`,
        date,
        description,
        amountCents,
        category: classifyTransaction(description) === "essential" ? "Essencial" : "Opcional",
        type: classifyTransaction(description)
      };
    }).filter(Boolean);
  }

  function renderUpcoming() {
    const container = document.getElementById("upcomingBills");
    const bills = finance.prioritizeBills(state.bills).slice(0, 4);
    if (!bills.length) {
      container.innerHTML = '<div class="empty-state visible"><h3>Sem pagamentos pendentes</h3></div>';
      return;
    }
    container.innerHTML = bills.map((bill) => `
      <div class="bill-row">
        <div class="bill-row-icon">▦</div>
        <div class="bill-row-info"><strong>${escapeHtml(bill.name)}</strong><span>${escapeHtml(bill.category)} · vence ${formatDate(bill.dueDate)}</span></div>
        <div class="bill-row-value"><strong>${finance.formatCurrency(bill.amountCents)}</strong><span>${priorityName(bill.priority)} prioridade</span></div>
      </div>`).join("");
  }

  function renderBillsTable() {
    const search = document.getElementById("billSearch").value.trim().toLowerCase();
    const category = document.getElementById("categoryFilter").value;
    const sort = document.getElementById("sortBills").value;
    let bills = state.bills.filter((bill) => (!search || `${bill.name} ${bill.description}`.toLowerCase().includes(search)) && (category === "all" || bill.category === category));
    bills = [...bills].sort((a, b) => sort === "amount" ? b.amountCents - a.amountCents : sort === "priority" ? b.priority - a.priority : String(a.dueDate).localeCompare(String(b.dueDate)));

    const tbody = document.getElementById("billsTable");
    tbody.innerHTML = bills.map((bill) => `
      <tr>
        <td><div class="bill-name"><strong>${escapeHtml(bill.name)}</strong><span>${escapeHtml(bill.description || bill.recurrence)}</span></div></td>
        <td>${escapeHtml(bill.category)}</td>
        <td>${formatDate(bill.dueDate)}</td>
        <td><span class="priority-tag priority-${bill.priority === 3 ? "high" : bill.priority === 2 ? "medium" : "low"}">${priorityName(bill.priority)}</span></td>
        <td><strong>${finance.formatCurrency(bill.amountCents)}</strong></td>
        <td><span class="status-tag status-${bill.status}">${bill.status === "paid" ? "Paga" : "Pendente"}</span></td>
        <td><div class="table-actions">
          ${bill.status === "pending" ? `<button class="pay-action" data-action="pay" data-id="${bill.id}" title="Marcar como paga" type="button">✓</button>` : ""}
          <button data-action="edit" data-id="${bill.id}" title="Editar" type="button">✎</button>
          <button data-action="delete" data-id="${bill.id}" title="Excluir" type="button">⌫</button>
        </div></td>
      </tr>`).join("");
    document.getElementById("billsEmpty").classList.toggle("visible", bills.length === 0);
  }

  function renderReserve() {
    const scenario = finance.calculateScenario(state.balanceCents, state.reserveCents, state.bills);
    const percent = scenario.balance ? Math.round(scenario.reserve / scenario.balance * 100) : 0;
    document.getElementById("reservePercent").textContent = `${percent}%`;
    document.getElementById("reserveDonut").style.setProperty("--reserve-score", `${percent}%`);
    document.getElementById("reserveTotal").textContent = finance.formatCurrency(scenario.balance);
    document.getElementById("reserveCurrent").textContent = finance.formatCurrency(scenario.reserve);
    document.getElementById("reserveAvailable").textContent = finance.formatCurrency(scenario.available);
    document.getElementById("reserveAmount").value = (scenario.reserve / 100).toFixed(2).replace(".", ",");

    const categories = ["Moradia", "Alimentação", "Transporte", "Educação", "Saúde", "Dependentes", "Emergências", "Outras despesas"];
    document.getElementById("reserveCategories").innerHTML = categories.map((category) => `
      <label class="category-chip"><input type="checkbox" value="${category}" ${state.reserveCategories.includes(category) ? "checked" : ""} /> ${category}</label>`).join("");
  }

  function renderSimulationList() {
    const container = document.getElementById("simulationBills");
    const pending = finance.prioritizeBills(state.bills);
    container.innerHTML = pending.length ? pending.map((bill) => `
      <label class="simulation-item">
        <input type="checkbox" value="${bill.id}" checked />
        <span><strong>${escapeHtml(bill.name)}</strong><span>${escapeHtml(bill.category)} · vence ${formatDate(bill.dueDate)}</span></span>
        <strong>${finance.formatCurrency(bill.amountCents)}</strong>
      </label>`).join("") : '<div class="empty-state visible"><h3>Sem contas pendentes</h3></div>';
  }

  function runSimulation() {
    const selectedIds = [...document.querySelectorAll("#simulationBills input:checked")].map((input) => input.value);
    const selectedBills = state.bills.filter((bill) => selectedIds.includes(bill.id));
    const result = finance.simulatePayments(state.balanceCents, state.reserveCents, selectedBills);
    const container = document.getElementById("simulationResult");
    const hasDeficit = result.deferred.length > 0;
    container.innerHTML = `
      <div class="simulation-results">
        <p class="eyebrow">Resultado da simulação</p><h3>${hasDeficit ? "Saldo insuficiente" : "Pagamentos cobertos"}</h3>
        <div class="result-total">
          <div><span>Disponível</span><strong>${finance.formatCurrency(result.available)}</strong></div>
          <div><span>Aprovados</span><strong class="green-text">${finance.formatCurrency(result.approvedTotal)}</strong></div>
          <div><span>Restante</span><strong>${finance.formatCurrency(result.remaining)}</strong></div>
        </div>
        <div class="simulation-recommendation">
          ${result.approved.length ? `<strong>${result.approved.length} conta(s) podem ser pagas.</strong><br>` : ""}
          ${result.deferred.length ? `<strong>${result.deferred.length} conta(s) não cabem no saldo atual:</strong> ${result.deferred.map((bill) => escapeHtml(bill.name)).join(", ")}.<br>Considere renegociar vencimentos ou proteger apenas categorias essenciais.` : "Todas as contas selecionadas estão dentro da reserva protegida."}
        </div>
      </div>`;
  }

  function renderAssistant() {
    const messages = document.getElementById("assistantMessages");
    const mode = document.getElementById("aiMode");
    fetch("http://127.0.0.1:8000/health", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((health) => {
        if (health?.ai_configured) mode.textContent = "Gemini conectado";
        else if (health) mode.textContent = "Fallback local";
        else mode.textContent = "Regras locais";
      })
      .catch(() => { mode.textContent = "Regras locais"; });
    if (messages.dataset.rendered) return;
    messages.dataset.rendered = "true";
    const scenario = finance.calculateScenario(state.balanceCents, state.reserveCents, state.bills);
    messages.innerHTML = `<div class="message bot">Olá! Analisei seu cenário atual: sua reserva protege ${finance.formatCurrency(scenario.reserve)} e restam ${finance.formatCurrency(scenario.available)} para pagamentos. Posso explicar prioridades ou simular alternativas. Nenhuma movimentação financeira será executada.</div>`;
  }

  function answerAssistant(question) {
    const text = question.toLowerCase();
    const scenario = finance.calculateScenario(state.balanceCents, state.reserveCents, state.bills);
    let answer;
    if (text.includes("reserva")) answer = `Sua reserva atual é ${finance.formatCurrency(scenario.reserve)}, representando ${scenario.balance ? Math.round(scenario.reserve / scenario.balance * 100) : 0}% do saldo informado. Ela permanece protegida em todas as recomendações.`;
    else if (text.includes("pagar") || text.includes("prior") || text.includes("conta")) {
      const bills = finance.prioritizeBills(state.bills).slice(0, 3);
      answer = bills.length ? `A prioridade recomendada é: ${bills.map((bill) => `${bill.name} (${finance.formatCurrency(bill.amountCents)})`).join(", ")}. A ordem considera prioridade declarada e vencimento, sem usar o saldo reservado.` : "Não há contas pendentes no momento.";
    } else if (text.includes("saldo") || text.includes("dispon")) answer = `Você informou ${finance.formatCurrency(scenario.balance)}. Após proteger ${finance.formatCurrency(scenario.reserve)}, restam ${finance.formatCurrency(scenario.available)} para contas pendentes.`;
    else if (text.includes("risco") || text.includes("insuf")) answer = scenario.available >= scenario.pendingTotal ? "Não identifiquei insuficiência para o conjunto atual de contas pendentes." : `Há risco de insuficiência: faltam ${finance.formatCurrency(scenario.pendingTotal - scenario.available)} em relação ao saldo disponível, antes de considerar outras despesas.`;
    else answer = `Analisei seu cenário: saldo de ${finance.formatCurrency(scenario.balance)}, reserva protegida de ${finance.formatCurrency(scenario.reserve)} e ${scenario.pendingCount} conta(s) pendente(s). Posso indicar prioridades, explicar riscos ou comparar alternativas na simulação.`;
    return answer;
  }

  async function askAI(question) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch("http://127.0.0.1:8000/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          question,
          balance_cents: state.balanceCents,
          reserve_cents: state.reserveCents,
          bills: state.bills.map((bill) => ({
            id: bill.id,
            name: bill.name,
            amount_cents: bill.amountCents,
            priority: bill.priority,
            due_date: bill.dueDate,
            status: bill.status,
            category: bill.category
          }))
        })
      });
      if (!response.ok) return null;
      const result = await response.json();
      return result.answer || null;
    } catch (error) {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  function openBillModal(bill = null) {
    document.getElementById("billForm").reset();
    document.getElementById("billId").value = bill?.id || "";
    document.getElementById("modalEyebrow").textContent = bill ? "Editar despesa" : "Nova despesa";
    document.getElementById("modalTitle").textContent = bill ? "Editar conta" : "Cadastrar conta";
    document.getElementById("billName").value = bill?.name || "";
    document.getElementById("billAmount").value = bill ? (bill.amountCents / 100).toFixed(2).replace(".", ",") : "";
    document.getElementById("billCategory").value = bill?.category || "Moradia";
    document.getElementById("billDueDate").value = bill?.dueDate || isoDate(7);
    document.getElementById("billPriority").value = String(bill?.priority || 2);
    document.getElementById("billDescription").value = bill?.description || "";
    document.getElementById("billRecurrence").value = bill?.recurrence || "Não recorrente";
    document.getElementById("billNotes").value = bill?.notes || "";
    document.getElementById("billError").textContent = "";
    openModal(document.getElementById("modalBackdrop"));
  }

  document.querySelectorAll(".nav-item[data-view]").forEach((item) => item.addEventListener("click", () => switchView(item.dataset.view)));
  document.querySelectorAll("[data-view-link]").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.viewLink)));
  document.querySelectorAll(".edit-balance").forEach((button) => button.addEventListener("click", () => {
    document.getElementById("balanceInput").value = (state.balanceCents / 100).toFixed(2).replace(".", ",");
    openModal(document.getElementById("balanceModalBackdrop"));
  }));
  document.getElementById("menuButton").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
  document.getElementById("addBillButton").addEventListener("click", () => openBillModal());
  document.getElementById("emptyAddBill").addEventListener("click", () => openBillModal());
  document.getElementById("closeModal").addEventListener("click", () => closeModal(document.getElementById("modalBackdrop")));
  document.getElementById("cancelModal").addEventListener("click", () => closeModal(document.getElementById("modalBackdrop")));
  document.getElementById("closeBalanceModal").addEventListener("click", () => closeModal(document.getElementById("balanceModalBackdrop")));
  document.getElementById("cancelBalanceModal").addEventListener("click", () => closeModal(document.getElementById("balanceModalBackdrop")));
  document.getElementById("modalBackdrop").addEventListener("click", (event) => { if (event.target === event.currentTarget) closeModal(event.currentTarget); });
  document.getElementById("balanceModalBackdrop").addEventListener("click", (event) => { if (event.target === event.currentTarget) closeModal(event.currentTarget); });

  function openStatementModal() {
    document.getElementById("statementText").value = "";
    document.getElementById("statementFile").value = "";
    document.getElementById("statementError").textContent = "";
    openModal(document.getElementById("statementModalBackdrop"));
  }

  document.getElementById("importStatementButton").addEventListener("click", openStatementModal);
  document.getElementById("statementImportButton").addEventListener("click", openStatementModal);
  document.getElementById("closeStatementModal").addEventListener("click", () => closeModal(document.getElementById("statementModalBackdrop")));
  document.getElementById("cancelStatementModal").addEventListener("click", () => closeModal(document.getElementById("statementModalBackdrop")));
  document.getElementById("statementModalBackdrop").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeModal(event.currentTarget);
  });

  document.getElementById("statementFile").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { document.getElementById("statementText").value = String(reader.result || ""); };
    reader.onerror = () => { document.getElementById("statementError").textContent = "Não foi possível ler o arquivo."; };
    reader.readAsText(file);
  });

  document.getElementById("statementForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = document.getElementById("statementText").value.trim();
    const transactions = parseStatementText(text);
    if (!transactions.length) {
      document.getElementById("statementError").textContent = "Informe data, descrição e valor em cada linha.";
      return;
    }
    state.transactions = transactions;
    saveState();
    closeModal(document.getElementById("statementModalBackdrop"));
    render();
    switchView("statement");
    showToast(`${transactions.length} movimentação(ões) analisada(s).`);
  });

  document.getElementById("statementFilter").addEventListener("change", renderStatement);

  document.querySelectorAll("[data-view-target]").forEach((card) => {
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    const activate = () => switchView(card.dataset.viewTarget);
    card.addEventListener("click", activate);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activate();
      }
    });
  });

  document.getElementById("billForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = document.getElementById("billName").value.trim();
    const amountCents = finance.parseCurrency(document.getElementById("billAmount").value);
    const dueDate = document.getElementById("billDueDate").value;
    if (!name || amountCents <= 0 || !dueDate) {
      document.getElementById("billError").textContent = "Informe nome, valor maior que zero e vencimento.";
      return;
    }
    const id = document.getElementById("billId").value;
    const bill = {
      id: id || `bill-${Date.now()}`,
      name,
      description: document.getElementById("billDescription").value.trim(),
      amountCents,
      category: document.getElementById("billCategory").value,
      dueDate,
      priority: Number(document.getElementById("billPriority").value),
      status: id ? state.bills.find((item) => item.id === id)?.status || "pending" : "pending",
      recurrence: document.getElementById("billRecurrence").value,
      notes: document.getElementById("billNotes").value.trim()
    };
    if (id) state.bills = state.bills.map((item) => item.id === id ? bill : item);
    else state.bills.push(bill);
    saveState();
    closeModal(document.getElementById("modalBackdrop"));
    render();
    showToast(id ? "Conta atualizada." : "Conta cadastrada.");
  });

  document.getElementById("billsTable").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const bill = state.bills.find((item) => item.id === button.dataset.id);
    if (!bill) return;
    if (button.dataset.action === "edit") openBillModal(bill);
    if (button.dataset.action === "delete") {
      if (window.confirm(`Excluir a conta "${bill.name}"?`)) {
        state.bills = state.bills.filter((item) => item.id !== bill.id);
        saveState();
        render();
        showToast("Conta excluída.");
      }
    }
    if (button.dataset.action === "pay") {
      bill.status = "paid";
      saveState();
      render();
      showToast(`${bill.name} marcada como paga.`);
    }
  });

  document.getElementById("billSearch").addEventListener("input", renderBillsTable);
  document.getElementById("categoryFilter").addEventListener("change", renderBillsTable);
  document.getElementById("sortBills").addEventListener("change", renderBillsTable);

  document.getElementById("reserveForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const reserveCents = finance.parseCurrency(document.getElementById("reserveAmount").value);
    if (reserveCents < 0 || reserveCents > state.balanceCents) {
      document.getElementById("reserveError").textContent = "A reserva não pode ser maior que o saldo informado.";
      return;
    }
    state.reserveCents = reserveCents;
    state.reserveCategories = [...document.querySelectorAll("#reserveCategories input:checked")].map((input) => input.value);
    saveState();
    document.getElementById("reserveError").textContent = "";
    render();
    showToast("Reserva atualizada com sucesso.");
  });

  document.querySelectorAll("[data-reserve]").forEach((button) => button.addEventListener("click", () => {
    const reserveCents = Math.round(state.balanceCents * Number(button.dataset.reserve) / 100);
    document.getElementById("reserveAmount").value = (reserveCents / 100).toFixed(2).replace(".", ",");
  }));

  document.getElementById("balanceForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const balanceCents = finance.parseCurrency(document.getElementById("balanceInput").value);
    if (balanceCents < 0) {
      document.getElementById("balanceError").textContent = "Informe um saldo válido.";
      return;
    }
    state.balanceCents = balanceCents;
    if (state.reserveCents > state.balanceCents) state.reserveCents = state.balanceCents;
    saveState();
    closeModal(document.getElementById("balanceModalBackdrop"));
    render();
    showToast("Saldo atualizado.");
  });

  document.getElementById("runSimulation").addEventListener("click", runSimulation);

  document.getElementById("assistantForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.getElementById("assistantQuestion");
    const question = input.value.trim();
    if (!question) return;
    const messages = document.getElementById("assistantMessages");
    messages.insertAdjacentHTML("beforeend", `<div class="message user">${escapeHtml(question)}</div>`);
    input.value = "";
    const typing = document.createElement("div");
    typing.className = "message bot";
    typing.textContent = "Analisando seu cenário...";
    typing.id = "aiTyping";
    messages.appendChild(typing);
    messages.scrollTop = messages.scrollHeight;
    askAI(question).then((answer) => {
      typing.remove();
      const response = answer || `${answerAssistant(question)} Esta resposta veio do modo local seguro porque o backend ou o Gemini não está configurado.`;
      messages.insertAdjacentHTML("beforeend", `<div class="message bot">${escapeHtml(response)}</div>`);
      document.getElementById("aiMode").textContent = answer ? "Gemini conectado" : "Regras locais";
      messages.scrollTop = messages.scrollHeight;
    });
  });

  document.getElementById("brandLink").addEventListener("click", (event) => {
    event.preventDefault();
    switchView("dashboard");
  });

  document.getElementById("profileMenu").addEventListener("click", (event) => {
    event.stopPropagation();
    const dropdown = document.getElementById("profileDropdown");
    dropdown.hidden = !dropdown.hidden;
  });

  document.getElementById("editProfileBalance").addEventListener("click", () => {
    document.getElementById("profileDropdown").hidden = true;
    document.getElementById("balanceInput").value = (state.balanceCents / 100).toFixed(2).replace(".", ",");
    openModal(document.getElementById("balanceModalBackdrop"));
  });

  document.getElementById("resetDemoData").addEventListener("click", () => {
    document.getElementById("profileDropdown").hidden = true;
    if (!window.confirm("Restaurar o saldo, reserva e contas de exemplo?")) return;
    state = JSON.parse(JSON.stringify(defaults));
    saveState();
    render();
    switchView("dashboard");
    showToast("Dados de exemplo restaurados.");
  });

  document.addEventListener("click", (event) => {
    const dropdown = document.getElementById("profileDropdown");
    if (!dropdown.hidden && !event.target.closest(".profile")) dropdown.hidden = true;
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeModal(document.getElementById("modalBackdrop"));
    closeModal(document.getElementById("balanceModalBackdrop"));
    closeModal(document.getElementById("statementModalBackdrop"));
    document.getElementById("profileDropdown").hidden = true;
    document.getElementById("sidebar").classList.remove("open");
  });

  const startupScreen = document.getElementById("startupScreen");
  let startupClosed = false;
  function closeStartup() {
    if (startupClosed || !startupScreen) return;
    startupClosed = true;
    startupScreen.classList.add("leaving");
    setTimeout(() => startupScreen.remove(), 650);
  }
  startupScreen?.addEventListener("click", closeStartup);
  setTimeout(closeStartup, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 450 : 5200);

  render();
})();
