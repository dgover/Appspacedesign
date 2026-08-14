/* Content Lifecycle Admin UI — interactive prototype for AP-71205 */

const ProcessType = {
  Archive: 1,
  SpaceArchive: 2,
  PostArchive: 3,
  Review: 4,
  UnFeature: 5,
  ProfanityFilter: 6,
};
const ProcessTypeMeta = {
  1: { name: "Archive", badge: "badge-teal" },
  2: { name: "Space archive", badge: "badge-info" },
  3: { name: "Post archive", badge: "badge-slate" },
  4: { name: "Review", badge: "badge-warn" },
  5: { name: "Unfeature", badge: "badge-ok" },
  6: { name: "Profanity filter", badge: "badge-danger" },
};
const TriggerType = { Undefined: 0, Schedule: 1, Manual: 2 };
const ScopeType = { Account: 1, Network: 2, Subject: 3 };
const ItemType = {
  Page: "Page",
  Story: "Story",
  Event: "Event",
  Poll: "Poll",
  Newsletter: "Newsletter",
  Campaign: "Campaign",
};
const ARCHIVEABLE = Object.values(ItemType);
const FilterField = {
  SubjectType: "SubjectType",
  SubjectGroupType: "SubjectGroupType",
  SubjectId: "SubjectId",
  SubjectGroupId: "SubjectGroupId",
  NetworkId: "NetworkId",
  IncludeSubNetwork: "IncludeSubNetwork",
  Author: "Author",
};
const FilterOp = { Equal: "Equal", NotEqual: "NotEqual", In: "In", NotIn: "NotIn" };
const TriggerField = { CreatedAt: "CreatedAt", UpdatedAt: "UpdatedAt", ScheduledAt: "ScheduledAt", ExpiresAt: "ExpiresAt" };
const Resolution = { Earlier: "Earlier", Later: "Later" };
const ExecStatus = { Pending: "Pending", Running: "Running", Completed: "Completed", Failed: "Failed", Skipped: "Skipped" };

const SCOPES = {
  account: { id: "a1111111-0000-4000-8000-000000000001", name: "Contoso Intranet", type: ScopeType.Account },
  networks: [
    { id: "n2222222-0000-4000-8000-000000000001", name: "Corporate HQ", type: ScopeType.Network },
    { id: "n2222222-0000-4000-8000-000000000002", name: "EMEA Region", type: ScopeType.Network },
  ],
  subjects: [
    { id: "s3333333-0000-4000-8000-000000000001", name: "People & Culture", type: ScopeType.Subject, networkId: "n2222222-0000-4000-8000-000000000001" },
    { id: "s3333333-0000-4000-8000-000000000002", name: "IT Help Desk", type: ScopeType.Subject, networkId: "n2222222-0000-4000-8000-000000000001" },
    { id: "s3333333-0000-4000-8000-000000000003", name: "EMEA News", type: ScopeType.Subject, networkId: "n2222222-0000-4000-8000-000000000002" },
  ],
};

