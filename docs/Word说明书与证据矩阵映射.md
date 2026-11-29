# Word 说明书与证据矩阵映射

> 对应文档：`docs/软著申请材料/01_软件说明书（操作手册）.docx`（2026-11-29 16:25:28 更新）。
> 证据来源：`docs/机制—代码—数据库—测试证据矩阵.md`、`docs/Review 问题及修订记录.md`、`docs/M2-16 并发验证报告.md`。
> 说明：本映射只用于复核说明书内容与证据矩阵的对应关系，不代表任何风险已关闭或软著材料已冻结。

---

## 一、章节映射

| Word 章节 | 主要内容 | 证据矩阵条目 | 状态 |
|---|---|---|---|
| 1.2.1 双通道鉴权架构（HS256 JWT + 数据库吊销登记） | JWT + 数据库吊销混合模式、令牌结构、认证流程 | M1-EV-01～M1-EV-12 | PASS_WITH_RISK |
| 1.4 核心机制说明 / 总体业务流程图 | 认证 → 预约 → 报告 → 批阅的业务关联 | M1-EV、M2-EV、M3-EV | 图示与正文一致 |
| 1.4.1 基于 JWT 的双通道隔离与令牌生命周期管理机制 | 六段结构：目标、输入、规则、数据结构、异常边界、代码与测试 | M1-EV-01～M1-EV-15；M1-TEST-01～08 | PASS_WITH_RISK |
| 1.4.2 两级时隙约束与互斥预约机制 | 六段结构：应用规则 + 数据库约束 | M2-EV-01～M2-EV-15；M2-TEST-A～E | PASS_WITH_RISK（限定五类场景） |
| 1.4.3 实验报告版本关联追踪与修订过程记录机制 | 六段结构：版本规则、并发、附件、授权、风险 | M3-EV-01～M3-EV-18；M3-TEST-01～22 | PASS_WITH_RISK |
| 1.4.4 机制、代码、数据库与测试证据对照表 | M1/M2/M3/M4 对照 | 全部机制证据 | 见下表 |
| 3.6 虚拟实验预约 | 操作步骤 + 参见 1.4.2 | M2-EV-01～M2-EV-15 | PASS_WITH_RISK |
| 3.7 实验报告 | 操作步骤 + 参见 1.4.3 | M3-EV-01～M3-EV-18 | PASS_WITH_RISK |
| 4.2 实验报告批阅 | 操作步骤 + 参见 1.4.3 | M3-EV-04、M3-EV-18 | PASS_WITH_RISK |

---

## 二、机制与证据明细

### 2.1 M1 JWT

| Word 表述 | 证据矩阵 | 测试/状态 |
|---|---|---|
| 签名比较使用 `hash_equals()`，仅签名比较为常量时间 | M1-EV-03 | CODE_REVIEW；PASS |
| JWT + 数据库吊销登记混合模式，不是完全无状态 | M1-EV-12 | CODE_REVIEW；PASS（按实际描述） |
| 访问令牌可复用，刷新令牌一次性 | M1-EV-05、M1-EV-06 | M1-TEST-01～06；PASS |
| 重放只写日志，不连带吊销其他令牌/会话 | M1-EV-07、M1-EV-08 | M1-TEST-04/05/07/08；PASS |
| `revokeUserTokens()` 未接入控制器 | M1-EV-15、M1-RISK-04 | NOT_EXPOSED |
| `iss/aud` 写入但未校验 | M1-EV-14、M1-RISK-03 | OPEN（低） |
| `ApiAuth` fail-open / `AdminAuth` fail-closed | M1-EV-13、M1-RISK-02 | PASS_WITH_RISK |

### 2.2 M2 预约

| Word 表述 | 证据矩阵 | 测试/状态 |
|---|---|---|
| `PAST → OUT_OF_WINDOW → FULL → SELF_CONFLICT` | M2-EV-02～M2-EV-05 | M2-TEST-A～C；PASS |
| 事务 + 实验室行锁 + 生成列 + 唯一索引 | M2-EV-06～M2-EV-11 | M2-TEST-A～C；PASS |
| 取消后生成列为 NULL、时隙回流 | M2-EV-12 | M2-TEST-D；PASS |
| 审核只复核容量，不重校验时间窗口 | M2-EV-14、M2-RISK-01 | OPEN |
| 预约/审核锁顺序不同 | M2-RISK-02 | OPEN（未触发） |
| 预约与取消并发可能保守 FULL | M2-RISK-03 | OPEN（保守拒绝） |

### 2.3 M3 报告

