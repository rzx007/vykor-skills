# 应用打包脚本

`package.mjs` 提供 `build`、`check` 和 `pack`。它在项目目录核对 SDK，使用临时目录构建和校验，成功后将包目录与 ZIP 放到 `dist/`。只运行 `check` 时，可直接验证本项目已经整理好的目录或 ZIP。

`app-package-validator.cjs` 是从 Nomi 安装器生成的 Node 校验器，包含清单、目录和归档校验。复制 Starter 时保留此文件。维护者在 Nomi 仓库通过 `node scripts/build-nomi-app-validator.mjs` 更新它，并执行同一命令加 `--check` 核对产物。 [构建与打包说明](../../../references/build.md)