function uid() {
  return crypto.randomUUID();
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

function hoursAgo(n) {
  const d = new Date();
  d.setHours(d.getHours() - n);
  return d.toISOString();
}

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scopeLabel(scopeType, scopeId) {
  if (scopeType === ScopeType.Account) return SCOPES.account.name;
  const n = SCOPES.networks.find((x) => x.id === scopeId);
  if (n) return n.name;
  const s = SCOPES.subjects.find((x) => x.id === scopeId);
  return s ? s.name : scopeId.slice(0, 8);
}

function scopeTypeName(t) {
  return ({ 1: "Account", 2: "Network", 3: "Space / Channel" })[t] || "—";
}

function processName(t) {
  return ProcessTypeMeta[t]?.name || "—";
}

function processBadge(t) {
  const meta = ProcessTypeMeta[t] || { name: "—", badge: "badge-slate" };
  return `<span class="badge ${meta.badge}">${meta.name}</span>`;
}

function triggerSummary(trigger) {
  if (!trigger || !trigger.triggerFields?.length) return "No trigger";
  const parts = trigger.triggerFields.map((f) => {
    const sign = f.offsetDays >= 0 ? `+${f.offsetDays}` : `${f.offsetDays}`;
    return `${f.field} ${sign}d`;
  });
  return `${parts.join(" · ")} (${trigger.resolution})`;
}

function scheduleSummary(trigger) {
  if (!trigger || trigger.triggerType === TriggerType.Manual) {
    return { primary: "Manual", secondary: "On demand" };
  }
  const n = trigger.intervalDays ?? 1;
  const cadence = trigger.daysOfWeek?.length
    ? trigger.daysOfWeek.join(", ")
    : `Every ${n} day${n === 1 ? "" : "s"}`;
  return { primary: cadence, secondary: `${trigger.runAt || "00:00"} UTC` };
}

function fmtRelative(iso) {
  if (!iso) return "Never";
  const ms = Date.now() - new Date(iso).getTime();
  const future = ms < 0;
  const abs = Math.abs(ms);
  const mins = Math.round(abs / 60000);
  const label = (n, unit) => (future ? `in ${n}${unit}` : `${n}${unit} ago`);
  if (mins < 1) return future ? "shortly" : "Just now";
  if (mins < 60) return label(mins, "m");
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return label(hrs, "h");
  return label(Math.round(hrs / 24), "d");
}

function outcomeSummary(stats) {
  if (!stats || !stats.lastRunAt) return `<span class="faint">No runs yet</span>`;
  return `<span class="outcomes" title="Lifetime totals on AutomationPolicyStatistics">
    <span class="ok">${stats.totalSucceeded} succeeded</span>
    <span class="fail">${stats.totalFailed} failed</span>
    <span class="skip">${stats.totalSkipped} skipped</span>
  </span>`;
}

function enabledRuleCount(policy) {
  return (policy.rules || []).filter((r) => r.isEnabled !== false && !r.isDisabled).length;
}

function filterSummary(filters = []) {
  if (!filters.length) return "No filters";
  return filters
    .map((f) => {
      const vals = Array.isArray(f.values) ? f.values.join(", ") : String(f.values);
      return `${f.field} ${f.operator} ${vals}`;
    })
    .join(" AND ");
}

/* ---------- Seed data ---------- */
const state = {
  view: "policies",
  selectedActiveId: null,
  filters: {
    policies: { query: "", scopeType: "", processType: "", isEnabled: "" },
    active: { processType: "", scopeType: "", isEnabled: "" },
    history: { status: "", itemType: "", processType: "" },
    archived: { itemType: "", query: "" },
  },
  policies: [
    {
      id: "p1000000-0000-4000-8000-000000000001",
      name: "Account stale content",
      processType: ProcessType.Archive,
      scopeType: ScopeType.Account,
      scopeId: SCOPES.account.id,
      includeSubScope: false,
      trigger: { triggerType: TriggerType.Schedule, intervalDays: 7, runAt: "02:00", daysOfWeek: null },
      nextExecutionAt: hoursAgo(-18),
      isProcessing: false,
      defaultTrigger: {
        resolution: Resolution.Earlier,
        triggerFields: [
          { field: TriggerField.UpdatedAt, offsetDays: 180 },
          { field: TriggerField.ExpiresAt, offsetDays: 0 },
        ],
      },
      activatedAt: null,
      isEnabled: true,
      createdAt: daysAgo(40),
      updatedAt: daysAgo(2),
      createdBy: "Danielle Gover",
      updatedBy: "Danielle Gover",
      statistics: {
        totalProcessed: 412,
        totalSucceeded: 388,
        totalFailed: 6,
        totalSkipped: 18,
        lastRunAt: daysAgo(5),
        lastRunCompletedAt: daysAgo(5),
      },
      rules: [
        {
          id: "r1",
          name: "Pages & stories",
          itemTypes: ["Page", "Story"],
          filters: [],
          trigger: null,
          isDisabled: false,
          priority: 10,
          activatedAt: null,
        },
        {
          id: "r2",
          name: "Time-bound events",
          itemTypes: ["Event", "Poll"],
          filters: [],
          trigger: {
            resolution: Resolution.Earlier,
            triggerFields: [{ field: TriggerField.ExpiresAt, offsetDays: 7 }],
          },
          isDisabled: false,
          priority: 20,
          activatedAt: null,
        },
      ],
    },
    {
      id: "p1000000-0000-4000-8000-000000000002",
      name: "EMEA campaigns",
      processType: ProcessType.Archive,
      scopeType: ScopeType.Network,
      scopeId: SCOPES.networks[1].id,
      includeSubScope: true,
      trigger: { triggerType: TriggerType.Schedule, intervalDays: 1, runAt: "03:30", daysOfWeek: null },
      nextExecutionAt: hoursAgo(-4),
      isProcessing: true,
      defaultTrigger: {
        resolution: Resolution.Later,
        triggerFields: [{ field: TriggerField.CreatedAt, offsetDays: 90 }],
      },
      activatedAt: daysAgo(5),
      isEnabled: true,
      createdAt: daysAgo(12),
      updatedAt: daysAgo(1),
      createdBy: "Alex Kim",
      updatedBy: "Alex Kim",
      statistics: {
        totalProcessed: 86,
        totalSucceeded: 79,
        totalFailed: 2,
        totalSkipped: 5,
        lastRunAt: hoursAgo(26),
        lastRunCompletedAt: hoursAgo(25),
      },
      rules: [
        {
          id: "r3",
          name: "Newsletters & campaigns",
          itemTypes: ["Newsletter", "Campaign"],
          filters: [
            { field: FilterField.SubjectType, operator: FilterOp.In, values: ["Topic", "Community"] },
          ],
          trigger: null,
          isDisabled: false,
          priority: 10,
          activatedAt: null,
        },
      ],
    },
    {
      id: "p1000000-0000-4000-8000-000000000003",
      name: "IT Help Desk pages",
      processType: ProcessType.Archive,
      scopeType: ScopeType.Subject,
      scopeId: SCOPES.subjects[1].id,
      includeSubScope: false,
      trigger: { triggerType: TriggerType.Manual },
      nextExecutionAt: null,
      isProcessing: false,
      defaultTrigger: {
        resolution: Resolution.Earlier,
        triggerFields: [{ field: TriggerField.UpdatedAt, offsetDays: 60 }],
      },
      activatedAt: null,
      isEnabled: false,
      createdAt: daysAgo(8),
      updatedAt: hoursAgo(6),
      createdBy: "Jordan Lee",
      updatedBy: "Jordan Lee",
      statistics: {
        totalProcessed: 0,
        totalSucceeded: 0,
        totalFailed: 0,
        totalSkipped: 0,
        lastRunAt: null,
        lastRunCompletedAt: null,
      },
      rules: [
        {
          id: "r4",
          name: "Author-excluded pages",
          itemTypes: ["Page"],
          filters: [{ field: FilterField.Author, operator: FilterOp.NotIn, values: ["service-account"] }],
          trigger: null,
          isDisabled: false,
          priority: 10,
          activatedAt: null,
        },
      ],
    },
    {
      id: "p1000000-0000-4000-8000-000000000004",
      name: "Quarterly content review",
      processType: ProcessType.Review,
      scopeType: ScopeType.Account,
      scopeId: SCOPES.account.id,
      includeSubScope: false,
      trigger: { triggerType: TriggerType.Schedule, intervalDays: 30, runAt: "06:00", daysOfWeek: null },
      nextExecutionAt: hoursAgo(-72),
      isProcessing: false,
      defaultTrigger: {
        resolution: Resolution.Earlier,
        triggerFields: [{ field: TriggerField.UpdatedAt, offsetDays: 365 }],
      },
      activatedAt: null,
      isEnabled: true,
      createdAt: daysAgo(20),
      updatedAt: daysAgo(3),
      createdBy: "Priya Shah",
      updatedBy: "Priya Shah",
      statistics: {
        totalProcessed: 54,
        totalSucceeded: 51,
        totalFailed: 0,
        totalSkipped: 3,
        lastRunAt: daysAgo(12),
        lastRunCompletedAt: daysAgo(12),
      },
      rules: [
        {
          id: "r5",
          name: "Pages older than a year",
          itemTypes: ["Page"],
          filters: [],
          trigger: null,
          isDisabled: false,
          priority: 10,
          activatedAt: null,
        },
      ],
    },
    {
      id: "p1000000-0000-4000-8000-000000000005",
      name: "HQ featured rotation",
      processType: ProcessType.UnFeature,
      scopeType: ScopeType.Network,
      scopeId: SCOPES.networks[0].id,
      includeSubScope: true,
      trigger: { triggerType: TriggerType.Schedule, intervalDays: 1, runAt: "01:00", daysOfWeek: ["Mon", "Wed", "Fri"] },
      nextExecutionAt: hoursAgo(-8),
      isProcessing: false,
      defaultTrigger: {
        resolution: Resolution.Earlier,
        triggerFields: [{ field: TriggerField.UpdatedAt, offsetDays: 14 }],
      },
      activatedAt: null,
      isEnabled: true,
      createdAt: daysAgo(9),
      updatedAt: hoursAgo(30),
      createdBy: "Alex Kim",
      updatedBy: "Alex Kim",
      statistics: {
        totalProcessed: 21,
        totalSucceeded: 20,
        totalFailed: 1,
        totalSkipped: 0,
        lastRunAt: hoursAgo(22),
        lastRunCompletedAt: hoursAgo(22),
      },
      rules: [
        {
          id: "r6",
          name: "Stale featured stories",
          itemTypes: ["Story", "Campaign"],
          filters: [],
          trigger: null,
          isDisabled: false,
          priority: 10,
          activatedAt: null,
        },
      ],
    },
    {
      id: "p1000000-0000-4000-8000-000000000006",
      name: "People & Culture language",
      processType: ProcessType.ProfanityFilter,
      scopeType: ScopeType.Subject,
      scopeId: SCOPES.subjects[0].id,
      includeSubScope: false,
      trigger: { triggerType: TriggerType.Schedule, intervalDays: 1, runAt: "00:15", daysOfWeek: null },
      nextExecutionAt: hoursAgo(-2),
      isProcessing: false,
      defaultTrigger: {
        resolution: Resolution.Earlier,
        triggerFields: [{ field: TriggerField.CreatedAt, offsetDays: 0 }],
      },
      activatedAt: null,
      isEnabled: true,
      createdAt: daysAgo(4),
      updatedAt: hoursAgo(10),
      createdBy: "Jordan Lee",
      updatedBy: "Jordan Lee",
      statistics: {
        totalProcessed: 9,
        totalSucceeded: 7,
        totalFailed: 0,
        totalSkipped: 2,
        lastRunAt: hoursAgo(14),
        lastRunCompletedAt: hoursAgo(14),
      },
      rules: [
        {
          id: "r7",
          name: "Posts & comments",
          itemTypes: ["Story", "Page"],
          filters: [],
          trigger: null,
          isDisabled: false,
          priority: 10,
          activatedAt: null,
        },
      ],
    },
  ],
  activePolicies: [],
  history: [],
  archived: [
    {
      id: "c4000000-0000-4000-8000-000000000001",
      title: "Q3 Benefits Open Enrollment FAQ",
      itemType: "Page",
      scopeName: "People & Culture",
      archivedAt: daysAgo(3),
      archivedByPolicy: "Account default",
      reason: "UpdatedAt + 180d",
    },
    {
      id: "c4000000-0000-4000-8000-000000000002",
      title: "Summer Picnic Sign-up",
      itemType: "Event",
      scopeName: "Corporate HQ",
      archivedAt: daysAgo(1),
      archivedByPolicy: "Account default",
      reason: "ExpiresAt + 7d",
    },
    {
      id: "c4000000-0000-4000-8000-000000000003",
      title: "EMEA Monthly Digest — May",
      itemType: "Newsletter",
      scopeName: "EMEA Region",
      archivedAt: hoursAgo(18),
      archivedByPolicy: "EMEA Region",
      reason: "CreatedAt + 90d",
    },
    {
      id: "c4000000-0000-4000-8000-000000000004",
      title: "Office Move Pulse Check",
      itemType: "Poll",
      scopeName: "Corporate HQ",
      archivedAt: daysAgo(6),
      archivedByPolicy: "Account default",
      reason: "ExpiresAt + 7d",
    },
  ],
};

function recomputeActive() {
  const actives = [];
  for (const policy of state.policies) {
    const activeRules = policy.rules
      .filter((r) => !r.isDisabled)
      .map((r) => ({
        ...r,
        trigger: r.trigger || policy.defaultTrigger,
      }))
      .filter((r) => r.trigger && r.trigger.triggerFields?.length)
      .sort((a, b) => a.priority - b.priority);

    const childSubjects =
      policy.scopeType === ScopeType.Network
        ? SCOPES.subjects.filter((s) => s.networkId === policy.scopeId).map((s) => s.id)
        : policy.scopeType === ScopeType.Account
          ? SCOPES.subjects.map((s) => s.id)
          : [];
    const childNetworks =
      policy.scopeType === ScopeType.Account ? SCOPES.networks.map((n) => n.id) : [];

    // Exclusion: child scopes that have their own policy for same ProcessType
    const childPolicyScopes = state.policies
      .filter((p) => p.id !== policy.id && p.processType === policy.processType)
      .map((p) => ({ scopeType: p.scopeType, scopeId: p.scopeId }));

    const exclusionFilters = [];
    if (policy.scopeType === ScopeType.Network) {
      const excluded = childPolicyScopes
        .filter((c) => c.scopeType === ScopeType.Subject && childSubjects.includes(c.scopeId))
        .map((c) => c.scopeId);
      if (excluded.length) {
        exclusionFilters.push({ field: FilterField.SubjectId, operator: FilterOp.NotIn, values: excluded });
      }
    }
    if (policy.scopeType === ScopeType.Account) {
      const excludedN = childPolicyScopes
        .filter((c) => c.scopeType === ScopeType.Network && childNetworks.includes(c.scopeId))
        .map((c) => c.scopeId);
      const excludedS = childPolicyScopes
        .filter((c) => c.scopeType === ScopeType.Subject && childSubjects.includes(c.scopeId))
        .map((c) => c.scopeId);
      if (excludedN.length) {
        exclusionFilters.push({ field: FilterField.NetworkId, operator: FilterOp.NotIn, values: excludedN.map((id) => scopeLabel(ScopeType.Network, id)) });
      }
      if (excludedS.length) {
        exclusionFilters.push({ field: FilterField.SubjectId, operator: FilterOp.NotIn, values: excludedS.map((id) => scopeLabel(ScopeType.Subject, id)) });
      }
    }

    const isEnabled = policy.isEnabled && activeRules.length > 0;
    actives.push({
      id: policy.id,
      processType: policy.processType,
      scopeType: policy.scopeType,
      scopeId: policy.scopeId,
      isEnabled,
      isProcessing: false,
      exclusionFilters,
      rules: activeRules,
      inheritedPolicyIds: [policy.id],
      computedAt: new Date().toISOString(),
      nextProcessAt: hoursAgo(-0.2),
      startProcessAt: null,
      lastProcessedAt: hoursAgo(1),
      activatedAt: policy.activatedAt,
    });
  }
  state.activePolicies = actives;
}

function seedHistory() {
  if (state.history.length) return;
  const statuses = [ExecStatus.Completed, ExecStatus.Completed, ExecStatus.Failed, ExecStatus.Skipped, ExecStatus.Completed];
  const items = [
    ["Page", "Benefits FAQ refresh"],
    ["Story", "CEO town hall recap"],
    ["Event", "All-hands recording"],
    ["Poll", "Parking survey"],
    ["Newsletter", "Weekly pulse"],
    ["Campaign", "Safety week"],
  ];
  for (let i = 0; i < 12; i++) {
    const [itemType, title] = items[i % items.length];
    const active = state.activePolicies[i % state.activePolicies.length];
    state.history.push({
      id: uid(),
      activePolicyId: active.id,
      processType: ProcessType.Archive,
      scopeId: active.scopeId,
      itemId: uid(),
      itemTitle: title,
      itemType,
      status: statuses[i % statuses.length],
      scheduledAt: hoursAgo(2 + i),
      executedAt: hoursAgo(1.5 + i * 0.4),
      errorDetail: statuses[i % statuses.length] === ExecStatus.Failed ? "Content Feed Service returned IsSuccess=false" : null,
    });
  }
}

recomputeActive();
seedHistory();

/* ---------- UI helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const viewRoot = $("#view-root");
const topbarActions = $("#topbar-actions");
const overlay = $("#overlay");
const drawerBody = $("#drawer-body");
const drawerFoot = $("#drawer-foot");

function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

function statusBadge(status) {
  const map = {
    Completed: "badge-ok",
    Failed: "badge-danger",
    Skipped: "badge-slate",
    Pending: "badge-warn",
    Running: "badge-info",
  };
  return `<span class="badge ${map[status] || "badge-slate"}">${status}</span>`;
}

function enabledBadge(on) {
  return on
    ? `<span class="badge badge-ok">Enabled</span>`
    : `<span class="badge badge-slate">Disabled</span>`;
}

function processingBadge(on) {
  return on
    ? `<span class="processing"><span class="spinner"></span><span class="badge badge-info">Processing</span></span>`
    : `<span class="badge badge-slate">Idle</span>`;
}

/* ---------- Views ---------- */
const viewMeta = {
  policies: { eyebrow: "Configuration", title: "Policies" },
  active: { eyebrow: "Runtime", title: "Active Policies" },
  history: { eyebrow: "Audit", title: "Execution History" },
  archived: { eyebrow: "Governance", title: "Archived Content" },
};

function setView(view) {
  state.view = view;
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  $("#view-eyebrow").textContent = viewMeta[view].eyebrow;
  $("#view-title").textContent = viewMeta[view].title;
  viewRoot.style.animation = "none";
  void viewRoot.offsetWidth;
  viewRoot.style.animation = "";
  render();
}

function render() {
  const renderers = { policies: renderPolicies, active: renderActive, history: renderHistory, archived: renderArchived };
  renderers[state.view]();
}

function renderPolicies() {
  const f = state.filters.policies;
  let rows = [...state.policies];
  if (f.query) {
    const q = f.query.toLowerCase();
    rows = rows.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(q) ||
        scopeLabel(p.scopeType, p.scopeId).toLowerCase().includes(q) ||
        processName(p.processType).toLowerCase().includes(q)
    );
  }
  if (f.scopeType) rows = rows.filter((p) => String(p.scopeType) === f.scopeType);
  if (f.processType) rows = rows.filter((p) => String(p.processType) === f.processType);
  if (f.isEnabled !== "") rows = rows.filter((p) => String(p.isEnabled) === f.isEnabled);

  topbarActions.innerHTML = `
    <button class="btn btn-secondary btn-sm" id="btn-docs">View inheritance</button>
    <button class="btn btn-primary" id="btn-create">+ New policy</button>
  `;
  $("#btn-create").onclick = () => openPolicyEditor();
  $("#btn-docs").onclick = () => openInheritanceHelp();

  const enabledCount = state.policies.filter((p) => p.isEnabled).length;
  const typeCount = new Set(state.policies.map((p) => p.processType)).size;
  const failedLast = state.policies.reduce((n, p) => n + (p.statistics?.totalFailed || 0), 0);

  viewRoot.innerHTML = `
    <div class="stats">
      <div class="stat">
        <div class="label">Policies</div>
        <div class="value">${state.policies.length}</div>
        <div class="sub">${enabledCount} enabled</div>
      </div>
      <div class="stat">
        <div class="label">Process types</div>
        <div class="value">${typeCount}</div>
        <div class="sub">Same table for every type</div>
      </div>
      <div class="stat">
        <div class="label">Scopes</div>
        <div class="value">${new Set(state.policies.map((p) => p.scopeId)).size}</div>
        <div class="sub">Account → Network → Space / Channel</div>
      </div>
      <div class="stat">
        <div class="label">Failed (all-time)</div>
        <div class="value">${failedLast}</div>
        <div class="sub">From policy statistics</div>
      </div>
    </div>

    <div class="inherit-note" style="margin-bottom:16px">
      List columns are shared by every <strong>ProcessType</strong>: name, type, scope, trigger, status, last run. Date thresholds, content types, and other rule config stay in the editor.
    </div>

    <div class="panel">
      <div class="toolbar">
        <div class="filters">
          <input class="input" id="f-query" placeholder="Search name, type, or scope…" value="${f.query}" style="min-width:220px" />
          <select class="select" id="f-process">
            <option value="">All types</option>
            ${Object.entries(ProcessTypeMeta)
              .map(([value, meta]) => `<option value="${value}">${meta.name}</option>`)
              .join("")}
          </select>
          <select class="select" id="f-scope">
            <option value="">All scopes</option>
            <option value="1">Account</option>
            <option value="2">Network</option>
            <option value="3">Space / Channel</option>
          </select>
          <select class="select" id="f-enabled">
            <option value="">Any status</option>
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </div>
        <span class="faint mono">${rows.length} result${rows.length === 1 ? "" : "s"}</span>
      </div>
      <div class="table-wrap">
        <table class="policies-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Scope</th>
              <th>Trigger</th>
              <th>Status</th>
              <th>Last run</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length
                ? rows
                    .map((p) => {
                      const schedule = scheduleSummary(p.trigger);
                      const rulesOn = enabledRuleCount(p);
                      const ruleTotal = (p.rules || []).length;
                      return `
              <tr>
                <td>
                  <div class="stack">
                    <strong>${p.name || "Untitled policy"}</strong>
                    <span class="muted">${rulesOn}/${ruleTotal} rule${ruleTotal === 1 ? "" : "s"} enabled</span>
                  </div>
                </td>
                <td>${processBadge(p.processType)}</td>
                <td>
                  <div class="stack">
                    <strong>${scopeLabel(p.scopeType, p.scopeId)}</strong>
                    <span class="row">
                      <span class="badge badge-slate">${scopeTypeName(p.scopeType)}</span>
                      ${
                        p.includeSubScope
                          ? `<span class="badge badge-teal">Includes sub-scopes</span>`
                          : ""
                      }
                    </span>
                  </div>
                </td>
                <td>
                  <div class="stack">
                    <span>${schedule.primary}</span>
                    <span class="faint">${schedule.secondary}${
                        p.trigger?.triggerType === TriggerType.Schedule && p.nextExecutionAt
                          ? ` · next ${fmtRelative(p.nextExecutionAt)}`
                          : ""
                      }</span>
                  </div>
                </td>
                <td>
                  <div class="stack">
                    <div class="row">
                      <button class="toggle ${p.isEnabled ? "on" : ""}" data-toggle="${p.id}" aria-label="Toggle policy"></button>
                      ${enabledBadge(p.isEnabled)}
                    </div>
                    ${p.isProcessing ? processingBadge(true) : ""}
                  </div>
                </td>
                <td>
                  <div class="stack">
                    <span>${p.isProcessing ? "Running now" : fmtRelative(p.statistics?.lastRunAt)}</span>
                    ${outcomeSummary(p.statistics)}
                  </div>
                </td>
                <td>
                  <div class="actions">
                    <button class="btn btn-secondary btn-sm" data-run="${p.id}" ${
                        !p.isEnabled || p.isProcessing ? "disabled" : ""
                      }>Run now</button>
                    <button class="btn btn-secondary btn-sm" data-edit="${p.id}">Edit</button>
                    <button class="btn btn-ghost btn-sm" data-delete="${p.id}">Delete</button>
                  </div>
                </td>
              </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="7"><div class="empty"><strong>No policies match</strong>Adjust filters or create a policy for this scope.</div></td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  $("#f-query").value = f.query;
  $("#f-scope").value = f.scopeType;
  $("#f-process").value = f.processType;
  $("#f-enabled").value = f.isEnabled;
  $("#f-query").oninput = (e) => {
    state.filters.policies.query = e.target.value;
    const q = e.target.value.toLowerCase();
    viewRoot.querySelectorAll(".policies-table tbody tr").forEach((tr) => {
      tr.style.display = !q || tr.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  };
  $("#f-scope").onchange = (e) => {
    state.filters.policies.scopeType = e.target.value;
    render();
  };
  $("#f-process").onchange = (e) => {
    state.filters.policies.processType = e.target.value;
    render();
  };
  $("#f-enabled").onchange = (e) => {
    state.filters.policies.isEnabled = e.target.value;
    render();
  };

  viewRoot.querySelectorAll("[data-toggle]").forEach((btn) => {
    btn.onclick = () => {
      const p = state.policies.find((x) => x.id === btn.dataset.toggle);
      p.isEnabled = !p.isEnabled;
      p.updatedAt = new Date().toISOString();
      recomputeActive();
      toast(`Policy ${p.isEnabled ? "enabled" : "disabled"} · ExclusionFilters will rebuild`);
      render();
    };
  });
  viewRoot.querySelectorAll("[data-edit]").forEach((btn) => {
    btn.onclick = () => openPolicyEditor(state.policies.find((x) => x.id === btn.dataset.edit));
  });
  viewRoot.querySelectorAll("[data-run]").forEach((btn) => {
    btn.onclick = () => {
      const p = state.policies.find((x) => x.id === btn.dataset.run);
      if (!p || !p.isEnabled || p.isProcessing) return;
      p.isProcessing = true;
      toast(`ExecuteAutomationPolicyCommand · ${p.name}`);
      render();
    };
  });
  viewRoot.querySelectorAll("[data-delete]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.delete;
      state.policies = state.policies.filter((p) => p.id !== id);
      recomputeActive();
      toast("Policy deleted · ExclusionFilters rebuilt on parent scopes");
      render();
    };
  });
}

