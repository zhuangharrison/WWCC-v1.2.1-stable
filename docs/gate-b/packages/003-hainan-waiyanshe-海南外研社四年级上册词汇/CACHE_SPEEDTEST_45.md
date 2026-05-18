# 四年级上册前 45 个音频缓存测速

## 测试方式

- 数据源：四年级上册 audio-manifest.csv 前 45 个有效 URL
- 下载方式：PowerShell Invoke-WebRequest 顺序下载
- 目标目录：D:\andriod-build\WWCC-dev\.omx\gate-b\audio-cache-speedtest\003-hainan-waiyanshe-四年级上册-first45-20260519-052421
- 结果 CSV：D:\andriod-build\WWCC-dev\.omx\gate-b\audio-cache-speedtest\003-hainan-waiyanshe-四年级上册-first45-20260519-052421\speedtest-results.csv

## 汇总

- 应下载：45
- 下载成功：45
- 下载失败：0
- 总耗时：4.012 秒
- 平均单个：86.8 毫秒
- 总大小：152579 bytes
- 最快单个：chess / 56.3 ms
- 最慢单个：straight / 247.8 ms

## 失败明细

无

## 结论

这次顺序下载 45 个音频的实测总耗时为 4.012 秒。课堂实现里如果采用小并发预下载，实际体感通常会低于纯顺序下载，但仍建议以真机 4G 网络再测一次作为上线口径。
