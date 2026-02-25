import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from "fs";
import { join, basename, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, "../../");
const SNAPSHOT_DIR = join(PROJECT_ROOT, "data/snapshots");
const MANIFEST_FILE = join(SNAPSHOT_DIR, "manifest.json");

export interface Snapshot {
  id: string;
  timestamp: string;
  originalPath: string;
  snapshotPath: string;
  type: "file" | "directory";
  reason: string;
}

class SnapshotManager {
  private snapshots: Snapshot[] = [];

  constructor() {
    this.init();
  }

  private init(): void {
    if (!existsSync(SNAPSHOT_DIR)) mkdirSync(SNAPSHOT_DIR, { recursive: true });
    if (existsSync(MANIFEST_FILE)) {
      try {
        this.snapshots = JSON.parse(readFileSync(MANIFEST_FILE, "utf-8"));
      } catch {
        this.snapshots = [];
      }
    }
  }

  private save(): void {
    writeFileSync(MANIFEST_FILE, JSON.stringify(this.snapshots, null, 2));
  }

  /**
   * Creates a backup of a file before it is modified.
   */
  public async create(targetPath: string, reason: string): Promise<string> {
    const id = `snap-${Date.now()}`;
    const fileBase = basename(targetPath);
    const snapshotPath = join(SNAPSHOT_DIR, `${id}_${fileBase}`);

    if (existsSync(targetPath)) {
      copyFileSync(targetPath, snapshotPath);
      
      const snapshot: Snapshot = {
        id,
        timestamp: new Date().toISOString(),
        originalPath: targetPath,
        snapshotPath,
        type: "file",
        reason,
      };

      this.snapshots.push(snapshot);
      this.save();
      return id;
    }
    
    return "";
  }

  /**
   * Reverts a file to a previous snapshot.
   */
  public async rollback(snapshotId: string): Promise<boolean> {
    const snapshot = this.snapshots.find(s => s.id === snapshotId);
    if (!snapshot) return false;

    if (existsSync(snapshot.snapshotPath)) {
      copyFileSync(snapshot.snapshotPath, snapshot.originalPath);
      console.log(`[Safety] Rolled back ${snapshot.originalPath} to snapshot ${snapshotId}`);
      return true;
    }

    return false;
  }

  /**
   * Removes a snapshot file and entry.
   */
  public cleanup(snapshotId: string): void {
    const index = this.snapshots.findIndex(s => s.id === snapshotId);
    if (index !== -1) {
      const snapshot = this.snapshots[index]!;
      if (existsSync(snapshot.snapshotPath)) {
          unlinkSync(snapshot.snapshotPath);
      }
      this.snapshots.splice(index, 1);
      this.save();
    }
  }

  public getSnapshots(): Snapshot[] {
    return [...this.snapshots];
  }
}

export const snapshotManager = new SnapshotManager();
