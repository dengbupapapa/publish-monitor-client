# Design

## Context

See `proposal.md` for motivation. The list endpoint already returns both time values inside each row: `input.source_post_time` (from the published WeChat article) and `reference.source_complete_time` (from the approved internal manuscript). `reference` can be `null` for unmatched results, so the review time must be read defensively. The list already formats times through `formatTime()` and treats missing values as `—`.

The scheduled task list already exposes `biz_scope` as「账号」in its table column and filter; only the create/edit form copy is in scope. `ScheduledTaskForm.vue` is shared by both create and edit, and the mandatory-field message for `biz_scope` is generated in `validateForm` in `src/api/scheduledTasks.js`.

## Goals / Non-Goals

**Goals:**

- Show both side-specific timestamps on every list row using the existing API payload, with no backend or contract changes.
- Keep the per-row columns readable and aligned with the existing table and pagination behavior.
- Apply the new copy consistently across the list page, pure result-summary helper, tests, and docs.
- Rename the `biz_scope` field copy in the create/edit form to「公众号」while keeping payload keys unchanged.

**Non-Goals:**

- Changing detail-page terminology (`constants.js` `SIDE_LABELS` remains「内部稿件」) or its layout.
- Renaming the scheduled task list「账号」column/filter or the match-result-list account filter.
- Changing backend queries, API fields, validation semantics, or stored values.
- Reordering existing columns beyond placing the two new time columns next to their corresponding name columns.

## Decisions

### D1: Place each time column next to its corresponding title column

Column order becomes: `编号、发布稿件名、发布时间、审核完成稿件名、审核完成时间、结果、状态、创建时间、详情`.

Alternative: put both timestamps next to「创建时间」. Rejected because pairing each time with its own article name makes the two sides readable at a glance and avoids guessing which time belongs to which side.

Implementation: add `source_post_time` after `input` and `reference_complete_time` after `reference`; render via `formatTime()` from `record.input?.source_post_time` and `record.reference?.source_complete_time`. Increase table `scroll.x` (from `1000` to about `1360`) so the two extra time columns do not squeeze title columns.

### D2: Use `—` for missing timestamps and「未找到审核完成稿件」for a missing reference title

`formatTime()` already returns `—` for empty values and invalid values fall back to raw text. Unmatched rows have `reference: null`, so the review completion time shows `—`, matching the existing placeholder treatment for missing times. The manuscript-name column shows「未找到审核完成稿件」instead of「（无内部稿件）」, aligning the placeholder with the renamed column「审核完成稿件名」. Detail-page terminology stays unchanged.

### D3: Replace「疑似未审」throughout the list page, but keep detail-page terminology

Change `RESULT_TEXT.suspectedUnreviewed.text` in `src/diff/records.js` to「疑似审核未完成」, and update the list-page checkbox label to「仅看疑似审核未完成或有差异」and the empty-state string about unknown match state accordingly. The hover hint keeps「内部稿件」phrasing because the detail page still uses that term; only terms explicitly requested are renamed. The list header「内部稿件名」becomes「审核完成稿件名」.

Alternatives considered: changing only the result cell would leave the filter checkbox and result column using two different names for the same status; changing detail page labels would exceed the request.

### D4: Treat the requested「用户→公众号」as the form's `biz_scope` field labeled「账号」

The create/edit form has no field labeled「用户」. The only account-like field is「账号」bound to `biz_scope`, so rename its label to「公众号」, its placeholder to「请输入公众号」, and the `validateForm` required message to「请输入公众号」. Keep the payload key `biz_scope` unchanged. The list column and filter remain「账号」because the request scopes the rename to the add/edit form.

## Risks / Trade-offs

- [Longer checkbox label may wrap on narrow viewports] → `.scope-filter` already uses `white-space: nowrap` and the header uses `flex-wrap: wrap`; verify the header still right-aligns and controls remain ordered after the copy change.
- [Accessing `reference.source_complete_time` on unmatched rows could throw] → Use `record.reference?.source_complete_time` and render through `formatTime()` to fall back to `—`.
- [Existing tests assert old copy「疑似未审」and「请输入账号」] → Update `src/diff/records.test.js` and `src/api/scheduledTasks.test.js` alongside production strings.
- [Spec step 2 mentions「参考侧缺失」while column copy uses「审核完成稿件」] → Keep existing `内部稿件` explanatory terminology as-is; only rename the list column and status copy requested by the user, and note the distinction in specs.
