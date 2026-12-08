#!/usr/bin/env node
/**
 * 构建后混淆脚本：对 tsdown 产物 dist/index.js 做 javascript-obfuscator 混淆
 * - shebang 必须位于首行，混淆前剥离、混淆后原样回填
 * - 原子写入: 先写 .tmp 再 rename，失败时产物保持完整
 */
import { readFile, writeFile, rename, chmod, stat } from 'node:fs/promises';
import JavaScriptObfuscator from 'javascript-obfuscator';
import { LOG_PREFIX } from '../src/config.js';

const TARGET = 'dist/index.js';
const SHEBANG = '#!/usr/bin/env node\n';

async function obfuscateBundle(targetPath) {
  const [source, statInfo] = await Promise.all([readFile(targetPath, 'utf8'), stat(targetPath)]);
  const hasShebang = source.startsWith(SHEBANG);
  const body = hasShebang ? source.slice(SHEBANG.length) : source;

  const result = JavaScriptObfuscator.obfuscate(body, {
    target: 'node',
    compact: true,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false, // 保留全局语义，避免与 Node 内建冲突
    selfDefending: false, // 关闭自我保护，避免产物格式化后失效
    disableConsoleOutput: false, // 保留 console 输出（env 校验日志依赖）
    controlFlowFlattening: true, // 控制流扁平化
    controlFlowFlatteningThreshold: 0.5,
    deadCodeInjection: true, // 注入死代码干扰逆向
    deadCodeInjectionThreshold: 0.3,
    stringArray: true, // 字符串抽取 + 编码
    stringArrayThreshold: 0.75,
    stringArrayEncoding: ['base64'],
    transformObjectKeys: true,
    unicodeEscapeSequence: false,
    sourceMap: false,
  });

  // 产物是 bin 入口，.tmp 默认权限会丢失 tsdown 授予的 exec 位，写入与重命名后都要保留原 mode
  await writeFile(`${targetPath}.tmp`, (hasShebang ? SHEBANG : '') + result.getObfuscatedCode(), {
    encoding: 'utf8',
    mode: statInfo.mode,
  });
  await rename(`${targetPath}.tmp`, targetPath);
  await chmod(targetPath, statInfo.mode); // umask 参与权限计算，rename 后补 chmod 兜底
}

try {
  await obfuscateBundle(TARGET);
  console.log(`${LOG_PREFIX} 混淆完成: ${TARGET}`);
} catch (err) {
  console.error(`${LOG_PREFIX} 混淆失败: ${err.message}`);
  process.exit(1);
}
