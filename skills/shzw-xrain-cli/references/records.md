# 记录集合、共享与文件导出

先核对当前服务器、租户及实际身份，再从元数据取得真实对象与字段。以下命令仍由服务端执行对象、记录及字段权限检查。

## 查询与集合写入

```text
data capabilities
data query-batch --request-json <跨对象查询.json>
data count <entity> --request-json <查询.json>
data distinct <entity> --request-json <查询.json>
data export <entity> --request-json <查询.json>
data single <entity> --request-json <查询.json>
data single-or-default <entity> --request-json <查询.json>
data first <entity> --request-json <查询.json>
data first-or-default <entity> --request-json <查询.json>
data batch-create <entity> --request-json <集合.json>
data batch-update <entity> --request-json <集合.json>
data batch-delete <entity> --request-json <集合.json>
```

这些 `--request-json` 参数接受文件或 `-`，`--file` 是别名。查询文件使用完整查询对象，如 `{"page":1,"pageSize":25,"fields":["name"],"includeTotalCount":true}`；过滤、排序和聚合与 `data query --query-json` 相同。`export` 返回记录 JSON，下载 XLSX 使用下方 `export-file`。

跨对象查询为 `{"queries":[{"entityCode":"<对象>","query":{"page":1,"pageSize":25}}]}`，提供非空的完整查询集合。CLI 调用平台批量查询接口，按输入顺序取得 `results`，不另设查询项数门槛；接口返回失败时直接报告错误。每个对象保留原权限、分页和查询结果，不跨租户拼接。

集合创建为 `{"records":[{"values":{"name":"<值>"}}],"allOrNone":true}`；更新为 `{"records":[{"recordId":"<ID>","values":{"status":"<新值>"},"expectedValues":{"status":"<原值>"}}],"allOrNone":true}`；删除为 `{"recordIds":["<ID>"],"allOrNone":true}`。

集合命令只发送一次原生集合请求。`allOrNone` 沿用平台规则，省略时使用服务端默认值；不要把 CLI `batch` 当成集合事务。选择 `false` 时，逐条结果可能部分成功；CLI 对已返回的失败项以 `collection_failed` 退出，并在 `error.details.result` 中保留原提交状态及全部逐条结果。先检查已完成项，不整批重放。

原子创建和更新返回与输入对应的记录数组，原子删除返回空回执。逐条结果必须包含每个原输入的 index、success、errors 及成功项的原 recordId，并以 commitState=committed 确认提交。空回执、缺项、重复或错位索引、错误记录 ID，以及 pending 等未确认提交的结果，均为 `outcome_unknown`；原回执保留在 error.details.result，CLI 停止 batch，不再次写入。先用同一身份查询原对象和已知记录，再决定下一步。

`single` 与 `first` 的无记录或多记录结果由原查询规则判断；不会用另一端点重查。服务不支持某接口或拒绝权限时，保留其错误。

## 字段、历史与所有者

```text
data field-options <entity> <field> --page 1 --page-size 25 --search <搜索>
data original-values <entity> <recordId> --fields name,status
data history <entity> <recordId> --page 1 --page-size 25
data owner-transfer <entity> <recordId> --request-json <所有者.json>
```

所有者请求为 `{"ownerId":"<目标用户ID>"}`。CLI 不把 Owner 转移改写成通用字段更新，也不添加服务未声明的并发字段。原值与历史仅返回当前主体获准读取的内容。

## 共享

```text
data share list <entity> <recordId>
data share recipients <entity> <recordId> --search <搜索>
data share capability <entity> <recordId>
data share eligibility <entity> <recordId> --user-id <用户ID>
data share grant <entity> <recordId> --request-json <共享.json>
data share update <entity> <recordId> <shareId> --request-json <共享.json>
data share revoke <entity> <recordId> <shareId>
```

共享请求为 `{"userId":"<用户ID>","readable":true,"updateable":false,"deleteable":false}`。先读能力及可选成员，再按用户明确要求授予或修改。暂停、共享原因及可授予范围由平台持有；命令不自动选择接收人或扩大权限。list、recipients 支持分页，recipients 支持 search。

## 文件导出

```text
data export-capabilities <entity>
data export-file <entity> --request-json <导出.json> --out <新文件.xlsx>
```

导出请求为 `{"query":{"page":1,"pageSize":25,"fields":["name"]},"exportPurpose":"roundTrip"}`，可按服务合同补充 `options` 和 `selectedRecordIds`。应用限制存在时，带同一 `--application <应用ID>`。服务端决定哪些记录、字段、工作表及导出用途可用。

标准模板的 `--options-json` 和维护导出的 `--request-json` 均可在顶层指定 `"columnPresentation":{"order":["warehouse","sku"],"fields":{"quantity":{"label":"数量（件）","highlight":true,"comment":"按件填报"}}}`。列序、名称、强调和备注可独立省略。列序只排列获权业务列，未列出的列顺序追加。普通展示导出忽略该配置。`data import check` 可复用模板选项文件，CLI 会在检查上传选项大小和提交前移除顶层展示配置。

CLI 读取服务声明的文件限额，校验响应类型、编码、大小和完整长度，流式保存到新文件。已有目标及下载中断时不覆盖原文件，不保留未完成目标。权限拒绝不会回退到通用记录查询拼文件。

## 文件回导流程与填写规则

