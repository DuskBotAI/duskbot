import { registerHooks } from "node:module";

// lets node load the app's TypeScript, whose relative imports carry no extension (vite resolves them for the app)
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".") && !/\.[cm]?[jt]s$/.test(specifier)) return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});
