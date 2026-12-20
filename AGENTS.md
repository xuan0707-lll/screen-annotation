| 评审时需要判断 | 检查依据 |
| --- | --- |
| 本次允许发布哪些平台，是否允许上传 | 对照用户最新授权与 `package.json` 的 `releaseTargets`。`tests/release.test.cjs` 只检查包内文件和下载说明。 |
| 实测结果能代表哪些用户环境 | 对照 `npm test` 的跳过项、`.github/workflows/windows.yml` 的运行环境和实际设备记录，区分本地打包、云端桌面测试与用户实机体验。 |
