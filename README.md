# Vesper Frontier

Crystal Reach 是一个在浏览器运行的 Three.js 第一人称射击关卡。沿晶谷溪流穿过三段守卫区，在每台终端附近按住 E 稳定晶体。地形、生物、枪械、天空、材质、HUD 图形和声音均由代码生成。

## 晶谷实景

<table>
  <tr>
    <td width="33%" align="center"><a href="docs/gallery/valley-overlook.webp"><img src="docs/gallery/valley-overlook.webp" alt="从高处俯看穿过紫色菌林、通向远处尖塔的溪流" width="100%"></a><br><sub>晶谷河道</sub></td>
    <td width="33%" align="center"><a href="docs/gallery/mushroom-grove.webp"><img src="docs/gallery/mushroom-grove.webp" alt="一只背部带有发光斑点的生物站在伞菌和晶簇之间" width="100%"></a><br><sub>菌林生物</sub></td>
    <td width="33%" align="center"><a href="docs/gallery/hanging-springs.webp"><img src="docs/gallery/hanging-springs.webp" alt="数道瀑布沿层状岩壁落下，前景是发光的紫色伞菌" width="100%"></a><br><sub>悬崖飞瀑</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><a href="docs/gallery/rock-arch.webp"><img src="docs/gallery/rock-arch.webp" alt="地面视角穿过带有紫色晶脉的天然岩拱" width="100%"></a><br><sub>峡谷岩拱</sub></td>
    <td width="33%" align="center"><a href="docs/gallery/crystal-and-spire.webp"><img src="docs/gallery/crystal-and-spire.webp" alt="悬浮晶体、远处的环形尖塔与天空中的巨行星" width="100%"></a><br><sub>浮晶与尖塔</sub></td>
    <td width="33%" align="center"><a href="docs/gallery/pulse-strike.webp"><img src="docs/gallery/pulse-strike.webp" alt="枪口发出的青色心电波形脉冲击中守卫，枪身副屏显示剩余 11 发" width="100%"></a><br><sub>脉冲命中</sub></td>
  </tr>
</table>

截图取自[脉冲卡宾枪版本](https://github.com/YicongCao/no-man-sky-fps/tree/db463b9d8390f7a33522b9f332876ff5d34e9575)，点击图片可查看原图。

## 运行

需要 Node.js 22.12 或更高版本，以及支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址，点击 **Deploy** 开始。构建发布版可运行 `npm run build`，再用 `npm run preview` 预览。更换地址栏的 `?seed=71` 可以重排场景中的岩石、菌群和植被。三个任务锚点保持可达。

## 操作

| 输入 | 动作 |
| --- | --- |
| WASD、鼠标 | 移动、转向 |
| Shift、空格 | 向前冲刺、跳跃 |
| 左键、右键 | 射击、瞄准 |
| R | 换能量匣 |
| 按住 E | 清除当前守卫后，在终端 3 米内持续稳定 1.2 秒 |
| Esc | 暂停并释放鼠标 |

枪身副屏显示剩余弹数和 12 发弹匣容量。按住右键，通过镜内发光红准星瞄准；触屏可轻点瞄准按钮切换。每次扣动扳机，心电波形的电磁脉冲会从枪口连到命中点。连续射击会令武器过热，冷却后可再次开火。守卫发射能量弹前会亮起核心，横移或岩石掩体可以避开攻击。脱离伤害 4 秒后护盾开始恢复。

## 地图与渲染

- `src/terrain-mesh.js` 提供网格构建、实例放置和确定性随机数。岩拱、地层岩台、菌伞、珊瑚和晶簇由可重复组装的几何单元构成。
- `src/world.js` 依照河道、海拔、任务路径和种群中心布置实例，生成碰撞体。出生点、地标和关键通路有固定的构图与净空。
- `src/terrain-water.js` 合成多尺度水面法线、掠射角反光、岸边泡沫与瀑布。`src/sky.js` 将程序云层、带环行星烘焙为环境贴图。光影研究参照了 [Saltline 可运行源码](https://github.com/realcodebear/saltline-fable-5.2/blob/main/index.html)。
- `src/weapon.js` 独立渲染手持武器。回弹、滑块、弹仓、光学瞄具、弹量显示和双手随射击状态更新。
- `src/encounter.js` 管理守卫、弹道、热量、护盾和终端进度。`src/main.js` 管理输入、暂停、重开与渲染循环。