| Word 表述 | 证据矩阵 | 测试/状态 |
|---|---|---|
| 首次保存创建 v1，草稿提交复用 v1 | M3-EV-01、M3-EV-02 | M3-TEST-01/02；PASS |
| 退回意见锚定当前版本 | M3-EV-04 | M3-TEST-03/04；PASS |
| 重交创建新版本，`parent_version_id` 指向被退回版本 | M3-EV-05 | M3-TEST-05/08；PASS |
| `version_count` 本次实际 2，原断言允许 2 或 3，断言有效性 PARTIAL | M3-EV-07 | PASS_WITH_RISK |
| 唯一索引结构存在；本次未产生重复版本；唯一索引冲突运行时分支未触发 | M3-EV-08 | M3-TEST-05、M3-TEST-06；冲突分支 NOT_TRIGGERED；控制有效性 NOT_EXERCISED / PASS_WITH_RISK |
| 附件按 `version_id` 隔离 | M3-EV-10 | M3-TEST-13/14；PASS |
| 学生/教师/管理员访问授权 | M3-EV-12～M3-EV-14 | M3-TEST-15～18；PASS |
| 附件静态路径未鉴权，HTTP 200 | M3-EV-15、M3-RISK-01 | 测试 PASS / 控制 FAIL；OPEN（高） |
| 已批阅报告 API 仍可创建新版本 | M3-EV-17、M3-RISK-02 | OPEN |
| 并发重交唯一索引冲突分支未触发 | M3-EV-08、M3-RISK-03；M3-TEST-05、M3-TEST-06 | NOT_TRIGGERED |
| 模板字段校验 | M3-EV-16 | 前期 M3 模板测试；PASS |

---

## 三、M4 边界

| Word 表述 | 证据矩阵/规划 | 状态 |
|---|---|---|
| M4 三维仿真仅后续规划 | M4-PLAN；`docs/M4 三维仿真实验模块规划.md` | PLANNED / NOT_STARTED |
| 不纳入 V1.0 已实现功能、源代码鉴别材料或完成声明 | M4 文档第九节；证据矩阵第七节 | 保持 |
| Three.js 为唯一三维渲染库，使用 WebGLRenderer，不直接开发 WebGL 底层 | M4 文档第三节 | 规划，不是已实现 |

---

## 四、未关闭风险（Word 中如实披露）

| 风险 | Word 位置 | 状态 |
|---|---|---|
| M3-RISK-01 附件静态路径未鉴权 | 1.4.3（5）、1.4.4 | OPEN（高） |
| M3-RISK-02 已批阅报告 API 可再次创建新版本 | 1.4.3（3）（5）、1.4.4 | OPEN |
| M3-RISK-03 唯一索引冲突分支未触发 | 1.4.3（5） | NOT_TRIGGERED |
| M2-RISK-01 审核不重校验时间窗口 | 1.4.2（5） | OPEN |
| M2-RISK-02 预约/审核锁顺序不同 | 1.4.2（5） | OPEN（未触发） |
| M2-RISK-03 预约与取消并发保守 FULL | 1.4.2（5） | OPEN（保守拒绝） |
| M1-RISK-01 重放无令牌族失效 | 1.4.1（5） | OPEN |
| M1-RISK-02 `ApiAuth` fail-open | 1.4.1（5） | OPEN（权衡） |
| M1-RISK-03 `iss/aud` 未校验 | 1.4.1（5） | OPEN（低） |
| M1-RISK-04 `revokeUserTokens()` 未接入 | 1.4.1（3） | NOT_EXPOSED |

> 以上风险均未因 Word 更新而关闭；软著材料仍为 NOT_READY。

---

## 五、本轮 Word 修订与 DOCX 核验

| 项 | 修订结果 |
|---|---|
| 1.2 鉴权口径 | 改为“自研 HS256 JWT 与数据库吊销登记相结合的混合鉴权机制”，消除“无状态鉴权”矛盾 |
| 1.2 技术架构表 | 后端行改为“RESTful API，双通道 JWT + 数据库吊销登记” |
| 1.3 开发环境 | 改为“Node.js 20.19+ 或 22.12+（实测 Node.js 22）；Vite 8；Composer” |
| 2.1 环境准备 | 同步为“安装 Node.js 20.19+ 或 22.12+，以及 pnpm（或 npm）” |
| 1.4.3（6） | 改为“22 项测试均已执行，结果按测试项记录”；明确 M3-TEST-19 执行 PASS、控制 FAIL、M3-RISK-01 OPEN（高）；M3-EV-08 NOT_TRIGGERED / NOT_EXERCISED |
| 1.4.1（5）M1 风险口径 | 改为“上述风险均未关闭；M1-RISK-01～03 为 OPEN，M1-RISK-04 为 NOT_EXPOSED（后台强制下线入口未提供）” |
| 1.4.4 M1 行 | 明确 M1-RISK-01/02/03 OPEN；M1-RISK-04 NOT_EXPOSED（后台强制下线入口未提供） |
| 1.4.4 M3 行 | 明确 M3-RISK-01/02 OPEN；M3-RISK-03 NOT_TRIGGERED；M3-EV-07 PARTIAL；M3-EV-08 NOT_EXERCISED |
| 1.5 默认账号 | 增加“仅供本地演示和功能验收；正式部署前修改默认密码”的提示 |

DOCX 重复检查：

- `系统采用前后端分离架构`、`1.4.1`～`1.4.4`、`一、`～`六、` 均各出现 1 次；
- 平台名称出现 2 次，分别位于封面标题和 1.1 软件简介引用，不是全文重复；
- 结论：DOCX 没有两套完整正文。

DOCX 核验：

- 更新时间：2026-11-29 16:25:28；
- 大小：7,148,541 bytes；
- 页数：36 页；
- 内嵌图片：43 张（含总体业务流程图）；
- 视觉验收：未做独立视觉核验，等待 Reviewer；
- 无“双通道 JWT 鉴权”“Node.js 14”“22 项执行通过”“M3-RISK-01/02/03 开放”等旧表述残留。

