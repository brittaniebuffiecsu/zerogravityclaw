import { renameSync } from "fs";
import { errorMessage, logError } from "./errors.js";

/**
 * Move an unreadable JSON store aside so the fallback state that replaces it
 * does not overwrite (and destroy) the original data.
 * Returns the backup path, or null when the file could not be preserved.
 */
export function quarantineCorruptFile(scope: string, filePath: string): string | null {
  const backupPath = `${filePath}.corrupt-${Date.now()}`;
  try {
    renameSync(filePath, backupPath);
    logError(scope, `Unreadable data file ${filePath} moved to ${backupPath}; continuing with defaults.`);
    return backupPath;
  } catch (error) {
    logError(scope, `Unreadable data file ${filePath} could not be preserved: ${errorMessage(error)}`);
    return null;
  }
}

export function isMissingFileError(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}
