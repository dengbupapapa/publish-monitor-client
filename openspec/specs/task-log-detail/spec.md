# Task Log Detail Specification

## Purpose

让用户在客户端查看单次运行（定时触发或手动触发）的基本信息、异常与诊断数据，并能从匹配结论编号进入对应结论详情。

## Requirements

### Requirement: 详情基本信息必须保持完整并可读

详情页 MUST 通过服务端运行详情接口按运行编号取数。基本信息区块 MUST 始终展示，并展示以下字段：运行编号 `id`、状态 `status`、触发方式 `trigger`、计划任务编号 `schedule_id`、任务类型 `job_type`、流程名称 `job_name`、一级业务 `biz_scope`、一级业务编号 `biz_scope_id`、二级业务 `biz_type`、二级业务编号 `biz_type_id`、三级业务 `biz_name`、三级业务编号 `biz_name_id`、分组标识 `group_id`、触发幂等键 `request_key`、开始时间 `started_at`、结束时间 `finished_at`、运行时长（派生）、创建时间 `created_at`、更新时间 `updated_at`。

业务名称标签 MUST 使用「一级业务」「一级业务编号」「二级业务」「二级业务编号」「三级业务」「三级业务编号」，MUST NOT 使用「账号」或「账号编号」表述。

详情页 SHALL 展示由 `started_at` 与 `finished_at` 在前端派生的「运行时长」（非接口字段，MUST NOT 要求服务端新增字段），口径与列表页一致：不足 1 分钟展示秒数（正时长不足 1 秒展示「不到 1 秒」，恰好 0 展示「0 秒」），不足 1 小时展示「N 分 N 秒」，不足 1 天展示「N 小时 N 分」，其余展示「N 天 N 小时」，低一级单位为 0 时省略；`started_at` 或 `finished_at` 缺失、无法解析或 `finished_at` 早于 `started_at` 时 SHALL 展示占位符「—」，MUST NOT 显示负数、`NaN` 或空白。基本信息中的单值字段为空时 MUST 展示占位符「—」，不出现空白、`null` 或 `undefined` 字样。状态与触发方式 SHALL 沿用列表页的中文映射（`pending`「待执行」、`processing`「执行中」、`completed`「已完成」、`failed`「失败」；`manual`「手动」、`schedule`「定时」），未知取值 MUST 回退展示原始值。

#### Scenario: 进入详情展示基本信息

- **WHEN** 用户从列表进入某条运行日志的详情，服务端返回该运行的详情数据
- **THEN** 基本信息区块展示运行编号、状态、触发方式、计划任务编号、任务类型、流程名称、三级业务名称与编号、分组标识、触发幂等键、起止时间、派生运行时长、创建时间与更新时间

#### Scenario: 业务名称标签使用一级业务

- **WHEN** 用户查看详情页的基本信息区块
- **THEN** 业务范围前两组标签显示「一级业务」与「一级业务编号」，不显示「账号」或「账号编号」

#### Scenario: 详情展示派生运行时长

- **WHEN** 服务端返回某次运行的 `started_at` 与 `finished_at` 且结束不早于开始
- **THEN** 基本信息区块展示由二者派生的「运行时长」，格式与列表页一致

#### Scenario: 运行时长缺失或异常时的占位

- **WHEN** 某次运行的 `finished_at` 为空（如执行中），或 `started_at`/`finished_at` 无法解析，或 `finished_at` 早于 `started_at`
- **THEN** 基本信息区块的「运行时长」展示「—」，不显示负数、`NaN` 或空白

#### Scenario: 基本信息空值字段仍有占位

- **WHEN** 某次运行的 `schedule_id`、`request_key`、`group_id`、`started_at`、`finished_at` 或任一业务字段为空
- **THEN** 对应字段仍出现在基本信息区块并展示占位符「—」，不出现空白、`null` 或 `undefined` 字样，基本信息区块不因空值隐藏

### Requirement: 详情异常与诊断区块必须按固定顺序并在无数据时隐藏

