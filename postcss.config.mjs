import { fileURLToPath } from "node:url";

const config = {
  plugins: {
    tailwindcss: {},
    [fileURLToPath(new URL("./scripts/theme-media.cjs", import.meta.url))]: true,
    autoprefixer: {},
  },
};

export default config;
