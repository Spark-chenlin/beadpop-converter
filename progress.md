# 进度日志

## 2026-07-16 阶段 0：工程重构

- [x] 拆分 index.html（2921 行）→ `css/main.css` + `js/` 下 12 个 ES modules（sed 按行切片，保证零转写误差）
- [x] Bug 修复：
  - 背景下拉重复"白色"选项 → 删除
  - 行列号 `rgba(255,255,255,.3)` 浅底不可见 → 改深色 `rgba(31,29,26,.55)`
  - `paintCell` 每格重建图例 → 改为笔画结束（mouseup）更新一次
  - 撤销历史全量对象快照 → 改存色号字符串矩阵，经 `PALETTE_BY_CODE` 还原
  - `findNearestColor` 无缓存 → Map 记忆化，色系筛选变更时 `clearMatchCache()`
  - `importJSON` 无校验 → 校验 version/尺寸/网格结构后才写 state
  - 双指缩放无锚点 → 以捏合中点为锚缩放 + 双指平移 + 抬指后重新锚定单指平移
- [x] `.claude/launch.json`（python http.server 8321）
- [x] CLAUDE.md 更新（运行方式、模块架构）
- [x] 全流程回归验证：无头 Chrome 功能测试 **12/12 PASS**（图片加载→转换 29×22→图例/计数→擦除→撤销→重做→引导高亮→抖动路径），另修一处切片引入的问题（editor.js 漏导入 ctx）
- [x] 截图目检：主页与转换后界面渲染正常，行列号深色可见（bug 2 修复确认），四象限测试图正确匹配到 S10/S60/S40/S01
- [x] 验证工具沉淀：`tools/build_test_page.py` 重新生成自测页 test-run.html（已 gitignore），无头 Chrome 跑完 `<title>` 为 TESTS-PASS 即通过
- [x] git 提交

### 备注
- `showColorPicker()`（editor.js）疑似无调用方（旧交互遗留），阶段 0 不动，阶段 2 编辑器改造时确认删除。
- 运行方式变更：需要 http 服务，file:// 直开不再可用。

## 2026-07-16 阶段 1：色板重建（大部分完成）

- [x] `tools/build_palettes.py`：拉取 beadcolors mard.csv/artkal_s.csv + Zippland 五品牌映射，交叉验证 290/291 hex 一致，HLS 算法归类色系，生成 `js/palettes.js`（6 个品牌色板）
- [x] `palette.js` 重写：`setBrand()` 品牌切换（live bindings，全模块自动生效）、localStorage 持久化、切换即清匹配缓存
- [x] UI：左栏新增"拼豆品牌"下拉；色系筛选 chips 改为随品牌重建（`renderColorFilter`）
- [x] 项目 JSON version 2（+brand 字段），importJSON 跨品牌自动切换（beadpop:brand-changed 事件同步 UI），v1 友好拒绝
- [x] 图例：色名=色号时不再重复显示两行
- [x] 验证：无头 Chrome 16/16 PASS + 截图目检（咪小窝数字色号/色系分组正确）
- [ ] 待做：自定义色板"我有的颜色"（覆盖套装筛选需求；套装成员无机器可读数据源）
- 注意：色号与实物的最终校准需拿真实色卡抽查（屏幕色仅供参考）

### 阶段 1 收尾（同日）
- [x] "我的色库"弹窗（js/mypalette.js）：291 色网格勾选、全选/清空、按品牌 localStorage 持久化、按钮实时显示所选数量
- [x] findNearestColor 增加 owned 过滤；convertImage 对"可用颜色为空"保护
- [x] 验证：无头 Chrome 18/18 PASS（新增：色库限 2 色后生成只含该 2 色；全部筛空时生成被拦截）+ 弹窗截图目检
- 阶段 1 完成，已推送部署。下一步：阶段 2（实时预览 / 限 N 色 / 抠图 / 抖动强度 / 描边）

## 2026-07-16 阶段 2：转换质量与实时预览（完成）

- [x] 实时预览管线：`scheduleConvert()` 250ms debounce，接入全部参数控件；convertImage 尺寸不变时保持视图、重置历史后存快照
- [x] 新控件：抖动强度滑杆（勾选抖动后显示）、颜色上限下拉、背景去除+容差、描边下拉
- [x] engine.js：ditherGrid 支持强度系数与 serpentine 扫描、可注入匹配器
- [x] convert.js：buildMatcher（top-N 限色）、removeBackground（四角泛洪）、applyOutline（外描边）
- [x] 死代码清理：showColorPicker 移除
- [x] 验证：无头 Chrome 22/22 PASS + 截图目检；已推送部署
- 决策记录：Web Worker 暂缓（当前规模毫秒级，阶段 3 大尺寸再评估）；抠图用四角自动识别而非点选（点选待编辑器改造）

