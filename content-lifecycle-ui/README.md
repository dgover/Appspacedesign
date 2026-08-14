# Content Lifecycle — Policy management table

Interactive admin prototype for **content-lifecycle-service** (Jira AP-71205).

The policy list is process-agnostic. Archive, Review, Unfeature, Profanity filter, and future types share one table. Type-specific rule configuration (date thresholds, word lists, review criteria) stays in the editor and execution logs — not in list columns.

## Open

```bash
python3 -m http.server 5173 --directory content-lifecycle-ui
```

Visit http://localhost:5173

## Policy table columns

These columns map to `AutomationPolicy` + `AutomationPolicyStatistics`. They do not depend on `ProcessType` or `RuleConfigurationBase`.

| Column | Spec source | What it shows | Why it is general |
|--------|-------------|----------------|-------------------|
| **Name** | `AutomationPolicy.Name` | Admin-facing label. Subtext: enabled/total rules. | Every policy has a name. Rule *counts* are universal; rule *config* is not. |
| **Type** | `ProcessType` | Archive, Space archive, Review, Unfeature, Profanity filter, … | Uniqueness is `(ProcessType, ScopeType, ScopeId)`. This is the column that lets one list serve every future policy type. |
| **Scope** | `ScopeType`, `ScopeId`, `IncludeSubScope` | Named account / network / space or channel, plus an “Includes sub-scopes” badge when a Network policy covers uncovered children. | Scope hierarchy is the same for every process type. |
| **Trigger** | `Trigger` (`Schedule` \| `Manual`) | Cadence (“Every 7 days”) and clock (“02:00 UTC”), or “Manual / On demand”. Subtext: next run from `NextExecutionAt`. | When the policy fires, not *what* it evaluates. Date thresholds belong on `ItemDateTimeRuleConfiguration`, which is Archive-specific. |
| **Status** | `IsEnabled` (+ RAP `IsProcessing`) | Enable toggle and Enabled/Disabled. Shows Processing when a run is in flight. | On/off and lock state are framework-level, not Archive-level. |
| **Last run** | `AutomationPolicyStatistics` | Relative last-run time (or “Never” / “Running now”) plus lifetime succeeded / failed / skipped. | Same counters for every processor. Do not label this “Archived”. |
| **Actions** | Commands | **Run now** (`ExecuteAutomationPolicyCommand`), Edit, Delete. Run now is disabled when the policy is off or already processing. | Same commands for every `ProcessType`. |

### Filters (not columns)

Keep the table short. Filter above the grid instead of adding more columns:

- Search: name, type, or scope
- Type (`ProcessType`)
- Scope level (Account / Network / Space or Channel)
- Status (Enabled / Disabled)

### Do not put on the list

| Tempting column | Why it fails for “all policies” |
|-----------------|----------------------------------|
| Default trigger / days since created / last updated / expiration | `ItemDateTimeRuleConfiguration` — Archive only |
| Content types, tags, authors | `AutomationPolicyFilterBase` — varies by processor |
| ExclusionFilter | Generated system state; belongs on Active Policies / debug |
| NextExecutionAt as its own column | Lives on each `RuleAutomationPolicy`, not the policy. Shown as Trigger subtext (earliest next run). |
| Updated / UpdatedBy | Useful in the editor; Last run is the operational signal |
| Policy Id | GUID; search/debug only |

### Identity rule

One row = one `AutomationPolicy`, unique per `(ProcessType, ScopeType, ScopeId)`. Inherited coverage is not a second row — use **GET `/api/v3/scopes/{scopeName}/{scopeId}/policies`** for effective-policy lookup.

## Screens

| View | Maps to |
|------|---------|
| **Policies** | `GET/POST/PATCH/DELETE /api/v3/policies` — general list |
| **Active Policies** | Generated `RuleAutomationPolicy` execution units, ExclusionFilters, Run now |
| **Execution History** | `AutomationExecutionLog` |
| **Archived Content** | Archive-processor outcomes + restore (type-specific view) |
