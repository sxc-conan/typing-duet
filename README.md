# 大弦小弦 · Typing Duet

**[打开就能弹 →](https://sxc-conan.github.io/typing-duet/)**　·　[分享你的听感](https://github.com/sxc-conan/typing-duet/issues/new?template=feedback.md)

如果键盘是一件乐器，你刚才打的那句话，听起来会是什么样？

慢慢敲三个字，停一下，再快敲一串。按回车，木琴会从你停下的那个音开始，把刚才的停顿也弹回来。

[![大弦小弦演奏画面，月光下的四根弦随着打字泛起涟漪](docs/preview.png)](https://sxc-conan.github.io/typing-duet/)

### 用半分钟试一试

- **打字**　金色是你，青色是回奏。试着把同一句话打两遍，第二遍把停顿换个位置。
- **换音色**　用电钢琴弹一遍，切到吉他或单簧管，点「重听」。同一段节奏就有了不同的感觉。
- **拨弦**　在水面上下划动，经过哪根弦就拨响哪根。向右移，音会变高。手机上可以直接用手指划。
- **听伴奏**　连着敲几下，鼓和和弦会跟上来。背景选「回奏」时，上一句的回奏会变成下一句的伴奏。第一句先用轻弦乐。

如果你愿意再打开它一次，可以给仓库点一颗 **Star**。也欢迎[留一句话](https://github.com/sxc-conan/typing-duet/issues/new?template=feedback.md)，告诉我们哪一刻最像在合奏，或者哪一声让你想关掉它。

### 两种玩法

**网页版**打开即可用，无需登录。只响应页面里的输入和拨弦，回奏由浏览器根据节奏和尾音生成。输入内容只在本页处理，页面没有接入聊天服务或第三方统计。「语气」按词语和否定句做简单判断，可能猜错，可以随时关闭。

**Mac 版**是可选的本地实验，能和 Codex 桌面端合奏。启动时自己选一个本地会话文件，接入后只跟随这个文件新增的用户消息、进度提示和正式回复。进度轻响两声，正式回复会弹完一句。它不会替你发送消息。

> Mac 的按键来自前台 Codex 输入框。切换对话后，按键仍会响，回复仍跟随启动时选定的会话。刚上屏的汉字可能短暂显示在水面上，分享屏幕或输入敏感内容前请先点「暂停」。关闭小窗即可退出。请勿在公开反馈里附上聊天记录或会话文件。

### 在自己的电脑上运行

直接打开 `docs/index.html` 就能离线弹奏。网页、画面与声音采样都在这个文件里。

修改了 `src/` 后用 Python 3.9 或更高版本重新生成网页。

```sh
python3 build.py
```

要试 Mac 版，需 macOS、Apple 命令行开发工具及已在本机使用的 Codex 桌面端。以下命令只构建并打开本地应用。

```sh
python3 mac/build.py
open "build/Typing Duet.app"
```

在弹窗里选取自己 `~/.codex/sessions/` 日期目录下的 `rollout-….jsonl` 文件。要让按键实时发声，需在系统「隐私与安全性 → 辅助功能」中允许本地应用。桌面端输入框或会话文件格式变化可能影响接入。只想试试的话，网页无需这些权限。

### How to play

[Play in your browser](https://sxc-conan.github.io/typing-duet/). Type a few letters, pause, then speed up. Press Enter to hear a wooden mallet instrument answer your phrase. Gold is you, turquoise is the reply. On a phone, swipe across the four strings. Your text stays in the page. No account or installation required.