function renderActive() {
  const f = state.filters.active;
  let rows = [...state.activePolicies];
  if (f.scopeType) rows = rows.filter((p) => String(p.scopeType) === f.scopeType);
  if (f.processType) rows = rows.filter((p) => String(p.processType) === f.processType);
  if (f.isEnabled !== "") rows = rows.filter((p) => String(p.isEnabled) === f.isEnabled);

  const selected = state.activePolicies.find((p) => p.id === state.selectedActiveId) || rows[0] || null;
  state.selectedActiveId = selected?.id || null;

  topbarActions.innerHTML = `
    <button class="btn btn-secondary btn-sm" id="btn-recompute">Recompute all</button>
  `;
  $("#btn-recompute").onclick = () => {
    recomputeActive();
    toast("ActiveAutomationPolicies rebuilt from scope chain");
    render();
  };

  viewRoot.innerHTML = `
    <div class="panel" style="margin-bottom:16px">
      <div class="toolbar">
        <div class="filters">
          <select class="select" id="af-scope">
            <option value="">All scopes</option>
            <option value="1">Account</option>
            <option value="2">Network</option>
            <option value="3">Space / Channel</option>
          </select>
          <select class="select" id="af-enabled">
            <option value="">Any status</option>
            <option value="true">Enabled</option>
            <option value="false">Disabled</option>
          </select>
        </div>
      </div>
    </div>

    <div class="split">
      <div class="panel">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Resolved scope</th>
                <th>Rules</th>
                <th>Next run</th>
                <th>Lock</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (p) => `
                <tr style="cursor:pointer;${p.id === selected?.id ? "background:rgba(15,122,108,0.06)" : ""}" data-select="${p.id}">
                  <td>
                    <div class="stack">
                      <strong>${scopeLabel(p.scopeType, p.scopeId)}</strong>
                      <span class="row">
                        <span class="badge badge-teal">${scopeTypeName(p.scopeType)}</span>
                        ${enabledBadge(p.isEnabled)}
                      </span>
                    </div>
                  </td>
                  <td>${p.rules.length}</td>
                  <td class="mono muted">${p.nextProcessAt ? fmtDate(p.nextProcessAt) : "Immediate"}</td>
                  <td>${processingBadge(p.isProcessing)}</td>
                </tr>`
                )
                .join("") || `<tr><td colspan="4"><div class="empty"><strong>No active policies</strong>Enable a policy with resolvable triggers.</div></td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        ${
          selected
            ? `
          <div class="detail-block">
            <div class="row" style="justify-content:space-between">
              <div>
                <h3>${scopeLabel(selected.scopeType, selected.scopeId)}</h3>
                <p class="help" style="margin:4px 0 0">System-managed · never user-editable</p>
              </div>
              <button class="btn btn-primary btn-sm" id="btn-execute" ${selected.isEnabled ? "" : "disabled"}>Run now</button>
            </div>
            <dl class="kv">
              <dt>Process</dt><dd>${processName(selected.processType)}</dd>
              <dt>Computed</dt><dd>${fmtDate(selected.computedAt)}</dd>
              <dt>Last processed</dt><dd>${fmtDate(selected.lastProcessedAt)}</dd>
              <dt>Exclusions</dt><dd class="mono">${filterSummary(selected.exclusionFilters)}</dd>
            </dl>
            <div class="divider"></div>
            <h3>Resolved rules</h3>
            ${selected.rules
              .map(
                (r) => `
              <div class="rule-card">
                <div class="row" style="justify-content:space-between">
                  <span class="badge badge-slate">Priority ${r.priority}</span>
                  <span class="mono faint">${r.id}</span>
                </div>
                <div class="chip-row">${r.itemTypes.map((t) => `<span class="chip">${t}</span>`).join("")}</div>
                <div class="help"><strong>Filters:</strong> ${filterSummary(r.filters)}</div>
                <div class="help"><strong>Trigger:</strong> ${triggerSummary(r.trigger)}</div>
              </div>`
              )
              .join("") || `<p class="help">No active rules resolved — IsEnabled forced false.</p>`}
            <div class="inherit-note">
              Inheritance: Subject → Network → Account. Child scopes with their own policy are excluded via ExclusionFilters so parent rules never double-process them.
            </div>
          </div>`
            : `<div class="empty"><strong>Select a policy</strong>Inspect resolved rules and run immediately.</div>`
        }
      </div>
    </div>
  `;

  $("#af-scope").value = f.scopeType;
  $("#af-enabled").value = f.isEnabled;
  $("#af-scope").onchange = (e) => {
    state.filters.active.scopeType = e.target.value;
    render();
  };
  $("#af-enabled").onchange = (e) => {
    state.filters.active.isEnabled = e.target.value;
    render();
  };
  viewRoot.querySelectorAll("[data-select]").forEach((row) => {
    row.onclick = () => {
      state.selectedActiveId = row.dataset.select;
      render();
    };
  });
  const exec = $("#btn-execute");
  if (exec) {
    exec.onclick = () => executeActive(selected.id);
  }
}

function executeActive(id) {
  const p = state.activePolicies.find((x) => x.id === id);
  if (!p || !p.isEnabled) {
    toast("Cannot execute — active policy is disabled");
    return;
  }
  p.isProcessing = true;
  p.startProcessAt = new Date().toISOString();
  render();
  toast("ExecuteAutomationProcess · admin bypass of NextProcessAt");

  setTimeout(() => {
    p.isProcessing = false;
    p.lastProcessedAt = new Date().toISOString();
    p.nextProcessAt = new Date(Date.now() + 60_000).toISOString();
    const sample = ARCHIVEABLE[Math.floor(Math.random() * ARCHIVEABLE.length)];
    state.history.unshift({
      id: uid(),
      activePolicyId: p.id,
      processType: p.processType,
      scopeId: p.scopeId,
      itemId: uid(),
      itemTitle: `Manual run · ${sample}`,
      itemType: sample,
      status: ExecStatus.Completed,
      scheduledAt: new Date().toISOString(),
      executedAt: new Date().toISOString(),
      errorDetail: null,
    });
    state.archived.unshift({
      id: uid(),
      title: `Auto-archived sample (${sample})`,
      itemType: sample,
      scopeName: scopeLabel(p.scopeType, p.scopeId),
      archivedAt: new Date().toISOString(),
      archivedByPolicy: scopeLabel(p.scopeType, p.scopeId),
      reason: "Manual execute",
    });
    toast("Run complete · execution log written");
    if (state.view === "active") render();
  }, 1400);
}

function renderHistory() {
  const f = state.filters.history;
  let rows = [...state.history];
  if (f.status) rows = rows.filter((h) => h.status === f.status);
  if (f.itemType) rows = rows.filter((h) => h.itemType === f.itemType);

  topbarActions.innerHTML = `<span class="faint">Append-only audit · AutomationExecutionLog</span>`;

  viewRoot.innerHTML = `
    <div class="panel">
      <div class="toolbar">
        <div class="filters">
          <select class="select" id="hf-status">
            <option value="">All statuses</option>
            ${Object.values(ExecStatus)
              .map((s) => `<option value="${s}">${s}</option>`)
              .join("")}
          </select>
          <select class="select" id="hf-type">
            <option value="">All item types</option>
            ${ARCHIVEABLE.map((t) => `<option value="${t}">${t}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Type</th>
              <th>Scope</th>
              <th>Status</th>
              <th>Scheduled</th>
              <th>Executed</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (h) => `
              <tr>
                <td>
                  <div class="stack">
                    <strong>${h.itemTitle}</strong>
                    <span class="mono faint">${h.itemId.slice(0, 8)}…</span>
                  </div>
                </td>
                <td><span class="badge badge-slate">${h.itemType}</span></td>
                <td>${scopeLabel(
                  state.activePolicies.find((a) => a.id === h.activePolicyId)?.scopeType || ScopeType.Account,
                  h.scopeId
                )}</td>
                <td>${statusBadge(h.status)}</td>
                <td class="muted">${fmtDate(h.scheduledAt)}</td>
                <td class="muted">${fmtDate(h.executedAt)}</td>
                <td class="muted">${h.errorDetail || "—"}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  $("#hf-status").value = f.status;
  $("#hf-type").value = f.itemType;
  $("#hf-status").onchange = (e) => {
    state.filters.history.status = e.target.value;
    render();
  };
  $("#hf-type").onchange = (e) => {
    state.filters.history.itemType = e.target.value;
    render();
  };
}

function renderArchived() {
  const f = state.filters.archived;
  let rows = [...state.archived];
  if (f.itemType) rows = rows.filter((a) => a.itemType === f.itemType);
  if (f.query) {
    const q = f.query.toLowerCase();
    rows = rows.filter((a) => a.title.toLowerCase().includes(q) || a.scopeName.toLowerCase().includes(q));
  }

  topbarActions.innerHTML = `<span class="faint">Removed from navigation, feeds & search · preserved for restore</span>`;

  viewRoot.innerHTML = `
    <div class="panel">
      <div class="toolbar">
        <div class="filters">
          <input class="input" id="aq" placeholder="Search archived content…" value="${f.query}" style="min-width:220px" />
          <select class="select" id="at">
            <option value="">All types</option>
            ${ARCHIVEABLE.map((t) => `<option value="${t}">${t}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Content</th>
              <th>Type</th>
              <th>Scope</th>
              <th>Archived</th>
              <th>Reason</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${
              rows.length
                ? rows
                    .map(
                      (a) => `
              <tr>
                <td>
                  <div class="stack">
                    <strong>${a.title}</strong>
                    <span class="faint">Policy: ${a.archivedByPolicy}</span>
                  </div>
                </td>
                <td><span class="badge badge-slate">${a.itemType}</span></td>
                <td>${a.scopeName}</td>
                <td class="muted">${fmtDate(a.archivedAt)}</td>
                <td class="mono muted">${a.reason}</td>
                <td>
                  <button class="btn btn-secondary btn-sm" data-restore="${a.id}">Restore</button>
                </td>
              </tr>`
                    )
                    .join("")
                : `<tr><td colspan="6"><div class="empty"><strong>No archived content</strong>Matching items will appear after the scheduler runs.</div></td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  $("#aq").oninput = (e) => {
    state.filters.archived.query = e.target.value;
    // Soft filter without full re-render to keep focus
    const q = e.target.value.toLowerCase();
    const type = state.filters.archived.itemType;
    viewRoot.querySelectorAll("tbody tr").forEach((tr) => {
      const title = tr.querySelector("strong")?.textContent?.toLowerCase() || "";
      const scope = tr.children[2]?.textContent?.toLowerCase() || "";
      const itemType = tr.querySelector(".badge")?.textContent || "";
      const matchQ = !q || title.includes(q) || scope.includes(q);
      const matchT = !type || itemType === type;
      tr.style.display = matchQ && matchT ? "" : "none";
    });
  };

  $("#at").value = f.itemType;
  $("#at").onchange = (e) => {
    state.filters.archived.itemType = e.target.value;
    render();
  };
  viewRoot.querySelectorAll("[data-restore]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.restore;
      const item = state.archived.find((a) => a.id === id);
      state.archived = state.archived.filter((a) => a.id !== id);
      toast(`Restored “${item.title}” to active experience`);
      render();
    };
  });
}

/* ---------- Policy editor ---------- */
function blankRule() {
  return {
    id: uid(),
    itemTypes: ["Page"],
    filters: [],
    trigger: null,
    isDisabled: false,
    priority: 10,
    activatedAt: null,
    useCustomTrigger: false,
  };
}

function openPolicyEditor(existing = null) {
  const draft = existing
    ? JSON.parse(JSON.stringify(existing))
    : {
        id: uid(),
        name: "",
        processType: ProcessType.Archive,
        scopeType: ScopeType.Account,
        scopeId: SCOPES.account.id,
        includeSubScope: false,
        trigger: { triggerType: TriggerType.Schedule, intervalDays: 7, runAt: "02:00", daysOfWeek: null },
        nextExecutionAt: null,
        isProcessing: false,
        statistics: {
          totalProcessed: 0,
          totalSucceeded: 0,
          totalFailed: 0,
          totalSkipped: 0,
          lastRunAt: null,
          lastRunCompletedAt: null,
        },
        defaultTrigger: {
          resolution: Resolution.Earlier,
          triggerFields: [{ field: TriggerField.UpdatedAt, offsetDays: 180 }],
        },
        activatedAt: null,
        isEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: "You",
        updatedBy: "You",
        rules: [blankRule()],
      };

  draft.rules.forEach((r) => {
    r.useCustomTrigger = !!r.trigger;
  });

  $("#drawer-eyebrow").textContent = existing ? "Edit policy" : "Create policy";
  $("#drawer-title").textContent = existing ? "Update policy" : "New policy";
  overlay.hidden = false;

  const renderEditor = () => {
    const allowedFields = (() => {
      if (draft.scopeType === ScopeType.Subject) return [FilterField.Author];
      return Object.values(FilterField);
    })();

    drawerBody.innerHTML = `
      <div class="form-grid">
        <label class="field-label">Name
          <input class="input" id="e-name" value="${draft.name || ""}" placeholder="e.g. Account stale content" />
        </label>
        <div class="form-row">
          <label class="field-label">Process type
            <select class="select" id="e-process">
              ${Object.entries(ProcessTypeMeta)
                .map(([value, meta]) => `<option value="${value}">${meta.name}</option>`)
                .join("")}
            </select>
          </label>
          <label class="field-label">Scope type
            <select class="select" id="e-scope-type">
              <option value="1">Account</option>
              <option value="2">Network</option>
              <option value="3">Space / Channel</option>
            </select>
          </label>
        </div>
        <label class="field-label">Scope
          <select class="select" id="e-scope-id"></select>
        </label>
        <label class="check" id="e-subscope-wrap" ${draft.scopeType === ScopeType.Network ? "" : "hidden"}>
          <input type="checkbox" id="e-subscope" ${draft.includeSubScope ? "checked" : ""} />
          Include sub-scopes (spaces / channels under this network with no policy of their own)
        </label>
        <p class="help">Unique per (ProcessType, ScopeType, ScopeId). Type, scope, and schedule belong on the list; rule eligibility stays in this editor.</p>

        <div class="section-title">
          <h3>When it runs</h3>
        </div>
        <div class="form-row form-row-3">
          <label class="field-label">Trigger
            <select class="select" id="e-trigger-type">
              <option value="1">Schedule</option>
              <option value="2">Manual</option>
            </select>
          </label>
          <label class="field-label">Interval (days)
            <input class="input" id="e-interval" type="number" min="1" value="${draft.trigger?.intervalDays || 7}" />
          </label>
          <label class="field-label">Run at (UTC)
            <input class="input" id="e-run-at" value="${draft.trigger?.runAt || "02:00"}" />
          </label>
        </div>

        <div class="section-title">
          <h3>Rule configuration</h3>
        </div>
        <label class="field-label">Resolution
          <select class="select" id="e-resolution">
            <option value="Earlier">Earlier — soonest computed date</option>
            <option value="Later">Later — furthest computed date</option>
          </select>
        </label>
        <div id="default-triggers"></div>
        <button class="btn btn-secondary btn-sm" id="add-default-trigger" type="button">+ Trigger field</button>

        <div class="section-title">
          <h3>Rules</h3>
          <button class="btn btn-secondary btn-sm" id="add-rule" type="button">+ Rule</button>
        </div>
        <div id="rules-host"></div>
      </div>
    `;

    $("#e-process").value = String(draft.processType);
    $("#e-scope-type").value = String(draft.scopeType);
    $("#e-resolution").value = draft.defaultTrigger.resolution;
    if (!draft.trigger) {
      draft.trigger = { triggerType: TriggerType.Schedule, intervalDays: 7, runAt: "02:00", daysOfWeek: null };
    }
    $("#e-trigger-type").value = String(draft.trigger.triggerType || TriggerType.Schedule);

    const syncScheduleFields = () => {
      const scheduled = Number($("#e-trigger-type").value) === TriggerType.Schedule;
      $("#e-interval").disabled = !scheduled;
      $("#e-run-at").disabled = !scheduled;
    };
    syncScheduleFields();

    $("#e-name").oninput = (e) => {
      draft.name = e.target.value;
    };
    $("#e-process").onchange = (e) => {
      draft.processType = Number(e.target.value);
    };
    $("#e-subscope").onchange = (e) => {
      draft.includeSubScope = e.target.checked;
    };
    $("#e-trigger-type").onchange = (e) => {
      draft.trigger.triggerType = Number(e.target.value);
      syncScheduleFields();
    };
    $("#e-interval").oninput = (e) => {
      draft.trigger.intervalDays = Number(e.target.value) || 1;
    };
    $("#e-run-at").oninput = (e) => {
      draft.trigger.runAt = e.target.value;
    };

    const fillScopes = () => {
      const sel = $("#e-scope-id");
      let options = [];
      if (draft.scopeType === ScopeType.Account) options = [SCOPES.account];
      if (draft.scopeType === ScopeType.Network) options = SCOPES.networks;
      if (draft.scopeType === ScopeType.Subject) options = SCOPES.subjects;
      sel.innerHTML = options.map((o) => `<option value="${o.id}">${o.name}</option>`).join("");
      if (!options.find((o) => o.id === draft.scopeId)) draft.scopeId = options[0]?.id;
      sel.value = draft.scopeId;
    };
    fillScopes();

    const renderDefaultTriggers = () => {
      const host = $("#default-triggers");
      host.innerHTML = draft.defaultTrigger.triggerFields
        .map(
          (tf, i) => `
        <div class="trigger-row">
          <label class="field-label">Field
            <select class="select" data-dt-field="${i}">
              ${Object.values(TriggerField)
                .map((f) => `<option value="${f}" ${tf.field === f ? "selected" : ""}>${f}</option>`)
                .join("")}
            </select>
          </label>
          <label class="field-label">Offset days
            <input class="input" type="number" data-dt-offset="${i}" value="${tf.offsetDays}" />
          </label>
          <button class="btn btn-ghost btn-sm" data-dt-remove="${i}" type="button">Remove</button>
        </div>`
        )
        .join("");
      host.querySelectorAll("[data-dt-field]").forEach((el) => {
        el.onchange = () => {
          draft.defaultTrigger.triggerFields[+el.dataset.dtField].field = el.value;
        };
      });
      host.querySelectorAll("[data-dt-offset]").forEach((el) => {
        el.onchange = () => {
          draft.defaultTrigger.triggerFields[+el.dataset.dtOffset].offsetDays = Number(el.value);
        };
      });
      host.querySelectorAll("[data-dt-remove]").forEach((el) => {
        el.onclick = () => {
          draft.defaultTrigger.triggerFields.splice(+el.dataset.dtRemove, 1);
          renderDefaultTriggers();
        };
      });
    };
    renderDefaultTriggers();

    $("#add-default-trigger").onclick = () => {
      draft.defaultTrigger.triggerFields.push({ field: TriggerField.CreatedAt, offsetDays: 30 });
      renderDefaultTriggers();
    };

    $("#e-scope-type").onchange = (e) => {
      draft.scopeType = Number(e.target.value);
      draft.includeSubScope = draft.scopeType === ScopeType.Network ? draft.includeSubScope : false;
      $("#e-subscope-wrap").hidden = draft.scopeType !== ScopeType.Network;
      $("#e-subscope").checked = !!draft.includeSubScope;
      // clear invalid filters for subject scope
      draft.rules.forEach((r) => {
        r.filters = r.filters.filter((f) => (draft.scopeType === ScopeType.Subject ? f.field === FilterField.Author : true));
      });
      fillScopes();
      renderRules();
    };
    $("#e-scope-id").onchange = (e) => {
      draft.scopeId = e.target.value;
    };
    $("#e-resolution").onchange = (e) => {
      draft.defaultTrigger.resolution = e.target.value;
    };
    $("#add-rule").onclick = () => {
      const rule = blankRule();
      rule.priority = (draft.rules.at(-1)?.priority || 0) + 10;
      draft.rules.push(rule);
      renderRules();
    };

    const renderRules = () => {
      const host = $("#rules-host");
      host.innerHTML = draft.rules
        .map((rule, ri) => {
          const fieldsNow =
            draft.scopeType === ScopeType.Subject ? [FilterField.Author] : Object.values(FilterField);
          return `
          <div class="rule-card ${rule.isDisabled ? "disabled" : ""}">
            <div class="row" style="justify-content:space-between">
              <strong>Rule ${ri + 1}</strong>
              <div class="row">
                <label class="row" style="font-size:0.8rem;font-weight:600;color:var(--ink-muted)">
                  <button class="toggle ${rule.isDisabled ? "" : "on"}" data-rule-toggle="${ri}" type="button" aria-label="Enable rule"></button>
                  ${rule.isDisabled ? "Disabled" : "Active"}
                </label>
                <button class="btn btn-ghost btn-sm" data-rule-remove="${ri}" type="button">Remove</button>
              </div>
            </div>
            <label class="field-label">Priority
              <input class="input" type="number" data-priority="${ri}" value="${rule.priority}" />
            </label>
            <div>
              <div class="help" style="margin-bottom:8px">Item types (archive-applicable only)</div>
              <div class="check-grid">
                ${ARCHIVEABLE.map(
                  (t) => `
                  <label class="check">
                    <input type="checkbox" data-itemtype="${ri}" value="${t}" ${rule.itemTypes.includes(t) ? "checked" : ""} />
                    ${t}
                  </label>`
                ).join("")}
              </div>
            </div>
            <div>
              <div class="row" style="justify-content:space-between;margin-bottom:8px">
                <div class="help">Filters (AND). Field at most once.</div>
                <button class="btn btn-secondary btn-sm" data-add-filter="${ri}" type="button">+ Filter</button>
              </div>
              <div data-filters="${ri}">
                ${
                  rule.filters.length
                    ? rule.filters
                        .map(
                          (fl, fi) => `
                  <div class="filter-row" style="margin-bottom:8px">
                    <label class="field-label">Field
                      <select class="select" data-ff="${ri}-${fi}">
                        ${fieldsNow
                          .map((f) => `<option value="${f}" ${fl.field === f ? "selected" : ""}>${f}</option>`)
                          .join("")}
                      </select>
                    </label>
                    <label class="field-label">Operator
                      <select class="select" data-fo="${ri}-${fi}">
                        ${Object.values(FilterOp)
                          .map((o) => `<option value="${o}" ${fl.operator === o ? "selected" : ""}>${o}</option>`)
                          .join("")}
                      </select>
                    </label>
                    <label class="field-label">Values
                      <input class="input" data-fv="${ri}-${fi}" value="${Array.isArray(fl.values) ? fl.values.join(", ") : fl.values}" placeholder="comma-separated" />
                    </label>
                    <button class="btn btn-ghost btn-sm" data-fr="${ri}-${fi}" type="button">✕</button>
                  </div>`
                        )
                        .join("")
                    : `<p class="help">No filters — rule applies to all matching item types in scope.</p>`
                }
              </div>
            </div>
            <div>
              <label class="row" style="font-size:0.82rem;font-weight:600;margin-bottom:8px">
                <input type="checkbox" data-custom-trigger="${ri}" ${rule.useCustomTrigger ? "checked" : ""} />
                Override default trigger
              </label>
              <div data-trigger-host="${ri}" ${rule.useCustomTrigger ? "" : "hidden"}>
                <label class="field-label">Resolution
                  <select class="select" data-tr-res="${ri}">
                    <option value="Earlier" ${(rule.trigger?.resolution || "Earlier") === "Earlier" ? "selected" : ""}>Earlier</option>
                    <option value="Later" ${rule.trigger?.resolution === "Later" ? "selected" : ""}>Later</option>
                  </select>
                </label>
                ${(rule.trigger?.triggerFields || [{ field: TriggerField.UpdatedAt, offsetDays: 90 }])
                  .map(
                    (tf, ti) => `
                  <div class="trigger-row" style="margin-top:8px">
                    <label class="field-label">Field
                      <select class="select" data-tf="${ri}-${ti}">
                        ${Object.values(TriggerField)
                          .map((f) => `<option value="${f}" ${tf.field === f ? "selected" : ""}>${f}</option>`)
                          .join("")}
                      </select>
                    </label>
                    <label class="field-label">Offset days
                      <input class="input" type="number" data-to="${ri}-${ti}" value="${tf.offsetDays}" />
                    </label>
                    <span></span>
                  </div>`
                  )
                  .join("")}
              </div>
            </div>
          </div>`;
        })
        .join("");

      host.querySelectorAll("[data-rule-toggle]").forEach((btn) => {
        btn.onclick = () => {
          const i = +btn.dataset.ruleToggle;
          draft.rules[i].isDisabled = !draft.rules[i].isDisabled;
          renderRules();
        };
      });
      host.querySelectorAll("[data-rule-remove]").forEach((btn) => {
        btn.onclick = () => {
          draft.rules.splice(+btn.dataset.ruleRemove, 1);
          if (!draft.rules.length) draft.rules.push(blankRule());
          renderRules();
        };
      });
      host.querySelectorAll("[data-priority]").forEach((el) => {
        el.onchange = () => {
          draft.rules[+el.dataset.priority].priority = Number(el.value);
        };
      });
      host.querySelectorAll("[data-itemtype]").forEach((el) => {
        el.onchange = () => {
          const i = +el.dataset.itemtype;
          const set = new Set(draft.rules[i].itemTypes);
          if (el.checked) set.add(el.value);
          else set.delete(el.value);
          draft.rules[i].itemTypes = [...set];
        };
      });
      host.querySelectorAll("[data-add-filter]").forEach((btn) => {
        btn.onclick = () => {
          const i = +btn.dataset.addFilter;
          const used = new Set(draft.rules[i].filters.map((f) => f.field));
          const next = allowedFields.find((f) => !used.has(f)) || FilterField.Author;
          if (used.has(next)) {
            toast("Each filter field can appear at most once per rule");
            return;
          }
          draft.rules[i].filters.push({
            field: next,
            operator: next === FilterField.IncludeSubNetwork ? FilterOp.Equal : FilterOp.In,
            values: next === FilterField.IncludeSubNetwork ? true : ["Topic"],
          });
          renderRules();
        };
      });
      host.querySelectorAll("[data-ff]").forEach((el) => {
        el.onchange = () => {
          const [ri, fi] = el.dataset.ff.split("-").map(Number);
          draft.rules[ri].filters[fi].field = el.value;
        };
      });
      host.querySelectorAll("[data-fo]").forEach((el) => {
        el.onchange = () => {
          const [ri, fi] = el.dataset.fo.split("-").map(Number);
          draft.rules[ri].filters[fi].operator = el.value;
        };
      });
      host.querySelectorAll("[data-fv]").forEach((el) => {
        el.onchange = () => {
          const [ri, fi] = el.dataset.fv.split("-").map(Number);
          const raw = el.value.trim();
          const op = draft.rules[ri].filters[fi].operator;
          if (op === FilterOp.Equal || op === FilterOp.NotEqual) {
            const v = raw.includes(",") ? raw.split(",")[0].trim() : raw;
            draft.rules[ri].filters[fi].values =
              draft.rules[ri].filters[fi].field === FilterField.IncludeSubNetwork ? raw === "true" : v;
          } else {
            draft.rules[ri].filters[fi].values = raw.split(",").map((s) => s.trim()).filter(Boolean);
          }
        };
      });
      host.querySelectorAll("[data-fr]").forEach((btn) => {
        btn.onclick = () => {
          const [ri, fi] = btn.dataset.fr.split("-").map(Number);
          draft.rules[ri].filters.splice(fi, 1);
          renderRules();
        };
      });
      host.querySelectorAll("[data-custom-trigger]").forEach((el) => {
        el.onchange = () => {
          const i = +el.dataset.customTrigger;
          draft.rules[i].useCustomTrigger = el.checked;
          draft.rules[i].trigger = el.checked
            ? {
                resolution: Resolution.Earlier,
                triggerFields: [{ field: TriggerField.UpdatedAt, offsetDays: 90 }],
              }
            : null;
          renderRules();
        };
      });
      host.querySelectorAll("[data-tr-res]").forEach((el) => {
        el.onchange = () => {
          const i = +el.dataset.trRes;
          if (draft.rules[i].trigger) draft.rules[i].trigger.resolution = el.value;
        };
      });
      host.querySelectorAll("[data-tf]").forEach((el) => {
        el.onchange = () => {
          const [ri, ti] = el.dataset.tf.split("-").map(Number);
          draft.rules[ri].trigger.triggerFields[ti].field = el.value;
        };
      });
      host.querySelectorAll("[data-to]").forEach((el) => {
        el.onchange = () => {
          const [ri, ti] = el.dataset.to.split("-").map(Number);
          draft.rules[ri].trigger.triggerFields[ti].offsetDays = Number(el.value);
        };
      });
    };
    renderRules();
  };

  renderEditor();

  drawerFoot.innerHTML = `
    <button class="btn btn-ghost" id="cancel-edit" type="button">Cancel</button>
    <button class="btn btn-primary" id="save-edit" type="button">${existing ? "Save changes" : "Create policy"}</button>
  `;
  $("#cancel-edit").onclick = closeDrawer;
  $("#drawer-close").onclick = closeDrawer;
  $("#save-edit").onclick = () => {
    // Validation
    const dup = state.policies.find(
      (p) =>
        p.id !== draft.id &&
        p.processType === draft.processType &&
        p.scopeType === draft.scopeType &&
        p.scopeId === draft.scopeId
    );
    if (dup) {
      toast("Validation: one policy per ProcessType + Scope already exists");
      return;
    }
    for (const rule of draft.rules) {
      if (!rule.itemTypes.length) {
        toast("Validation: each rule needs at least one ItemType");
        return;
      }
      const bad = rule.itemTypes.filter((t) => !ARCHIVEABLE.includes(t));
      if (bad.length) {
        toast(`Validation: ${bad.join(", ")} not applicable for Archive`);
        return;
      }
      const fields = rule.filters.map((f) => f.field);
      if (new Set(fields).size !== fields.length) {
        toast("Validation: each filter Field at most once per rule");
        return;
      }
      if (draft.scopeType === ScopeType.Subject) {
        const invalid = rule.filters.filter((f) => f.field !== FilterField.Author);
        if (invalid.length) {
          toast("Validation: Subject scope allows Author filter only");
          return;
        }
      }
      if (!rule.useCustomTrigger) rule.trigger = null;
    }
    if (!draft.defaultTrigger.triggerFields.length) {
      toast("Validation: default trigger needs at least one field");
      return;
    }

    if (!draft.name?.trim()) {
      draft.name = `${processName(draft.processType)} · ${scopeLabel(draft.scopeType, draft.scopeId)}`;
    }
    if (draft.scopeType !== ScopeType.Network) draft.includeSubScope = false;
    if (!draft.trigger) {
      draft.trigger = { triggerType: TriggerType.Schedule, intervalDays: 7, runAt: "02:00", daysOfWeek: null };
    }
    if (!draft.statistics) {
      draft.statistics = {
        totalProcessed: 0,
        totalSucceeded: 0,
        totalFailed: 0,
        totalSkipped: 0,
        lastRunAt: null,
        lastRunCompletedAt: null,
      };
    }

    draft.updatedAt = new Date().toISOString();
    draft.updatedBy = "You";
    // strip UI-only flag
    draft.rules = draft.rules.map(({ useCustomTrigger, ...rest }) => rest);

    if (existing) {
      const idx = state.policies.findIndex((p) => p.id === existing.id);
      state.policies[idx] = draft;
      toast("AutomationPolicyUpdated · recompute queued");
    } else {
      state.policies.unshift(draft);
      toast("AutomationPolicyCreated · recompute queued");
    }
    recomputeActive();
    closeDrawer();
    setView("policies");
  };
}

function openInheritanceHelp() {
  $("#drawer-eyebrow").textContent = "Resolution";
  $("#drawer-title").textContent = "Inheritance & exclusions";
  overlay.hidden = false;
  drawerBody.innerHTML = `
    <div class="timeline">
      <div class="timeline-item">
        <div class="rail"><div class="dot"></div></div>
        <div>
          <strong>Resolve rules</strong>
          <p class="help">Use active rules at this scope. If none, walk Subject → Network → Account and take the first level with active rules.</p>
        </div>
      </div>
      <div class="timeline-item">
        <div class="rail"><div class="dot"></div></div>
        <div>
          <strong>Resolve trigger per rule</strong>
          <p class="help">rule.Trigger ?? policy.DefaultTrigger ?? parent DefaultTrigger. Null trigger → inert rule excluded.</p>
        </div>
      </div>
      <div class="timeline-item">
        <div class="rail"><div class="dot"></div></div>
        <div>
          <strong>Compute ExclusionFilters</strong>
          <p class="help">Child scopes with their own AutomationPolicies for the same ProcessType are NotIn-excluded so parent policies skip them.</p>
        </div>
      </div>
      <div class="timeline-item">
        <div class="rail"><div class="dot"></div></div>
        <div>
          <strong>Persist ActiveAutomationPolicies</strong>
          <p class="help">Zero-calculation at process time — read resolved row and execute. Scheduler ticks every minute.</p>
        </div>
      </div>
    </div>
    <div class="inherit-note">
      Processing is read-and-execute only. All inheritance and exclusion is pre-computed in the background on policy mutation, ChannelDeleted, and NetworkUpdated.
    </div>
  `;
  drawerFoot.innerHTML = `<button class="btn btn-primary" id="close-help" type="button">Got it</button>`;
  $("#close-help").onclick = closeDrawer;
  $("#drawer-close").onclick = closeDrawer;
}

function closeDrawer() {
  overlay.hidden = true;
  drawerBody.innerHTML = "";
  drawerFoot.innerHTML = "";
}

overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeDrawer();
});

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => setView(btn.dataset.view));
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !overlay.hidden) closeDrawer();
});

setView("policies");