## 2026-07-16 阶段 3 部分：自动保存（完成）

- [x] js/autosave.js：saveHistory 触发 debounce 800ms 存 localStorage（brand+尺寸+网格码+调整参数）；init 时 tryRestore 恢复并提示；结构校验后才写 state
- [x] 验证：无头 Chrome 23/23 PASS（含保存→清空→恢复断言）
- 决策：用 localStorage 单槽位替代 IndexedDB（数据量 ~120KB，够用且简单）；多项目列表留在阶段 3 剩余部分
- 阶段 3 剩余：底板规格设置（50×50 默认）+ 分板视图 + 尺寸上限 400 + 渲染性能

## 2026-07-17 阶段 3 收尾：底板系统 + 大尺寸（完成）

- [x] "珠子与底板"设置（boardSpec）：2.6-50 默认 / 2.6-25 / 5-29；getBoardSpec() 进 state.js
- [x] 材料汇总与 PNG 导出图例改按规格计算（修正 2.6mm 底板数按 29×29 算错的问题）
- [x] render() 增加底板分界线叠加（showBoardLines 开关，默认开）
- [x] 自定义尺寸上限 400（clamp），300×300 实测流畅
- [x] 验证：无头 Chrome 26/26 PASS + 截图目检
- 决策：多项目列表降级可选；单板聚焦并入阶段 5 分板导出
- 下一步：阶段 4 执行伴侣（格子打勾/连续段计数/防熄屏）

## 2026-07-17 阶段 4：执行伴侣（完成）

- [x] guide.js 重写：getColorOrder（数量/明度排序）、markCurrentDone、toggleCellDone、rowSegments 连续段、updateDonePct、Wake Lock
- [x] state.doneCells（索引集合）；render 已完成格子淡化覆盖+跳过色号；editor 原地点击打勾；autosave 持久化 done；convert 尺寸变化才清进度（参数微调保留）
- [x] 步进条新增：标记当前完成按钮、颜色排序下拉（颜色模式显示）、已拼进度
- [x] 验证：无头 Chrome 32/32 PASS + 截图目检（8 行打勾=232 颗=36% 精确）
- 已知限制：打勾目前仅鼠标（touch tap 留给阶段 6 Pointer Events 统一）；done 淡化与步进变暗视觉区分度可再打磨
- 下一步：阶段 5 导出打印（PDF 分板图纸/黑白符号/购物清单）

### 阶段 4 修复：标记完成"看不出变化"（2026-07-17）
- 用户反馈点「标记当前完成」无反应。诊断（前后对比截图）：功能正常（步进条前进、已拼数字增加），但视觉几乎无变化
- 根因：done 蒙版画在 `globalAlpha=0.15`（步骤淡化）之内，已完成的非当前行叠双重淡化，与"未到达步骤"看起来一样；且米白 .72 太弱
- 修复：done 标记移到 `globalAlpha=1` 下，改深色蒙版 rgba(18,16,12,.66) + 亮绿对勾（zoom≥3），仅引导模式显示；「标记当前完成」加 toast 反馈（含新增颗数）
- 验证：对比截图确认三态分明（已完成✓ / 当前高亮 / 未到达淡化）；无头 Chrome 32/32 仍 PASS

## 2026-07-17 阶段 5：导出与打印（完成）

- [x] js/print.js：buildPrintView 构建打印 DOM（封面缩略图+材料+图例，每底板一页 canvas），printPattern 触发 window.print；坐标全局连续、每 10 格粗线、彩色/黑白符号两种模式、30 符号集
- [x] js/export.js：拆出 shoppingListCsv() 返回 CSV 字符串（可测），exportShoppingList 下载；含 BOM
- [x] index.html：工具栏加"购物清单""打印图纸"按钮 + 打印设置弹窗 + #printView 容器；css @media print 只显示 printView、@page A4、分板分页规则
- [x] 验证：无头 Chrome 37/37 PASS + 打印视图截图目检（58×44 分 3×2=6 板，坐标连续、粗线、符号 ●○■ 区分正确）
- 决策：不引 jsPDF，用浏览器打印→另存 PDF（零依赖）；PNG 按板分张降级（打印已覆盖）
- 已知未验证：A4 真机实打分页物理效果
- 剩余：阶段 6 手机端 + PWA + UI 打磨

