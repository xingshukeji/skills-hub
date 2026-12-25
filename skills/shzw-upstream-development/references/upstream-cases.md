# 从公开项目辨认技术取舍

以下以 [token 的公开账号](https://github.com/239573049)、署名文章和参与项目为例。Octopus 的迁移时间线追到 [697f1c18](https://github.com/AIDotNet/Octopus/commit/697f1c18)，2.0 发布文章另与预览期源码对读。日期按 2026 年 12 月的提交和文章记录。多人协作、合并和工具生成都可能出现在同一署名下。不要从作者栏推断谁手写了代码、谁理解了细节或团队一致同意了什么。

## 观察到的偏向

这段时期更偏向用 C# 和 .NET 承担跨端核心与工具链，让宿主、UI 和可选依赖可以单独演进。桌面端重视 NativeAOT 交付、持续并发时的渲染成本和可观测的交互。这个判断来自多项选择的交集，不能外推为所有服务都应 AOT、所有平台都应自研框架，或所有页面都要采用一种模式。

| 公开判例 | 可以学什么 | 适用边界 |
|---|---|---|
| Astra-Gate 同一提交里的 [Avalonia 宿主](https://github.com/239573049/Astra-Gate/blob/99a43be8ab/src/Astra.Desktop/Astra.Desktop.csproj)和 [AwAUI 宿主](https://github.com/239573049/Astra-Gate/blob/99a43be8ab/src/Astra.Desktop.AwA/Astra.Desktop.AwA.csproj)都引用 [Desktop.Core](https://github.com/239573049/Astra-Gate/blob/99a43be8ab/src/Astra.Desktop.Core/Astra.Desktop.Core.csproj) | 用两个真实调用方检验共享层的依赖方向 | 同时能引用核心并不能证明功能等价或两套宿主要永久维护 |
| [OpenSandbox](https://github.com/AIDotNet/OpenSandbox/blob/470b49ec43/AGENTS.md)分开协议、运行时和存储，[OpenDeepWiki](https://github.com/AIDotNet/OpenDeepWiki/blob/00e779ca1b/AGENTS.md)共享数据模型，各数据库维护迁移 | 协议稳定性、平台替换和数据迁移是不同的拆分理由 | 应用只用一种实现时，先证明拆工程能消除什么依赖 |
| [Octopus-Relay 的隧道端点](https://github.com/AIDotNet/Octopus-Relay/blob/ff098b3c32/src/Octopus.Relay/Relay/RelaySocket.cs)用封闭基类表达受控实现，[AwA.Code 的工程规范](https://github.com/AwAUI/AwA.Code/blob/5538e694db/AGENTS.md)明确约束反射和序列化 | 用类型限定可选分支，用发布方式约束库的使用 | 需要第三方扩展的接口不能直接照搬封闭层次。裁剪要求跟目标产物走 |

## Octopus 为什么能大范围换 UI

以下按依赖关系和提交时间重建。历史记录可以证明做过哪些防护，不能证明切换前每一项都通过，也不能把后来发表的数字当作当时已经拿到的决策证据。

| 时间 | 可核对的动作 | 对风险的影响 |
|---|---|---|
| 12 月 9 日 | [4be62d17](https://github.com/AIDotNet/Octopus/commit/4be62d17) 提取无界面 Runtime，Host 脱离桌面依赖，设置接口下沉 | 缩小 UI 替换面。提交说明了独立运行的目的，不能认定此时已决定换框架 |
| 12 月 14 至 16 日 | 作者介绍了[框架、组件和调试工具](https://www.cnblogs.com/token-ai/p/23962514)，在[智能体开发示例](https://www.cnblogs.com/token-ai/p/23984376)中先定义分配规则，再分别验证样式、交互和发布后的行为 | 替代栈已有可供程序检查的运行界面。小应用成功仍需在目标产品验证 |
| 12 月 18 日，先验证底座 | [平台抽象](https://github.com/AIDotNet/Octopus/commit/043586bd)隔离调度器等能力。[M0 探针报告](https://github.com/AIDotNet/Octopus/blob/1f189433/tools/awaui-poc/API_SURVEY.md)记录真实包的命名空间、显式注册、生成器、平台后端和 AOT 陷阱 | 同一组可核对的事实可供各模块复用。只认报告验证的版本与目标平台 |
| 同日，分批装配 | [新解决方案](https://github.com/AIDotNet/Octopus/commit/4a93f256)和[移动工程及测试](https://github.com/AIDotNet/Octopus/commit/118d87be)与旧工程并存。分支分别迁移终端、外壳、文件和设置等，再[接入真实运行时](https://github.com/AIDotNet/Octopus/commit/5a5bbd10) | 可以分别编译、比较和修补。临时页面有输出不等于实际业务已接通 |
| 同日，检查与接管 | [8e2433d8](https://github.com/AIDotNet/Octopus/commit/8e2433d8)加入历史行为回归、性能检查、CI 和单独的 AOT 校验脚本。随后 [24ae1075](https://github.com/AIDotNet/Octopus/commit/24ae1075) 让新实现接管原工程并保留程序集名 | 旧提交 [ca8256d3](https://github.com/AIDotNet/Octopus/tree/ca8256d3/src) 同时含新旧工程，对照时必须指明构建入口。切换提交提到的标签要核查可达性，不能据此承诺回滚 |
| 12 月 19 至 22 日 | [补充交互回归](https://github.com/AIDotNet/Octopus/blob/02d7beee/tests/Octopus.App.Tests/AuditParityRegressionTests.cs)，[补回定时任务、隧道、会话迁移和导出等路径](https://github.com/AIDotNet/Octopus/commit/91cf4b9c) | 迁移前的检查没有覆盖所有路径。若遇到同类任务，把这些入口提前加入旧版行为对照 |
| 12 月 24 日 | [ada413c3](https://github.com/AIDotNet/Octopus/commit/ada413c3) 再次大改 Mobile。其父版本 [affa1aca](https://github.com/AIDotNet/Octopus/blob/affa1aca/src/Octopus.Mobile/Octopus.Mobile.csproj) 已有 AwAUI 与 MVVM。文件页从组件字段和回调转向声明式页面与视图模型，工作区也有变化 | 第一次是宿主和框架替换，第二次是同框架内的职责调整。不能用一次重写的理由解释另一次，也不能把分文件的接口当成多个独立契约 |

### 检查具体防住了什么

在 `8e2433d8` 查三处证据，避免把脚本存在记成整套流程通过。

- [行为回归](https://github.com/AIDotNet/Octopus/blob/8e2433d8/tests/Octopus.App.AwAUI.Tests/ParityRegressionTests.cs)把旧问题带到新实现，例如远端会话不能误用本地文件动作、远程刷新不能掩盖本地未保存冲突。复用旧缺陷的触发条件和后果，允许控件结构变化。
- [性能检查](https://github.com/AIDotNet/Octopus/blob/8e2433d8/tests/Octopus.App.AwAUI.Tests/PerformanceGuardrailTests.cs)覆盖长时间线首帧、五路流式更新时的构建次数与帧耗时、切换标签时的控件复用。它们能阻止特定退化，无法证明真实设备的常驻内存和空闲功耗都达标。
- [迁移 CI](https://github.com/AIDotNet/Octopus/blob/8e2433d8/.github/workflows/awaui-ci.yml)列出本地化生成器、终端、桌面和移动四套测试。同提交另有 [AOT 发布检查](https://github.com/AIDotNet/Octopus/blob/8e2433d8/tools/check-awaui-aot.sh)。该工作流未调用后者，要另找目标平台发布记录。

### 从 Octopus 2.0 发布文章核对空闲成本

作者在 [Octopus 2.0 发布文章](https://mp.weixin.qq.com/s/PRpqk79mjj_WzYCxqyfCCw)中把原生编译、面板按需创建、减少后台重绘、历史与 Diff 后台计算、空闲进程挂起放在同一次迁移中讨论。文中的 61.1 MB 是一次 Windows 桌面宿主读数，智能体和 Node.js 另列。用它确定测量范围，不能据此推算整个进程组的长期占用或某一项改动的收益。

可用预览期提交 `ada199ef` 对读三个例子。它们只说明该提交已有的机制，正式包仍需[按制品核对](rewrite.md#发布制品对照)。

- [桌面工程](https://github.com/AIDotNet/Octopus/blob/ada199ef/src/Octopus.App/Octopus.App.csproj)默认开启 NativeAOT。追到交付脚本，核对是否被目标平台参数覆盖。
- [集中扫描](https://github.com/AIDotNet/Octopus/blob/ada199ef/src/Octopus.App/AgentGui/Live/AwAcpIdleReaper.cs)与[会话控制器](https://github.com/AIDotNet/Octopus/blob/ada199ef/src/Octopus.App/AgentGui/Live/AwAcpSessionController.cs)分工。后者检查可恢复性、保持运行设置、活动回合、排队输入和待审批项。挂起子进程、云主机休眠和删除持久数据各有独立条件。
- [性能回归](https://github.com/AIDotNet/Octopus/blob/ada199ef/tests/Octopus.App.Tests/PerformanceGuardrailTests.cs)检查历史批量更新、隐藏特效、图片缓存和关闭文件后的缓冲区释放。换到自己的宿主还要观察首次打开、持续输出时的输入延迟与多次重开后的占用。

### 为什么值得尝试，什么仍不足以放行

作者在 [12 月 21 日的对照文章](https://www.cnblogs.com/token-ai/p/24034511)中明确列举原生分发成本、并行窗口内存、空闲 CPU 和持续流式渲染压力。文章同时改变框架、渲染后端与热点实现。复用测量方法，重新建立目标设备的基线，避免把整体结果归功于单一变化。

从提交顺序推断，支持大改的条件包括可保留的无界面核心、能试跑的新宿主、分批集成与可对照的旧实现。实际替换边界可用 `git diff ca8256d3 24ae1075 -- src/Octopus.Core src/Octopus.Runtime src/Octopus.Remote.Client src/Octopus.Storage` 核查。这四个目录在该步没有改动，这项证据只覆盖接管提交。

反例更能指导下一次重写。[697f1c18](https://github.com/AIDotNet/Octopus/commit/697f1c18) 的说明指出移植后漏调了 `FollowPairedHosts`。直接测连接方法看不到这个问题。应从冷启动开始，在未手动打开电脑的条件下检查普通配对机可用，再验证云主机没有被唤醒、手动断开的主机没有擅自重连。每次都应同时证明应发生的动作发生了，应避免的动作没有发生。

同日还有[启动失败返还草稿、沿用设备默认值](https://github.com/AIDotNet/Octopus/commit/2c302043)和[远端删除失败保留会话视图](https://github.com/AIDotNet/Octopus/commit/346b0ae8)。可提炼为“界面提交结果要服从实际执行事实”。这些修复不证明问题全部由迁移引起。

迁移到别的产品时，按[重写与切换](rewrite.md)确定本次能替换的范围。上面的目录、并行方式和先切换后补齐的次序都不构成其他项目的交付要求。
