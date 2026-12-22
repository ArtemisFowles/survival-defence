import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one self-contained HTML file, so a saved build can be
// played by opening it, with no server and nothing to install.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
