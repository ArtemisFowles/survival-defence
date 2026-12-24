import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { version } from './package.json';

// The build is one self-contained HTML file, so a saved build can be
// played by opening it, with no server and nothing to install.
export default defineConfig({ base: './', define: { VERSION: JSON.stringify(version) }, plugins: [viteSingleFile()] });
