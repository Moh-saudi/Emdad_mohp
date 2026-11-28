# Emdad MOHP — Interface Design System
**Direction:** Contemporary Financial Ledger (دفتر مالي حكومي معاصر)

## 1. Intent & Audience
- **Users:** Ministry of Health & Population finance entry clerks, contracts officers, finance letters officers, department managers, supervisors, and system administrators.
- **Feel:** Authoritative, calm, audit-ready, high-legibility financial ledger — zero decorative noise.

## 2. Token Architecture
- `--ledger-paper: #f7f8fa` (Canvas & Sidebar unified background)
- `--ledger-surface: #ffffff` (Cards, tables, elevated panels)
- `--ledger-inset: #f1f5f9` (Inputs & inset controls)
- `--ink-primary: #0f172a` (Primary text & tabular financial amounts)
- `--ink-secondary: #334155` (Supporting labels)
- `--ink-tertiary: #64748b` (Metadata & timestamps)
- `--ink-muted: #94a3b8` (Placeholders & disabled states)
- `--mohp-teal: #0f766e` (Primary Ministry action & approval accent)
- `--treasury-navy: #0f4c81` (Financial figures & record links)
- `--queue-amber: #b45309` (Governance highlights: edited rows, manual batches, queue alerts)

## 3. Depth, Surfaces & Typography
- **Depth strategy:** Borders + whisper-quiet surface shifts (`1px solid rgba(15, 23, 42, 0.08)` + `shadow-xs`).
- **Sidebar:** Same `--ledger-paper` canvas as main content, separated by a crisp `1px` border.
- **Typography:** `Cairo` for headings, `Tajawal` for body/labels, `tabular-nums` on all financial amounts and table numbers.
- **Spacing base unit:** `4px` / `8px` scale (`gap-3`, `gap-4`, `gap-6`, `p-5`, `p-6`).

## 4. Signature Pattern
- **Queue & Coverage Ribbon:** Every operational view connects FIFO queue order, SOR coverage %, and funding source segregation cleanly, and highlights governance exceptions (`معدّل` / `تجميعة يدوية`) in `--queue-amber`.