先分清文件用途。标准模板按下载选项填写，维护导出使用 `exportPurpose=roundTrip`，回导时用 `filePurpose=recordMaintenance`。`display` 文件仅供查看。`data import check` 的 `--options-json` 传生成文件时的选项对象，例如 `{"uniqueField":"Id","filePurpose":"recordMaintenance","blankPolicy":"preserve"}`，不传整个导出请求。保留下载时的应用、选定匹配字段、空白策略和编排设置。

```mermaid
flowchart TD
    A{"维护导出的字段值恰为 __CLEAR__？"} -->|是| Z["停止生成，按提示核对记录和字段<br/>可用展示导出查看原文"]
    A -->|否或下载空模板| B{"检查文件设置、权限、单元格类型<br/>和第二行字段标识"}
    B -->|不一致或无权| X["提示原因，修正后重新检查"]
    B -->|通过| C{"逐行读取"}
    C -->|整行空白或移除| S["跳过，不删除"]
    C -->|有内容| D{"检查记录 ID、匹配值和删除列"}
    D -->|误填清空标记或删除值无效| X
    D -->|删除为是| E{"仅按匹配键查找"}
    E -->|没有匹配值| X
    E -->|记录不存在| S
    E -->|找到| J["检查删除权限和引用"]
    D -->|删除为空或否| F{"按选定字段匹配"}
    F -->|ID 为空或唯一业务键未命中| G["新增，留空按新增规则处理"]
    F -->|已填 ID 不存在、业务键为空或身份冲突| X
    F -->|命中| H{"更新或按权限恢复<br/>逐个处理可写业务字段"}
    H -->|缺列| P["保留当前值"]
    H -->|空白| I{"文件的空白策略"}
    I -->|默认保留| P
    I -->|清空| Q["清空"]
    H -->|"整格精确填写 __CLEAR__"| Q
    H -->|有值，含 0 和否| R["按类型写入"]
    P --> V["检查权限、类型、必填及业务规则"]
    Q --> V
    R --> V
    G --> V
    V --> K{"检查通过？"}
    J --> K
    K -->|否| X
    K -->|是| N["预览新增、修改、恢复、清空与删除<br/>核对后确认执行"]
    N --> O{"后台执行时有未确认的清空项？"}
    O -->|有| X
    O -->|无| L["提交当前批次"]
```

保留工作表和前两行表头，第 3 行起填写。第二行字段标识决定写入位置，首行中文名、颜色和批注只帮助填写。至少保留匹配列和末列 `__delete`。更新时，删掉非匹配业务列不会清空数据。

- 按 ID 匹配时，新记录的 ID 留空。用唯一业务键时必须填值，没找到时可新增。修改业务键用 ID 定位。两行匹配同一记录会报错。
- 更新时，空白和只含空格的单元格统一按文件策略处理。`preserve` 默认保留当前值，`clear` 清空。新增时留空使用默认值并检查必填。`0` 和“否”都是有效值。
- 清空一个可选字段可精确填写 `__CLEAR__`。记录 ID、选定的匹配字段和删除列禁止使用该标记。必填字段不能清空。`__CLEAR__` 是保留指令，不能作为普通文字导入。其他文字原样填写，`\`、`\__CLEAR__` 和 `\\nas\east` 都保留原文。不要增删反斜杠。已有字段值恰为该指令时，维护文件无法生成，可用展示导出查看原文。
- 普通是非字段和删除列均接受是/否、Yes/No、true/false、1/0，忽略英文大小写及首尾空格。删除列为真才按键删除，留空或为假走普通新增或更新。移除行不会删记录。
- 数据库空值导出为空白。导出后别人补了备注，默认回导空白会保留新备注，清空策略会清掉它。文件中的非空旧值仍可能覆盖新值。只改部分字段时，可移除其他非匹配业务列。
- Excel 错误单元格会阻止导入，请修正后重新检查。普通文本 `#N/A` 会原样保留。旧格式文件需要重新下载。
- `data import check` 只检查。用 `rows`、`issues` 及 `summary.clearedFields` 核对新增、更新、恢复、清空和删除。多选字段由有选项变为空数组也计入清空。错误按来源行、字段和原因修正。确认授权和计划修订后再 `confirm`。后台只会清空本次确认过的记录和字段。若执行时需要清空其他字段，当前批次暂停且不写入，已提交批次保留。重新检查剩余资料并确认新计划。剩余文件保留原始输入，含主动清空标记。
- 失败先看 `error.code`、`serverCode`、`hint` 和 `details.job`。`invalid` 按 `problem` 或 `issues` 定位原行和字段，修正后重新检查。暂停或过期时用 `show` 核对 `canContinue`、`canRecheck` 和最新 `planRevision`，仅按可用操作处理。超时或断线先用原 `jobId` 查询 `show`，只有请求编号时用 `list --request-id`，不要直接重复上传或确认。

例如，原数量 12、启用为是、备注为“已复核”。将数量改为 15，启用留空，备注填 `__CLEAR__`，删除留空。默认策略只改数量并清空备注，`clear` 还会清空可空的启用字段。

## 结果未知

单条更新、删除、未带键创建、集合与共享写入遇到网络中断、超时或不可用回执时，返回 `outcome_unknown`，保留 profile、服务器、租户、对象及原记录等安全上下文，并提供 `readback` 参数数组。不会自动重试或增加未声明的幂等字段。

按原主体和目标回读。当前值匹配只能证明当前状态，不能证明本次请求成功；无键创建也不能仅凭同名记录确认。带键创建继续使用 `data creation-result`。批量脚本先检查前面已完成的结果及失败项，再决定后续动作。
