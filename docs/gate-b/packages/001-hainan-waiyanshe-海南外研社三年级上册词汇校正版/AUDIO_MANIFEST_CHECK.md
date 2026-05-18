# 海南外研社三年级上册词汇校正版 audio manifest 校验报告

## 数据来源

- 词表：D:\andriod-build\WWCC-dev\.omx\gate-b\packages\001-hainan-waiyanshe-海南外研社三年级上册词汇校正版\words-confirm.csv
- OSS 映射：D:\andriod-build\audio-align\final_mp3_package\actual_oss_url_mapping_parts.csv
- 输出 manifest：D:\andriod-build\WWCC-dev\.omx\gate-b\packages\001-hainan-waiyanshe-海南外研社三年级上册词汇校正版\audio-manifest.csv

## 汇总

- 词表单词数：224
- 已匹配音频：222
- 缺失音频：2
- 重复映射取第一条：0

## 匹配规则

- 使用 words-confirm.csv 的 word_key。
- 对齐 actual_oss_url_mapping_parts.csv 的 normalized_word。
- 精确小写匹配。
- en_url、us_url、selected_audio_url 暂时写同一个完整 HTTP OSS URL，便于后续数据库 EN_url / US_url 回填和本地预下载。

## 缺失音频

- 125. I / 我
- 134. a / 一

## 重复映射

无

## 结论

这是一版基于本地 OSS 映射文件生成的 manifest。当前 224 个词中有 222 个已可直接预下载，I 和 a 需要补充音频映射后才能达到全量完整。
