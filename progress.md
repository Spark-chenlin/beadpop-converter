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
