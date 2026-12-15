# 智能体命令

显式操作原会话可用 `agent chat cancel <sessionId>` 停止运行，`agent chat cancel-question <actionRef> [--request-id <原响应ID>]` 取消问题。审批仍用 respond 明确允许或拒绝。停止不撤销已经发生的外部效果，也不删除历史；Ctrl+C 和等待超时继续只停止本地观察。回执丢失时保留原 sessionId/actionRef，不自动重发。定义和工作空间文件一起交付及平台配置管理见[完整发布与配置管理](agent-publication.md)；仅准备已交付目录上的定义时使用本页的 `definition prepare/import`。

会话扩展读取为 `agent chat subagents|commands|models <sessionId>`。执行一个明确的原生斜杠命令使用 `agent chat command <sessionId> --line "/<命令>"`；切换模型使用 `agent chat model <sessionId> --values-json <选择.json>`，文件包含 provider、model 和可选 reasoningEffort。这些命令以及 `cancel`、`cancel-question` 沿用连接中的应用上下文；可用 `--application-id` 指定原会话的应用，或用 `--personal` 选择个人上下文。上下文须与原会话一致，错误时保留服务端拒绝，不切换上下文重试。原生所有权、子智能体工作方式、当前定义资格及模型可用性由 Runtime 判断，错误不回退到其他会话或定义。

command 按原生 execution.commandId 和 execution.result.kind 校验回执。kind=error 返回 execution_failed 和非零退出码，并停止 batch；失败结果保留在 error.details.result。回执缺失或结构异常返回 outcome_unknown，不自动重发。Workforce 的 session command 消费同一原生结果。

所有命令接在 `node "<skill目录>/scripts/xrain-cli.mjs"` 后。先按 [连接与认证](configuration.md) 保存服务方提供的 Runtime 入口、登录并核对平台及 Runtime 的本人身份；以下示例省略共同的 `--profile <连接> --auth session --json`。Runtime 命令复用该 profile，也可用 `--runtime <Runtime origin>` 单次覆盖。所选平台凭据会发送到该地址，不能从平台地址推断它。

## 职责和顺序

Runtime 持有智能体定义、工作区和工具配置；XRain 持有个人订阅规则、申请、批准和应用选用。新建定义先保存为停用；完成模型、工作方式和有效工作区后再按明确要求启用。公开策略允许个人主动订阅，私有策略的申请需批准。个人资格和应用选用分别判断：应用使用按应用准入和业务权限，不要求个人订阅；管理权也不等于个人订阅。定义与订阅不创建 AI 员工账号。

先读可用选项和当前定义，按实际管理权限配置；再按用户要求分别配置个人订阅或应用选用。工具配置不会赋予业务数据权限，工作区属于 Runtime 所在机器。

## 查询和定义
```text
agent definition options
agent definition employee-options
agent definition member <userId>
agent definition limits
agent definition list
agent definition show <agentId>
agent directory
agent directory --mine
agent directory --application-id <应用ID>
agent qualifications [--application-id <应用ID> | --personal]
agent use <agentId> [--application-id <应用ID> | --personal]
```

`directory` 汇合 Runtime 定义与平台资格，默认使用 profile 配置的应用上下文；`--personal` 单次选择个人上下文，`--mine` 始终仅列本人获批准的订阅。`qualifications` 和 `use` 只读取平台判断，不证明 Runtime 定义已启用或工作区可用，也不执行智能体。个人订阅命令始终以当前人为主体。

`list` 返回不含完整工作要求的摘要，`show` 按 ID 读取单条定义。CLI 直接使用当前 Runtime 接口；缺失接口、鉴权失败、服务故障或无效响应保留原错误。定义输入、合并后完整保存、读取和导出不采用固定字节准入，也不受通用 32 MiB 输入或响应限制。保存不先查询 limits；显式查询的 maxDefinitionBytes 为 null 时，表示目标 Runtime 已取消保存字节门槛。旧版本仍可拒绝请求，CLI 保留原错误且不自动重发。

