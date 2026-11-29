---
id: TASK-116
title: 实施全游戏原生美术减负与分级画质
status: In Progress
assignee:
  - Furinya
created_date: '2026-11-29 03:47'
updated_date: '2026-11-29 04:23'
labels: []
dependencies: []
references:
  - docs/art/UI_RESOURCE_BUDGET.md
priority: medium
type: feature
ordinal: 226000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
## 情况
正式画面、交互及已完成资产需要保留，同时减少低价值控件和合法叠加峰值。

## 任务
按规约完成真实基线、三档原生卡面、公用组件、玩家画质设置和全游戏生命周期治理。

## 边界
沿用于正式 v2.2.0 与最新 Hotfix 的有效成果。既有用户界面、玩法、存档和版本接入计划继续为实施依据。

## 验收
按真实控件唯一身份核算，最后在同一候选验证有声 GIL、官方负载和真机。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 审计覆盖全部实际页面、子页、模板和合法叠加状态，保存资产来源及启用证据。
- [ ] #2 三档在原生实际生成和运行，保留卡牌四角、厚边、折尾、布局与交互；玩家可在原菜单选择画质。
- [ ] #3 全部档位及合法组合满足 5200／5000 活控件硬上限，记录现行与未来 75 张卡图配置。
- [ ] #4 保留 v2.2.0 和最新 Hotfix 的效果，通过正式 Full、Licenses、有声 GIL、官方容量和 PC／手机真实性能与回归。
- [ ] #5 给出完整资源账、独立复审、视觉证据、长期生产规约和 GO／NO-GO。
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
先冻结正式与热修基线并查实资源和 SDK 合同，再落各自独立实现，最后集成实际树并按同一候选验证。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
冻结源码 c363729e96375242494f46bb3cb17664f931700a 已通过 43 项 Node 定向、10 个 Lua Hotfix 回归、同种子三次 14 阶段离线 Host 和本地许可清单。实际挂载单卡 A237/B144/C96，独立资源台账、图证及制品身份见 docs/evidence/sth-visual-quality-20261129。正式放行保持 NO-GO，房间根 9,995 个原生定义及合法峰值待治理，未来插画完整配置和实体设备持续验收待完成。以 release 候选为基线的质量棘轮仍报 12 项。
<!-- SECTION:NOTES:END -->