## 2026-07-17 对抗式审查 + P1 修复（第 1、2 条）

审查发现 4 个"测试全绿但实际使用会踩"的 P1，用户要求先修第 1、2 条：
- **P1-1 手动编辑被实时预览冲掉 + 撤销被清**：新增 state.dirtyEdits，编辑动作（paintCell/floodFill/shape）置 true；scheduleConvert 遇 dirtyEdits 只提示不自动转（debounce 回调也复查，防 250ms 窗口内手绘被覆盖的竞态）；convertImage（显式生成）清 dirtyEdits
- **P1-2/3/4 统一存档模型**：新建 js/project.js（serializeProject/applyProject/isValidProject），autosave 和 export 都改用它。存档升 version 3，含全部生成参数+显示设置+色系筛选+色库+拼装进度；applyProject 完整恢复所有控件并先清 doneCells（消除跨项目串扰），手动保存不再丢进度。ui.js 加 setExcludedFamilies
- 验证：无头 Chrome 46/46 PASS（新增 9 项：手绘保留、显式生成清 dirty、5 项设置 round-trip、加载清 done、序列化含 done）+ applyProject 恢复截图目检（圆形/黑底/编号，ERR=none）
- 未修（用户暂缓）：P2-5/6/7/8、大图性能（headless 时钟虚拟化无法实测，需真机）、手机端

### 审查修复（P2 第 5–8 条，2026-07-17）
- P2-5：render 的色号跳过条件加 stepMode 限定——退出引导后已完成格子不再"既无蒙版又无色号"看似漏印
- P2-6：引导模式下点图例不再串进编辑模式，改为提示"退出引导后可编辑"（两模式互斥）
- P2-7：重新生成总是清空 doneCells（原只在尺寸变化时清，同尺寸重生成会留过时进度），非空时 toast 告知
- P2-8：描边色与目标黑/白偏差 >90 时提示"已改用最接近的 X"，不再静默回退
- 验证：无头 Chrome 50/50 PASS（含 4 项 P2 断言）

## 2026-07-25 阶段 6（前三项）：手机端 + PWA + SEO

- [x] **手机可编辑/可打勾**：editor.js 抽出共享手势函数（editStart/editMove/editEnd/cancelGesture），鼠标与触摸复用同一套编辑逻辑（未全量重构 Pointer Events，避免破坏已验证的桌面路径）。单指=画笔/平移，双指=捏合缩放（落第二指自动取消进行中的编辑），引导模式轻点=打勾、拖动不误触；touchcancel 一并处理
- [x] canvas 加 `touch-action: none`，防浏览器手势抢占
- [x] 移动端 UI：`(hover:none) and (pointer:coarse)` 下按钮≥40px、编辑工具 44px、表单 16px 字号（防 iOS 自动放大）、禁用无用的 hover tooltip；≤560px 再压缩工具栏与步进条
- [x] **修布局硬伤**：手机上画布原本排在设置面板之后，打开看不到自己的图案 → canvas 改 order:1 置顶；空状态提示改为"点这里上传图片"且可直接点击上传（原文案写"左侧"在手机上是错的）
- [x] 上传即出图：loadImage 后自动 convertImage（手机上生成按钮远在折叠之下；也符合实时预览的产品理念）
- [x] PWA：manifest.webmanifest + sw.js（预缓存 app shell、cache-first + 后台更新、离线导航回退）+ PIL 生成的拼豆网格图标（192/512/maskable/apple-touch/favicon）
- [x] SEO/分享：description、og:*、twitter:card、theme-color、apple-mobile-web-app-*
- [x] 验证：无头 Chrome 56/56 PASS，其中 6 项为**合成 TouchEvent 实测**（单指画格、拖动成笔画、轻点打勾、再点取消、拖动不打勾、双指缩放）；390×844 视口截图目检空状态与引导态
- ⚠️ **未验证**：Service Worker 注册与离线缓存（headless Chrome 对 SW 有限制，两种方式均超时）；真机手机全流程；A4 实打
- 剩余：阶段 6 最后一项 UI 整体打磨（frontend-design + ui-ux-pro-max）
