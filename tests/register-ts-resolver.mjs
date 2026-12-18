import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CANDIDATE_SUFFIXES = ['.ts', '.tsx', '/index.ts', '/index.tsx'];

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        context.parentURL?.startsWith('file:')
      ) {
        const baseDir = dirname(fileURLToPath(context.parentURL));
        for (const suffix of CANDIDATE_SUFFIXES) {
          const candidatePath = resolve(baseDir, `${specifier}${suffix}`);
          if (existsSync(candidatePath)) {
            return nextResolve(pathToFileURL(candidatePath).href, context);
          }
        }
      }
      throw error;
    }
  },
});
