import { defineConfig } from 'tsdown';

/**
 * zentao-api-mcp 打包配置
 * - 产物: dist/index.js (ESM, Node 20+)
 * - 依赖策略: @modelcontextprotocol/sdk 保持 external(默认行为)，
 *   作为 dependencies 随包发布，符合 npm 包规范
 */
export default defineConfig({
  entry: ['src/index.js'],
  outDir: 'dist',
  format: 'esm',
  platform: 'node',
  target: 'node20',
  // shebang 自动保留到产物首行(rolldown 内置)
  clean: true, // 构建前清空 dist
  minify: true, // oxc minifier 压缩(含 DCE/去除空白)
  sourcemap: false,
  dts: false, // 纯 JS 项目，无需类型声明
  // 固定输出 dist/index.js，与 package.json 中 bin/main/exports 的引用一致
  // (不配置时 tsdown 对带 shebang 的 ESM 会改用 .mjs 扩展名)
  outExtensions: () => ({ js: '.js' }),
  // 压缩后混淆: tsdown 不支持混淆(oxc 只有压缩能力)，
  // 通过 onSuccess 钩子把 javascript-obfuscator 串进流水线，watch 模式下同样生效
  onSuccess: 'node scripts/obfuscate.mjs',
});