`employee-options` 读取员工关联可选定义，只需要 Runtime 声明的关联读取权限，不读取完整定义、工具或工作要求。`member` 供定义管理者按已知 userId 核验成员，沿原窄目录门禁，不开放人员搜索。两者均保留原权限拒绝和租户隔离。离线编写与校验见[定义文件准备](agent-publication.md#离线编写与校验定义文件)。

## 发起和继续对话

`agent chat` 使用 Runtime 的真实会话、所选定义及当前主体权限；工具可能读取或修改实际资料。按明确授权发送输入，验证时可使用不涉及业务写入的合成问题。应用入口使用 profile 配置的应用或显式 `--application-id`；已配置应用时可用 `--personal` 选择个人入口并遵循本人订阅规则。续聊、等待和回答待处理事项时使用原会话相同的 Runtime 和应用上下文。命令结果提供实际 Runtime 与 applicationId；切换 profile 后由使用者选回原目标或显式指定，不按名称猜测。
```text
agent chat start <agentId> --message-file <输入.txt> [--session-receipt <新回执文件>]
agent chat send <sessionId> --message-file <输入.txt>
agent chat list
agent chat list --all
agent chat history <sessionId>
agent chat history <sessionId> --through-seq <cursor> --before-seq <nextBeforeSeq> --page-size 100
agent chat wait <sessionId> --request-id <原请求ID>
agent chat pending --session-id <sessionId>
agent chat respond <actionRef> --values-json <回答.json>
```

`--message-file <文件>` 读取原 UTF-8 文本，使用 `-` 从标准输入读取；也可用 `--message` 直接输入。完整输入由各原服务核验类型、资格及原生模型合同，CLI 不另设文字容量准入。新建会话使用 `xrain-cli` 来源；默认列表只列该来源，`--all` 显示当前主体的其他来源。`start` 建立新会话并发送一条输入，`send` 继续准确指定的已有会话。命令在提交前输出 sessionId 和 requestId；可用 `--request-id` 提供原稳定编号。需要在中断后回查试用时，给 `agent chat start` 指定 `--session-receipt` 和新文件路径。创建会话后、发送前写入会话、请求与目标标识。文件写入失败会停止发送。文件存在只证明会话已创建，使用原请求执行 `agent chat wait` 确认结果。CLI 原样传递请求与响应编号，不按智能体名称的格式改写或拒绝。 文件输入见[对话附件](agent-attachments.md)。

应用对话开始或发送前，从当前成员可读目录核对默认业务工具协议 1；旧 Runtime 未声明支持时返回 `tools.runtime_unsupported`，不创建会话、上传或提交输入。历史、列表和已有轮次回查继续使用原接口；个人对话不受此应用工具检查影响。命令等待本次请求自己的 `turn/end`，默认最多 120 秒，可用 `--wait-timeout` 调整。该总预算在本地输入校验后、首次网络操作前开始，覆盖 `start` 的会话创建，以及流连接、输入提交回执和本轮结果跟随，不在各阶段重新计时。单次 HTTP 请求仍受 `--timeout` 约束。已经观察到同一 requestId、输入及本轮结束的完成事件时，可先于迟到的提交回执返回。`completed` 表示原 Runtime 已完成该轮；没有文字回复时保留空 answer，不另判失败。文字答复不证明业务结果正确；`toolCalls` 的每项包含原 callId、状态及 result。result 保留原 tool/result 数据中的正文、错误和元数据，凭据仍脱敏；可从中取得原记录 ID 或具体失败原因。`history` 的工具结果使用相同 result，`hasMore` 表示当前返回并非完整历史。工具失败不改变原轮次的完成状态，轮次失败时原回执保留在 error.details.toolCalls。

`wait` 在首屏缺少原请求或轮次起点时，会沿首屏固定的 cursor 自动补读较早历史，再按时间顺序关联原请求；分页计入同一等待预算。`history` 返回 cursor 和可选 nextBeforeSeq；有更早记录时，将它们分别传给 `--through-seq` 和 `--before-seq`，继续读取同一快照的前一页，页大小默认 100。旧 Runtime 未提供分页或返回重复、越界页时明确报错，保留原会话和请求，不重发输入。

`action_required` 会给出待处理问题或审批的 actionRef；不能自动批准。用户明确选择后可发送 `{"outcome":"allowed-once"}` 或 `{"outcome":"rejected"}`，问题按服务返回的 question ID 提供 `{"answers":[{"id":"<问题ID>","selected":["<选择>"],"custom":"<可选文字>"}]}`。响应有独立的 responseId，结果未知时先检查原事项；提交后使用原 sessionId/requestId 的 `wait` 读取该轮结果，不重发对话。超时只结束本地等待，不发出服务端取消请求，也不证明输入未接收。输入已尝试提交但未确认时返回 `outcome_unknown` 并保留原 ID；超时、断流、会话创建或输入结果未知先查 `list`、`history` 或 `wait`。历史分页导致无法确认时不能把旧回复当作新结果。

## 定义创建与修改

项目交付的完整版本 1 文件优先使用 `prepare` 动态生成本机请求。它从平台当前应用选用读取稳定 ID，从 Runtime 读取已有修订，并把文件的逻辑工作区引用解析为该 Runtime 配置中的实际目录；成员不用填写 ID、版本或本机路径。应用上下文优先使用所选连接，未配置时使用 Runtime 声明的应用。平台没有唯一默认或唯一选用时保留原状态，由应用所有者处理既有选用，不猜测或创建另一身份。
```text
agent definition prepare --file <项目定义文件> --check
agent definition prepare --file <项目定义文件> --enable
agent definition prepare --file <项目定义文件> --update
```

`--check` 显示解析结果、字段差异及完整校验结果，不保存；首次开通的 `--enable` 在完整校验后创建并启用。重复执行内容不变时保持原版本。已有定义与项目源码不同时，使用 `--update` 明确应用共享内容；该命令自动读取并条件提交当前版本，发生并发冲突不重试。它保留历史会话和文件，不改平台选用、人员权限或订阅，也不代替工作区文件的既有交付步骤。创建成功但启用失败时保留创建版本和具体错误；结果未知先回读解析出的原 ID，不再次新建。

需要手动控制任意 ID 或目录时，完整版本 1 交换文件使用 `import`，不是 `update` 补丁。先按项目入口准备配套 Runtime 和实际工作区；文件中的登记 ID 不证明另一台机器有同一路径。用已观察的版本更新已有定义；目标 ID 确认缺失时可直接原子创建该 ID：
```text
agent definition import --file <交换文件> --agent-id <实际ID> --create --workspace-path <目标已有目录> --preset <实际工作方式> --check
agent definition import --file <交换文件> --agent-id <实际ID> --create --workspace-path <目标已有目录> --preset <实际工作方式>
```

`--check` 由目标 Runtime 检查完整定义的运行准备，成功不保存或启用定义，也不调用模型；失败保留具体字段结果。较旧 Runtime 未声明此能力时返回 `unsupported_runtime`，先按项目运行入口取得同一基线的配套程序，不能据此认定必须改共享定义。`--create` 与 `--expected-revision` 互斥，已有 ID 返回冲突。省略 ID 的普通导入仍生成新 ID，不能满足平台原有选用。

目录和工作方式可在导入中明确映射；已有定义不需变更目录时省略这两个参数，保留当前绑定。文件 `enabled` 只记录导出时的状态，新建保持停用，更新保留目标启用状态。检查不预留版本，保存仍会重新校验。旧 Runtime 不支持恢复原生工具继承时，保留已有选择并提示，不发送其不支持的重置字段。错误或回执未知后先回读原 ID；不自动覆盖或改用新 ID。导入不交付工作区文件，也不修改应用选用、人员权限或会话。

创建可提供 `--agent-id <稳定ID>`；省略时生成 ID 并在提交前写入 stderr。请保留此 ID，不按名称认领另一条定义。`--name` 给出名称，其他配置以 JSON 对象提供。下例的值须取自实际 `options`；工作要求可包含多行：

```json
{
  "instructions": "按用户要求整理资料。",
  "provider": "已有提供者",
  "model": "已有模型",
  "workspaceChange": { "operation": "bind", "workspaceId": "已有工作区ID", "agentPreset": "已有工作方式" },
  "nativeTools": []
}
```
```text
agent definition create --agent-id <明确的ID> --name <名称> --values-json <定义.json>
agent definition update <agentId> --expected-revision <读到的版本> --values-json <修改.json>
agent definition enable <agentId> --expected-revision <读到的版本>
agent definition disable <agentId> --expected-revision <读到的版本>
```

创建时名称也可放在 JSON 的 `name`，但不能同时使用 `--name`；无 JSON 可先创建空的停用定义。`update` 接收待修改字段，保留原定义的其他字段。每次更新或启停都必须提供实际读取的版本；冲突时重读比较，不自动改用新版本。更换目录或工作方式使用上述 `workspaceChange: {operation:"bind",...}`；`{operation:"clear"}` 仅能用于停用的定义。未改工作区时保留原绑定。原生工具和业务工具显式空数组表示清空，省略表示保留。

如果写入返回 `outcome_unknown`，用同一 Runtime 和 agentId `show`，对照修改及版本，再决定是否重试。不要仅凭名称新建，也不要自动重放。新建本身不运行模型。

## 侧栏配置
```text
agent sidebar catalog --workforce <Workforce地址>
agent sidebar show <agentId>
agent sidebar set <agentId> --expected-revision <版本> --values-json <侧栏数组.json>
agent sidebar add <agentId> --expected-revision <版本> --values-json <单个配置.json>
agent sidebar update <agentId> --entry-id <配置项ID> --expected-revision <版本> --values-json <修改字段.json>
agent sidebar remove <agentId> --entry-id <配置项ID> --expected-revision <版本>
```

先查看实际目录及定义，按配置项 ID 操作；相同插件可以有多个独立配置项。`set` 的 JSON 数组表示完整替换，空数组表示不显示侧栏，JSON `null` 表示恢复继承；增删改只调整指定项并保留其余定义。继承状态无法安全推断为固定列表，须先由使用者明确设置完整数组。`add` 可省略 entryId，由 CLI 生成并随结果返回；`update` 不改变 entryId 或 pluginId，按顶层字段替换，修改 `settings` 等对象时须提供该对象要保留的完整内容。版本冲突或写入结果未知时读取原定义，不自动重放。

直接选择已有目录使用 `create/update --workspace-path <Runtime机器上的绝对路径> --preset <已有工作方式>`，也可在 JSON 中提供 `workspaceChange: {operation:"direct",path:"...",agentPreset:"..."}`。CLI 同步对应目录字段并交 Runtime 核验，不创建文件夹或登记可选列表。原生工具的 `null` 表示恢复继承，与省略、空数组分别处理。

完整保存直接提交当前定义，不先查询或叠加固定容量准入。文件、stdin、内联 JSON 和合并后的完整请求使用相同内容规则；来源身份、字段结构、当前版本和实际权限仍须有效。启停直接提交 ID、明确版本和状态。旧 Runtime 的拒绝保留原含义，不能由 CLI 自动换目标或重发。

临时文本使用 `agent ephemeral generate <agentId> --message-file <UTF-8文件>`，不建立 Session、工具或历史。默认沿本次调用与 Runtime、模型生命周期等待；显式 --timeout 仍限制本次等待，中断或未知回执不自动再生成。

## 定义文件交换
```text
agent definition export <agentId> --out <新文件.json>
agent definition import --file <定义文件.json>
agent definition import --file <定义文件.json> --agent-id <已有ID> --expected-revision <读到的版本>
```

文件与页面的 `xrain-workforce-agent-definition`、`version: 1` 格式相同。[完整合成样本](examples/definition-file-v1.json)包含模型、直接目录、继承工具、业务工具、推荐问题、业务操作、侧栏及录入字段；实际目录和业务引用须换成目标环境提供的值。它不是 `update` 的字段补丁，也不是 Runtime schema 3 存储文件。

导出排他创建文件，保留已有文件。导入支持 `--file -`，无需强制预览；不指定 ID 时创建停用定义，提交前输出生成 ID。指定已有 ID 时要求明确版本，保留目标启用状态；不会修改订阅、应用选用或员工关系。文件记录的启用状态不直接应用。

直接目录在保存时由 Runtime 核验。登记目录只有 ID、路径及工作方式在目标环境匹配时重新绑定，否则保留目标目录并报告警告。文件未提供目录且目标已启用时保留原目录；停用目标可以清除目录。文件中的 `nativeTools: null` 按当前接口恢复工具继承。格式或保存校验失败不覆盖原定义，结果未知仍按原 ID 回读。

## 工作区与工具
```text
agent tool native --workspace-id <工作区ID> --preset <工作方式>
agent tool native --workspace-path <已有目录> --preset <工作方式>
agent tool business
agent workspace browse --values-json <目录查询.json>
agent workspace create --values-json <目录创建.json>
agent workspace register --values-json <工作区登记.json>
```

目录查询 JSON 为 `{"path":"<Runtime机器上的目录>"}`；创建为 `{"parent":"<已有父目录>","name":"<目录名>"}`；登记为 `{"path":"<已有目录>","name":"<显示名称>","agentPresets":["<可用工作方式>"]}`。目录和工作区写入需要用户明确要求及对应管理权；结果未知先检查原位置和登记，避免重复创建。

### MCP 服务与工具授权

个人连接先用 `agent directory` 查看有使用权的智能体及其 `mcpAccounts`。将所选服务的 `id`、`revision` 放入 JSON，运行 `agent mcp authorize --agent-id <智能体ID> --file <文件>`，使用返回的授权链接登录。若仍在准备或需查看结果，用相同参数运行 `agent mcp authorization`，可在文件中附上本次 `attemptId`。应用内操作始终携带同一个 `--application-id`。个人授权只绑定当前用户，不授予服务管理权限。状态中的 `phase` 表示本次操作进度，`authorized` 表示本人有可用的本地授权记录。用 `agent mcp cancel` 携带本次 `attemptId` 取消正在进行的操作。用 `agent mcp signout` 断开本人在本租户对该服务的授权，所有使用该服务的智能体都会受到影响。两条命令沿用相同的智能体、应用和文件参数。

先用 `agent mcp list` 读取服务和版本。管理员用 `agent mcp save --file` 提交形如 `{"id":"erp","config":{"url":"http://localhost:3000/mcp"}}` 的文件。内部服务用 `{"id":"erp","config":{"transport":"workforce","serviceId":"erp"}}` 选择宿主已提供的服务，沿用当前登录用户与应用权限，不填写地址、凭据或 OAuth。第三方服务按需授权。本地进程使用 `command` 和 `args`。仅配置可信程序。替换连接前先从所有定义解除引用，替换后重新测试并选用工具。修改时提供原 `revision` 和完整连接配置。凭据只放在受保护的连接文件中，不进入定义。

对已有服务使用 `agent mcp probe|enable|disable|restart|delete|authorize|authorization --file`，文件包含 `id`、当前 `revision`。OAuth 服务先授权，再读取授权状态和测试连接。使用 `agent tool set` 在智能体当前版本上提交 `{"mcpServers":[{"serverId":"erp","tools":["mcp__erp__lookup"],"resources":false}]}`。工具名取自探测结果。省略清单保留原选择，空数组清除授权。用 `agent tool show` 核对回读。

## 个人订阅与审批
```text
agent policy list
agent policy set <agentId> --visibility public
agent policy set <agentId> --visibility private
agent subscribe <agentId>
agent unsubscribe <agentId>
agent subscription list
agent subscription decide <申请ID> --decision approved
agent subscription decide <申请ID> --decision rejected
agent subscription decide <申请ID> --decision revoked
```

订阅以当前登录人为主体；私有申请可能返回 pending，不能当成已批准。审批需要对应权限和明确操作；取消只影响个人订阅，保留历史和应用选用。结果未知先查询资格或申请，不重复提交。

## 应用选用
```text
agent application list
agent application show <应用ID>
agent application set <应用ID> --values-json <完整选用.json>
```

读取后根据明确要求构造完整集合，例如 `{"bindings":[{"agentId":"<已有ID>"}],"defaultAgentId":"<已有ID>"}`。`set` 替换该应用的全部选用和默认项，不是追加；先保留仍需要的绑定。平台执行实际权限检查，结果未知先按原应用 ID 回读。
