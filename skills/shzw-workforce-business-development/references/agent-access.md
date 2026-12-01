# 智能体定义、订阅与应用选用

产品事实：Workforce；涉及 Runtime、统一认证或平台 API 时沿该能力实际所有者核对。
维护与适用：本专题由 skills-hub 维护，面向公开能力的业务使用；接口、示例与历史实测的原有适用条件继续有效。内部修改由目标项目入口定位源码与测试。

本页说明定义管理、选择器、订阅与启动资格。写工作要求见[编写 Workforce 智能体](agent-authoring.md)。开发和启用工具见[可发现的智能体工具](service-tools.md)。

排查或修改项目交付的定义时，先按[源头修复与在线定义实例](project-development-ownership.md#修复先确定来源与交付)核对源文件、同步和实际消费包；本页的在线保存流程不能代替项目交付检查。

## 定义与文件

Runtime 持有定义的名称、工作要求、模型、工作模式、工作目录、文件与通用工具、业务工具、推荐问题、业务操作和侧栏配置。XRain 另持有个人订阅、批准和应用选用；定义本身不创建 AI 员工或授予业务权限。新建定义先保存为停用；已有定义的启停单独立即生效，不提交其他编辑草稿。

定义详情支持导出已保存内容。新建或编辑时选择“从文件导入”：读取成功后直接更新当前草稿，保存后生效；无法还原的目录或无法核对的工具会提示。文本或 Markdown 只替换工作要求；旧 JSON 工作文件包含 `instructions` 和 `assistantTools`，导入后替换这两项。取消选择、错误或迟到的读取不覆盖现有输入。

页面导出文件顶层为 `format: "xrain-workforce-agent-definition"`、`version: 1` 和 `definition`。`definition` 包含 `name`、`enabled`、`instructions`、`provider`、`model`、`reasoningEffort`、`agentPreset`、`workspace`、`nativeTools`、`assistantTools`、`suggestedQuestions`、`businessActions` 和 `uiPlugins`。其中 `enabled` 仅记录导出时的状态；导入保留目标身份、版本、启用状态及使用范围。`nativeTools: null` 表示继承工作模式，空数组表示不选可选工具；`uiPlugins: null` 表示沿用默认侧栏，空数组表示不显示。当前 Runtime 的 `assistantTools: []` 表示不启用服务工具，目录默认标记不会自动授权。`disabledAssistantTools` 按稳定名称排除已选工具；空数组仅清除这些排除项，旧文件没有此字段时保留目标的关闭配置。发现、选择和逐次调用规则见[工具文件与启用](service-tools.md)。

`workspace.kind` 为 `direct` 时有当前 Runtime 机器的 `path`；为 `registered` 时有工作区 `id` 及可取得的 `path`；`none` 表示未设置，`unavailable` 表示导出时不能取得路径。导入后仍由当前环境核验目录和工作模式。无法确认的登记目录和已启用定义的空目录会保留目标设置并提示；支持恢复继承的 Runtime 可按文件恢复工具继承，旧版本保留目标选择并提示。模型、业务工具和业务对象也须在当前环境可用；工具目录变化时核对完整工具描述，不按名称猜测或自动替换。

已取消定义固定字节准入的 Runtime 版本在 options 和 limits 返回 `maxDefinitionBytes: null`；页面和 CLI 不以限额查询作为保存前提。完整内容仍受实际运行资源和模型上下文能力影响，保存成功不证明模型能消费全部内容。旧 Runtime 可能保留旧限制，按目标版本的真实合同和错误处理，不由本技能推断其配置。

此文件不是 Runtime 存储文件，也不是 CLI 的 `--values-json` 更新请求。项目已交付完整定义及逻辑工作区引用，需要在另一台电脑开通或更新时，优先沿已安装 `shzw-xrain-cli` 的[智能体参考](https://github.com/xingshukeji/skills-hub/blob/main/skills/shzw-xrain-cli/references/agents.md#定义创建与修改)使用 `agent definition prepare --file`。它从平台当前应用选用、目标 Runtime 的版本及实际目录生成完整请求，不要求成员手填 ID、revision 或目录。`--check` 只读完整校验，首次开通用 `--enable`，已有共享内容变化用明确的 `--update`；工作区文件仍按项目既有步骤单独交付。任意 ID 或目录的维护使用 `import`，局部修改使用 `update`，按实际合同读取版本并保留冲突或未知结果。

定义准备通过不证明模型已使用工作区技能。按 CLI 的[员工工作区装配](https://github.com/xingshukeji/skills-hub/blob/main/skills/shzw-xrain-cli/references/task-selection.md#在产品内员工工作区装配)分别核对发现、实际提示与内容加载、可调用工具和业务回执；`nativeTools: []` 是明确配置，不能为加载技能自行放开工具。

配置业务侧栏时区分 `uiPlugins`、`assistantTools`、`businessActions` 与 `nativeTools`：侧栏定义提供显示资格；`assistantTools` 声明业务服务操作；`businessActions` 控制通用业务记录操作；原生工具控制工作方式下的可选能力。符合条件时 Runtime 可在会话轮次动态提供 `ui_` 界面工具，不能因原生工具为空或业务工具目录未列出界面工具，就断定智能体没有侧栏能力。当前源码要求生效的 `uiPlugins` 非空才尝试注册界面工具；继承默认侧栏可能允许人工显示，但不证明智能体已获得工具。目标运行版本、会话和主体仍须实际核验。侧栏开发、当前可传参数及人工与智能体的接入边界见[业务侧栏与智能体](business-sidebar.md)。

## 分清定义、订阅、应用绑定与执行

| 状态或配置 | 实际含义 |
| --- | --- |
| 智能体定义存在且 enabled | Runtime 有相应定义且允许执行；仍需满足使用资格 |
| 策略 visibility | 当前策略为 `public` 或 `private`，影响用户订阅是否需要审批 |
| 订阅 selected 与 approvalStatus | 用户是否仍选用、订阅是否获准；selected 本身不足以启动 |
| 应用 bindings | 此应用选择了哪些 agentId；历史 requireUserSubscription 读写均规范为 false |
| defaultAgentId | 应用优先展示的选择，必须属于 bindings；不是绕过授权的默认身份 |
| 业务工具授权 | 实际工具按执行主体检查数据和业务权限，不因获准使用智能体自动扩大 |

个人订阅需 selected=true 且 approvalStatus=approved；public 可直接获准，private 需审批，缺策略须处理缺口。应用使用只要求当前认证用户通过既有应用准入、应用已选用且定义启用，不再要求 caller_client、客户端映射或个人订阅；具体工具和数据权限仍逐次检查，public 不表示匿名执行。

## 业务使用与管理入口

基址 `/api/xrain/v1/agents`，使用真实会话或执行绑定：

| 请求 | 用途 |
| --- | --- |
| `GET /directory?applicationId=...&mine=true&page=1&pageSize=20` | 支持平台目录模式时取得名称、enabled、canUse、reason 等条目；mine 只在个人目录筛选订阅，应用返回全部选用项 |
| `GET /qualifications?applicationId=...` | 应用准入通过后返回选用项及 defaultAgentId；无 applicationId 才读取本人订阅 |
| `POST /{agentId}/subscription` | 当前用户申请订阅，读取返回的实际状态 |
| `DELETE /{agentId}/subscription` | 当前用户取消选用 |
| `POST /{agentId}/use` | body `{applicationId}` 或 `{}`，返回 `allowed/reason`；它检查资格，不创建 Session/Run |
| `GET /policies`、`PUT /{agentId}/policy` | 有相应定义管理资格时维护策略，PUT body 为 `{visibility}` |
| `GET /subscription-requests` | 有订阅审批权限时读取申请与可处理订阅 |
| `POST /subscription-requests/{id}/decision` | `{decision: "approved"}`，也支持 `rejected`、`revoked` |

应用管理员通过 `GET/PUT /api/xrain/v1/applications/{applicationId}/agents` 维护选用：

```json
{
  "bindings": [
    {"agentId": "<维修助手实际ID>", "requireUserSubscription": false},
    {"agentId": "<应用公共说明助手实际ID>", "requireUserSubscription": false}
  ],
  "defaultAgentId": "<维修助手实际ID>"
}
```

bindings 是完整替换，保留其他选用项，agentId 不重复，defaultAgentId 必须在列表中。应用宿主固定 applicationId，平台检查用户及租户的应用准入，Runtime 保留原会话所属应用。旧版本实测曾返回 403、agents.application_context_required；现行源码已取消该额外门槛，出现时核对实际运行版本，不补映射或扩大用户权限。资格 DTO 见[业务 API](business-api.md)。

## 与 Runtime 目录配合

目录返回 409、agents.runtime_owned_catalog 时，从 Runtime 目录读名称、enabled 和工具，按 agentId 合并 XRain qualifications。后者仅证明订阅/应用资格，不证明定义存在；执行仍走宿主完整资格链，不缓存 allowed 绕过撤销。

选择器保留当前合法选择，其次用合法默认项；个人入口的 pending 显示待审批，subscription_required 引导订阅，应用的 application_agent_not_selected 提示未选用。目录故障不当作空列表，也不自动换高权限助手。验证分别覆盖助手可启动和工具数据/动作权限，并区分源码定向测试与实际运行制品的业务复验。
