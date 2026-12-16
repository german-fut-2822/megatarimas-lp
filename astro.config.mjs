// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.megatarimas.mx',
  base: process.env.DEPLOY_TARGET === 'web-subfolder' ? '/web/' : undefined,
  output: 'static',
  trailingSlash: 'ignore',
});
