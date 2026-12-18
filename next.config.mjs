export default {
  distDir:
    process.env.BOOKERSLOT_INTEGRATION === "1"
      ? ".next-integration"
      : process.env.BOOKERSLOT_LOCAL === "1"
        ? ".next-local"
        : ".next",
  cleanDistDir: false,
  experimental: { cpus: 1 },
};
