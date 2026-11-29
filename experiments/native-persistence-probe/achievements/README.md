# 玩家入场成就查询实验

在带已登记普通成就的实验 GIL 副本中，新建玩家节点图 `_GSTS_STH_AchievementEntry`。玩家实体创建时，图查询绑定的成就并打印 `STH_ACH_ENTRY <key> <serial> COMPLETE` 或 `INCOMPLETE`。调用国服 7.2 已验证的成就序号绑定工具，在写入后核对原生查询节点、玩家挂载和成就域字节。[早期成就探针和控制组](https://github.com/FurinyaDev/Slay-the-Heavens-Fork-A/tree/985346b545beba4a65e50c8b36aa6f858bc8b2eb/experiments/native-persistence-probe/achievements)

将 `binding.json` 指向已有的独立实验 GIL。使用 `scene_inspect_achievements` 回执中的源 SHA-256、内嵌关卡 ID 和实际普通成就序号。相对 `mapPath` 按绑定文件所在目录解析。

```json
{
  "mapPath": "./registered-experiment.gil",
  "sourceSha256": "<64 位小写十六进制 SHA-256>",
  "levelIdentity": "<GIL 内嵌关卡 ID>",
  "key": "sth.exp.first-registered",
  "serial": 2
}
```

```sh
node experiments/native-persistence-probe/achievements/entry-query.mjs <built-MCP-root> <new-output-directory> <binding.json>
```

使用已安装依赖并完成 `npm run build:core` 的 [千星 MCP 固定版本](https://github.com/FurinyaWorks/genshin-miliastra-mcp/commit/0f357ec35d79260766704b0294abe49086de0798)。工具子进程强制关闭正式存档写入。新输出目录放在官方存档目录之外，父目录须已存在。`entry-query-receipt.json` 记录副本路径、哈希和静态读回，官方导入与运行状态初始均为 `not_run`。

将环境变量 `STH_ACHIEVEMENT_ENTRY_MCP_ROOT` 设为同一工具安装目录，执行真实 stdio 离线回归。

```sh
node --test experiments/native-persistence-probe/achievements/entry-query.test.mjs
```