详情页在基本信息之后 MUST 按下列固定顺序排列并渲染区块：参数快照 `params_snapshot`、运行失败 `error`、分析错误 `analysis_issues.errors`、分析警告 `analysis_issues.warnings`、存储失败 `rejected`、匹配结论编号 `match_result_ids`、诊断数据 `diagnostics`。除基本信息与本节另有说明外，每个区块 MUST 仅在有数据时渲染；无数据时 MUST 隐藏整个区块，MUST NOT 展示空态占位或空白区块。

参数快照区块：当 `params_snapshot` 存在且任意键有值（非 `null`、非空白字符串、非空对象、非空数组）时 MUST 以格式化后的完整 JSON 展示整个快照对象，包含 `params`、`cron`、`schedule_name` 以及可能存在的 `origin`、`thread_id` 等调试字段；MUST NOT 只拆解展示其中部分字段。`params_snapshot` 缺失、为 `null`、空对象或所有键都为空值时 MUST 隐藏该区块。

运行失败区块：`error` 去空白后非空时 MUST 展示，保留原始换行；`error` 为空或纯空白时 MUST 隐藏该区块。

分析错误区块：`analysis_issues.errors` 数组非空时 MUST 展示，标题为「分析错误（n）」（`n` 为数组长度），并逐条列出错误文本。分析警告区块：`analysis_issues.warnings` 数组非空时 MUST 展示，标题为「分析警告（n）」（`n` 为数组长度），并逐条列出警告文本。`analysis_issues` 缺失或为 `null` 时两类均为空。分析错误非空 MUST NOT 被渲染成运行失败，也 MUST NOT 改变运行状态展示。

存储失败区块：`rejected.total` 大于 0 或 `rejected.items` 非空时 MUST 展示，标题为「存储失败（n）」（`n` 取 `rejected.total`）；MUST 展示明细列表 `rejected.items` 中每项的输入侧标识 `input_article_id` 与原因 `reason`。`rejected` 缺失、`total` 为 0 且 `items` 为空时 MUST 隐藏该区块。

诊断数据区块：`diagnostics` 数组非空时 MUST 展示并逐条列出；为空或缺失时 MUST 隐藏该区块。

详情页 MUST NOT 展示落库计数 `counts`、说明 `note`、旧参数快照的任务名称/cron 中文描述/流程参数三项拆解、独立的旧「被拒篇目」区块与旧「分析期问题」区块。

#### Scenario: 有数据时按固定顺序展示全部区块

- **WHEN** 某次运行的 `params_snapshot` 有值，且 `error`、`analysis_issues.errors`、`analysis_issues.warnings`、`rejected`、`match_result_ids`、`diagnostics` 都有数据
- **THEN** 详情页在基本信息之后依次展示参数快照、运行失败、分析错误、分析警告、存储失败、匹配结论编号、诊断数据区块

#### Scenario: 无数据的区块隐藏

- **WHEN** 某次运行只有基本信息有值，`params_snapshot` 为空对象，`error` 为空，`analysis_issues` 的 `errors` 与 `warnings` 都为空数组，`rejected` 的 `total` 为 0 且 `items` 为空，`match_result_ids` 与 `diagnostics` 为空数组
- **THEN** 详情页只展示基本信息区块，其余区块都不渲染，也不出现「无」等空态占位

#### Scenario: 参数快照以完整 JSON 展示

- **WHEN** 某次运行的 `params_snapshot` 为包含 `params`、`cron`、`schedule_name`、`origin` 等键的对象，其中至少一个键有值
- **THEN** 参数快照区块以格式化后的完整 JSON 展示该对象的全部键与取值，不只展示其中部分字段

#### Scenario: 参数快照所有键为空值时隐藏

- **WHEN** 某次运行的 `params_snapshot` 为 `null`、空对象，或所有键都是 `null`、空串、空对象或空数组
- **THEN** 详情页不渲染参数快照区块，不显示空态说明，页面其余区块正常展示

#### Scenario: 运行失败展示失败原因

- **WHEN** 某次运行的 `error` 为非空文本
- **THEN** 详情页展示「运行失败」区块并原样展示该文本（保留换行）

#### Scenario: 分析错误与分析警告分列展示

