import { defineConfig } from "vite";
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react",
              test: /node_modules\/(react|react-dom|scheduler)\//,
              priority: 2,
            },
            {
              name: "charts",
              test: /node_modules\/(recharts|victory-vendor|d3-.*|lodash|es-toolkit)\//,
            },
          ],
        },
      },
    },
  },
});
