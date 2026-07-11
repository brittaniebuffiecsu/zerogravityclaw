import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { EventEmitter } from 'events';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class HermesBridge extends EventEmitter {
    public process: ChildProcess | null = null;
    private hermesDir: string;
    private rpcId = 1;
    private pendingRequests = new Map<number, { resolve: (val: any) => void; reject: (err: any) => void }>();
    private buffer = "";

    constructor() {
        super();
        this.hermesDir = path.resolve(__dirname, 'hermes-core');
    }

    public async start(): Promise<void> {
        if (this.process) {
            console.log("Hermes Core is already running.");
            return;
        }

        const venvPython = path.join(this.hermesDir, '.venv', 'bin', 'python');
        
        if (!fs.existsSync(venvPython)) {
            console.error("Hermes Core virtual environment not found. Please run scripts/setup-hermes-core.sh first.");
            return;
        }

        console.log("Starting Hermes Core Microservice...");
        
        this.process = spawn(venvPython, ['mcp_serve.py'], {
            cwd: this.hermesDir,
            stdio: ['pipe', 'pipe', 'pipe'],
            env: { ...process.env, PYTHONUNBUFFERED: '1' }
        });

        this.process.stdout?.on('data', (data) => {
            this.buffer += data.toString();
            // Process NDJSON (Newline Delimited JSON)
            const lines = this.buffer.split('\n');
            this.buffer = lines.pop() || "";
            
            for (const line of lines) {
                if (!line.trim()) continue;
                try {
                    const msg = JSON.parse(line);
                    if (msg.id && this.pendingRequests.has(msg.id)) {
                        const p = this.pendingRequests.get(msg.id)!;
                        this.pendingRequests.delete(msg.id);
                        if (msg.error) p.reject(msg.error);
                        else p.resolve(msg.result);
                    } else if (msg.method === 'notifications/message') {
                        // Forward server notifications to the frontend
                        this.emit('notification', msg.params);
                    }
                } catch (e) {
                    console.error("Failed to parse Hermes output:", line);
                }
            }
        });

        this.process.stderr?.on('data', (data) => {
            console.log(`[Hermes Log]: ${data.toString().trim()}`);
        });

        this.process.on('close', (code) => {
            console.log(`Hermes Core exited with code ${code}`);
            this.process = null;
            this.emit('close', code);
        });
    }

    public async callTool(name: string, args: Record<string, any>): Promise<any> {
        if (!this.process || !this.process.stdin) {
            throw new Error("Hermes is not running");
        }
        
        return new Promise((resolve, reject) => {
            const id = this.rpcId++;
            this.pendingRequests.set(id, { resolve, reject });
            
            const rpcCall = {
                jsonrpc: "2.0",
                id,
                method: "tools/call",
                params: {
                    name,
                    arguments: args
                }
            };
            
            this.process!.stdin!.write(JSON.stringify(rpcCall) + "\n");
        });
    }

    public stop(): void {
        if (this.process) {
            console.log("Stopping Hermes Core...");
            this.process.kill('SIGTERM');
            this.process = null;
        }
    }
}

export const hermesBridge = new HermesBridge();