- **WHEN** 某次运行的 `analysis_issues.errors` 有 2 项且 `analysis_issues.warnings` 有 1 项
- **THEN** 详情页分别展示「分析错误（2）」与「分析警告（1）」区块并逐条列出内容，且不把分析错误渲染成运行失败

#### Scenario: 分析错误或警告为空时分别隐藏

- **WHEN** 某次运行的 `analysis_issues.errors` 为空数组而 `analysis_issues.warnings` 有 1 项
- **THEN** 详情页只展示「分析警告（1）」区块，不渲染「分析错误」区块

#### Scenario: 存储失败展示总数与明细

- **WHEN** 某次运行的 `rejected.total` 大于 0 且 `rejected.items` 含有条目
- **THEN** 详情页展示「存储失败（n）」区块（`n` 为 `rejected.total`），并逐条展示每项的 `input_article_id` 与 `reason`

#### Scenario: 诊断数据有值时展示

- **WHEN** 某次运行的 `diagnostics` 为非空字符串数组
- **THEN** 详情页展示「诊断数据」区块并逐条列出内容；`diagnostics` 为空或缺失时不渲染该区块

#### Scenario: 已移除的字段与区块不再展示

- **WHEN** 服务端返回的详情数据包含 `counts`、`note` 等字段
- **THEN** 详情页不展示落库计数、说明、旧参数快照三项拆解、独立被拒篇目区块与旧分析期问题区块

### Requirement: 匹配结论编号可进入对应结论详情

详情页 SHALL 在 `match_result_ids` 非空时展示该次运行的全部匹配结论编号，每个编号 MUST 可点击跳转到对应结论的详情页；不得因运行状态或编号数量过滤、截断这些编号。`match_result_ids` 为空或缺失时 MUST 隐藏整个区块，MUST NOT 展示空态占位。

#### Scenario: 点击结论编号进入结论详情

- **WHEN** 用户点击某个匹配结论编号
- **THEN** 页面跳转到该结论编号对应的结论详情页

#### Scenario: 结论编号不可渲染时由结论详情页提示

- **WHEN** 用户点击的结论编号对应结论没有可渲染的差异明细
- **THEN** 由结论详情页展示其既有的「不可渲染」说明，日志详情页本身不拦截该跳转

#### Scenario: 无结论编号时隐藏区块

- **WHEN** 某次运行的 `match_result_ids` 为空数组或缺失
- **THEN** 详情页不渲染「匹配结论编号」区块，不显示空态占位

### Requirement: 详情必须区分加载、不存在与失败状态

详情页 SHALL 在取数期间展示加载状态；运行编号不存在时 SHALL 展示明确的中文说明并提供返回列表入口；其他请求失败 SHALL 展示可读中文错误提示并提供重试与返回列表入口。详情页 SHALL 提供手动刷新手段，刷新时重新请求当前运行编号的详情；MUST NOT 自动轮询刷新。

#### Scenario: 加载中

- **WHEN** 详情请求尚未返回
- **THEN** 页面展示加载状态，不显示空白页面

#### Scenario: 运行编号不存在

- **WHEN** 服务端返回该运行编号不存在
- **THEN** 页面展示不存在的中文说明与返回列表入口，不显示错误堆栈或半截数据

#### Scenario: 详情加载失败与重试

- **WHEN** 详情请求因网络或服务端错误失败
- **THEN** 页面展示包含失败原因的中文错误提示，提供重试与返回列表入口

#### Scenario: 手动刷新详情

- **WHEN** 用户点击刷新
- **THEN** 页面重新请求当前运行编号的详情并更新展示

#### Scenario: 不做自动轮询

- **WHEN** 用户停留在待执行或执行中状态的日志详情页且未点击刷新
- **THEN** 页面不自动发起额外的详情请求

### Requirement: 详情返回列表必须恢复原视图

详情页 SHALL 提供返回列表入口，返回时 MUST 把进入详情时携带的过滤与分页取值原样带回任务日志列表，使列表恢复为进入前相同的过滤条件与页码。

#### Scenario: 返回列表恢复过滤与页码

- **WHEN** 用户从带状态筛选与第 2 页的列表进入详情，随后点击「返回列表」
- **THEN** 列表以相同的状态筛选与第 2 页展示，而不是重置为默认视图
