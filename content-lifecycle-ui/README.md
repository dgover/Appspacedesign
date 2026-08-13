# Content Lifecycle — Auto Archive UI

Interactive admin prototype for **Intranet Auto Archive** (Jira AP-71205 / content-lifecycle-service).

## Open

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 5173 --directory content-lifecycle-ui
```

Then visit http://localhost:5173

## Screens

| View | Maps to |
|------|---------|
| **Archive Policies** | `GET/POST/PUT/DELETE/PATCH /api/v3/contentlifecycle/policies` — create/edit rules, toggles, scope filters |
| **Active Policies** | Resolved `ActiveAutomationPolicies` — exclusions, Run now (`POST .../execute`) |
| **Execution History** | `AutomationExecutionLog` audit trail |
| **Archived Content** | Admin visibility + restore |

## Spec coverage (MVP)

- Configurable archive rules (ItemTypes, filters, triggers, priority, soft-disable)
- Scope hierarchy: Account → Network → Subject with inheritance / ExclusionFilters
- One policy per `(ProcessType, ScopeType, ScopeId)`
- Archive-applicable ItemTypes only (Page, Story, Event, Poll, Newsletter, Campaign)
- Admin execute bypassing `NextProcessAt`
- Restore archived items (UI capability; permanent delete out of scope)
