# 换班音效

## 狗狗叫声和博美滑行

四只狗的 `bark_*.mp3` 沿用试听中的 A 版叫声。`slide_pomeranian.mp3` 使用 Seedance 2.5 生成的 B 版滑行声，截取原音轨第 0.71 至 1.60 秒，保留原始音高和速度，响度与原版滑行声一致。博美接班和离开时共用这段录音。

## 好运兔的哈欠

`rabbit_yawn_in.mp3` 和 `rabbit_yawn_out.mp3` 来自同一条 Seedance 2.5 生成的 A 版录音。第一声约 0.74 秒，从入场第 0.90 秒开始，兔子露出半个身子时声音最清楚。第二声约 1 秒，在离开第 5.02 秒、回头时播放。两声均保留原始音高和速度，采用与脚步和衣料声相同的 80% 兔子音量。

## 好运兔的脚步和衣料

以下两份录音均由作者在 Freesound 以 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。项目使用公开试听音频剪辑。

- `rabbit_walk.mp3` 和 `rabbit_walk_alt.mp3` 取自 Yuval 的 [footsteps soft slippers](https://freesound.org/people/Yuval/sounds/208878/)。取原录音约 8.83 秒和 5.09 秒处的两次落脚，保留鞋底先擦过木地板的约 60 毫秒，交替播放。
- `rabbit_collar.mp3` 取自 leonelmail 的 [Shirt Clothing Movement](https://freesound.org/people/leonelmail/sounds/429080/)。取约 9.49 至 10.12 秒处的一轻一缓两次衣料摩擦，配合整理衣领。

三段都经过均衡、淡入淡出和音量调整，导出为 32 kHz 单声道 MP3。脚步和衣料声的触发时间见 [sound.js](../../src/sound.js)。
