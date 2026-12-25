# Task Log Detail Specification

## Purpose

让用户在客户端查看单次运行（定时触发或手动触发）的完整运行记录：详情接口返回的全部字段都可见，并能从结论编号进入对应结论详情。

## Requirements

### Requirement: 详情必须展示详情接口返回的全部字段

详情页 MUST 通过服务端运行详情接口按运行编号取数，并把响应 `data` 下的全部字段展示出来，MUST NOT 省略任何字段：运行编号 `id`、状态 `status`、触发方式 `trigger`、计划任务编号 `schedule_id`、任务类型 `job_type` 与流程名称快照 `job_name`、三级业务名称 `biz_scope` / `biz_type` / `biz_name` 及对应业务编号 `biz_scope_id` / `biz_type_id` / `biz_name_id`、分组标识 `group_id`、触发幂等键 `request_key`、参数快照 `params_snapshot`、开始时间 `started_at`、结束时间 `finished_at`、落库计数 `counts`、匹配结论编号 `match_result_ids`、被拒篇目 `rejected`、分析期问题 `analysis_issues`、说明 `note`、失败原因 `error`、创建时间 `created_at`、更新时间 `updated_at`。

详情页 SHALL 额外展示由 `started_at` 与 `finished_at` 在前端派生的「运行时长」（非接口字段，MUST NOT 要求服务端新增字段），口径与列表页一致：不足 1 分钟展示秒数（正时长不足 1 秒展示「不到 1 秒」，恰好 0 展示「0 秒」），不足 1 小时展示「N 分 N 秒」，不足 1 天展示「N 小时 N 分」，其余展示「N 天 N 小时」，低一级单位为 0 时省略；`started_at` 或 `finished_at` 缺失、无法解析或 `finished_at` 早于 `started_at` 时 SHALL 展示占位符「—」，MUST NOT 显示负数或 `NaN`。

单值字段为空时 MUST 展示占位符「—」；文本型长字段（`error`、`note`）为空时 MUST 明示为空而不是隐藏该字段。列表型字段（`match_result_ids`、`rejected.items`、`analysis_issues.warnings`、`analysis_issues.errors`）为空时区块 MUST 仍然展示并给出空态说明（如「无」），不得因空值隐藏整个区块或导致页面渲染失败。状态与触发方式 SHALL 沿用列表页的中文映射（`pending`「待执行」、`processing`「执行中」、`completed`「已完成」、`failed`「失败」；`manual`「手动」、`schedule`「定时」），未知取值 MUST 回退展示原始值。

#### Scenario: 进入详情展示全部字段

- **WHEN** 用户从列表进入某条运行日志的详情，服务端返回该运行的详情数据
- **THEN** 页面展示上述全部字段的取值，包括三级业务名称与编号、分组标识、幂等键、起止时间、创建与更新时间

#### Scenario: 详情展示派生运行时长

- **WHEN** 服务端返回某次运行的 `started_at` 与 `finished_at` 且结束不早于开始
- **THEN** 基本信息区块展示由二者派生的「运行时长」，格式与列表页一致

#### Scenario: 运行时长缺失或异常时的占位

- **WHEN** 某次运行的 `finished_at` 为空（如执行中），或 `started_at`/`finished_at` 无法解析，或 `finished_at` 早于 `started_at`
- **THEN** 基本信息区块的「运行时长」展示「—」，不显示负数、`NaN` 或空白

#### Scenario: 空值字段仍有占位

- **WHEN** 某次运行的 `schedule_id`、`request_key`、`group_id`、`started_at`、`finished_at` 或 `error` 为空
- **THEN** 对应字段仍出现在页面上并展示占位符「—」，不出现空白、`null` 或 `undefined` 字样

#### Scenario: 列表类字段为空时区块仍展示

- **WHEN** 某次运行没有匹配结论编号、没有被拒篇目或没有分析期问题
- **THEN** 对应区块仍然展示，并用空态说明表达「无」，页面其余区块正常渲染

### Requirement: 参数快照、落库计数与摘要区块必须完整呈现

参数快照 `params_snapshot` SHALL 展示其中的任务名称 `schedule_name`、cron 表达式 `cron` 与流程参数 `params`；`params` MUST 以格式化后的可读结构展示而不是未格式化的单行字符串；`cron` SHALL 额外展示中文可读描述，无法解析时 MUST 回退展示原始表达式且不影响其他区块。

落库计数 `counts` SHALL 全部展示八项计数的名称与数值：参考侧快照数 `reference_snapshots`、输入侧快照数 `input_snapshots`、新建结论数 `match_results_created`、被取代结论数 `match_results_superseded`、差异记录数 `records`、差异区间数 `ranges`、对齐条目数 `alignment`、差异对象数 `objects`；字段缺失时 MUST 按 0 展示。被拒篇目 `rejected` SHALL 展示总条数 `total` 与明细列表 `items` 的每项输入侧标识 `input_article_id` 与原因 `reason`。分析期问题 `analysis_issues` SHALL 分开展示告警 `warnings` 与错误 `errors` 两条列表；错误非空 MUST NOT 被渲染成运行失败。

#### Scenario: 参数快照可读展示

- **WHEN** 某次运行的 `params_snapshot` 含有任务名称、cron 表达式与流程参数
- **THEN** 详情页分别展示任务名称、带中文描述（可解析时）与原始值的 cron 表达式，以及格式化后的流程参数

#### Scenario: 参数快照缺失

- **WHEN** 某次运行的 `params_snapshot` 为空
- **THEN** 参数快照区块仍展示并给出空态说明，页面不报错

#### Scenario: 计数八项全部展示

- **WHEN** 服务端返回某次运行的落库计数
- **THEN** 详情页展示八项计数的中文名称与对应数值，缺失的计数项按 0 展示

#### Scenario: 被拒篇目明细展示

- **WHEN** 某次运行的被拒篇目总数大于 0 且带有明细列表
- **THEN** 详情页展示被拒总条数，并逐条展示输入侧标识与被拒原因

#### Scenario: 分析期告警与错误分列

- **WHEN** 某次运行的 `analysis_issues` 同时含有告警与错误文本
- **THEN** 详情页分别展示告警列表与错误列表，且不因错误列表非空而把该次运行显示为失败

### Requirement: 匹配结论编号可进入对应结论详情

详情页 SHALL 展示该次运行的全部匹配结论编号 `match_result_ids`，每个编号 MUST 可点击跳转到对应结论的详情页；不得因运行状态或编号数量过滤、截断这些编号。

#### Scenario: 点击结论编号进入结论详情

- **WHEN** 用户点击某个匹配结论编号
- **THEN** 页面跳转到该结论编号对应的结论详情页

#### Scenario: 结论编号不可渲染时由结论详情页提示

- **WHEN** 用户点击的结论编号对应结论没有可渲染的差异明细
- **THEN** 由结论详情页展示其既有的「不可渲染」说明，日志详情页本身不拦截该跳转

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
