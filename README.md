# Theory Quest · スコア・ステージ

**M36 测试版** · Max for Live MIDI 效果器 · 日语界面 · 六个关卡 · [代码 GPLv3](LICENSE)

跟着指挥员テンポ读谱、弹琴、打拍子。先从三个音的问答开始，接着练习和弦、音程和调性。每五连都会点亮夜空，连击越高，舞台上的灯光就越丰富。

[**下载游戏 · M36 ZIP**](https://github.com/yuyu28663-commits/Theory-Quest/releases/download/m36/Theory-Quest-M36.zip)　·　[有声演示](docs/gameplay.mp4)　·　[源代码 ZIP](https://github.com/yuyu28663-commits/Theory-Quest/archive/refs/heads/main.zip)　·　[日本語ガイド](START_HERE.md#日本語)

[![第 2 关演奏画面，35 连击。谱面位于中间，指挥员和舞台灯光分布在周围。](docs/stage.png)](docs/gameplay.mp4)

*上图来自独立 Max 的脚本演奏。视频来自浏览器模式，保留游戏伴奏和判定音。*

## 在 Ableton Live 里演奏

1. 解压游戏包或完整源码包。保留 `TheoryQuest_Stage.amxd`、`tq_core.js`、`tq_device.js` 和 `stage/` 的相对位置。单独下载设备会缺少角色、舞台和脚本。
2. 在支持 Max for Live 的 Live 中新建一个测试工程。在 MIDI 轨上先放入 [TheoryQuest_Stage.amxd](TheoryQuest_Stage.amxd)，后面接一件乐器。选择 MIDI 键盘作为输入，确认按键能让乐器发声。
3. 点击设备上的「ステージを開く」，再点一下舞台开启判定音。选择关卡后，点「はじめる」从学习开始，或点「チャレンジだけ」直接挑战。
4. 节拍挑战跟随 Live 的速度与播放位置。开始播放后听预备拍，在音符到达判定线时弹奏。演奏音由后面的乐器发出，舞台单独播放判定音。

## 用电脑键盘试玩

在本地用 Chrome 打开 [stage/stage.html](stage/stage.html)，点击舞台启用声音。浏览器模式自带模拟时钟和伴奏，不需要启动 Live。

| 操作 | 按键 |
| --- | --- |
| 白键 C D E F G A B C | `A S D F G H J K` |
| 黑键 C♯ D♯ F♯ G♯ A♯ | `W E T Y U` |
| 切换模拟播放状态 | `P` |

## 关卡

| 关卡 | 练习内容 | Live 参考速度 |
| --- | --- | ---: |
| 01　ドミソ・マーチ | 用 Do、Mi、Sol 弹出问答乐句 | 104 BPM |
| 02　レとファの道 | 在相似乐句里分辨 Re 和 Fa | 108 BPM |
| 03　はじめての和音 | 在分解和弦与同时按键之间切换 | 100 BPM |
| 04　音程ラボ | 从基准音出发，在键盘上构建音程 | 96 BPM |
| 05　調とスケール | 练习调号、小音阶与关系调 | 自由答题 |
| 06　コード・ミックス | 综合练习四和弦、小节计算和音乐术语 | 108 BPM |

![六个关卡的选关菜单和テンポ](docs/menu.png)

## 开发与验证

使用 Node.js 22 或更高版本，无需安装 npm 包。在仓库根目录运行下列命令。第二条需要 Chrome，可用 `CHROME` 环境变量指定程序路径。

```sh
node --test tests/*.mjs
node tools/check_menu.mjs
```

- **独立 Max**　用 Max 打开 [TQ_M36_Standalone.maxpat](TQ_M36_Standalone.maxpat)。看到 Ready 后点一下舞台空白处，再点 start。它会模拟两轮第 2 关演奏，在项目根目录写入本地日志。窗口里的 Live 连接提示只表示舞台已与 Max 通信。
- **重新构建**　已有设备可直接使用。需要修改补丁生成逻辑时，在工作副本运行 `node tools/build_device.mjs`。默认读取 macOS 上 Live 12 Suite 自带的 MIDI 效果器模板，也可用 `TQ_MIDI_TEMPLATE` 指定本机模板。命令会重建同名的 `.amxd` 和 `.maxpat`。
- **验证范围**　仓库包含可独立运行的测试。M36 原工程做过独立 Max 脚本演奏和浏览器测试。上传版将补丁缓存中的路径改为相对路径，未在 Live 宿主或实体 MIDI 键盘上复测。

## 开源许可与美术

项目代码以 [GNU GPL 第 3 版](LICENSE)（`GPL-3.0-only`）发布。可修改和分发代码。对外分发受 GPL 覆盖的修改版时，请按 GPLv3 提供对应源码并保留许可说明。

[テンポ角色和美术](ASSETS.md) 可随游戏免费下载、运行和个人试玩，相关权利由原权利人保留。运行库、字体和制作参考见[第三方说明](THIRD_PARTY.md)。
