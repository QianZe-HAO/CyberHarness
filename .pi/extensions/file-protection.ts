import { type ExtensionAPI, isToolCallEventType } from "@earendil-works/pi-coding-agent";
import { resolve, relative } from "node:path";

/**
 * File Protection Extension
 * 
 * Prevents AI from editing, writing, or deleting specified files, making them read-only.
 * 
 * Usage:
 * 1. Place this file in ~/.pi/agent/extensions/ or .pi/extensions/
 * 2. Or load with pi -e ./file-protection.ts
 * 3. Modify the PROTECTED_FILES array to configure protected files
 */

// ================= Configuration =================

// List of file paths to protect (relative to project root)
// Supports both relative and absolute paths
const PROTECTED_FILES = [
  ".env",
  ".env.local",
  ".env.production",
  "package.json",
  "tsconfig.json",
  // Add more files to protect...
];

// Whether protection is enabled (can be toggled dynamically)
let PROTECTION_ENABLED = true;

// ================= Core Logic =================

export default function (pi: ExtensionAPI) {
  // 存储保护文件的绝对路径
  const protectedPaths = new Set<string>();

  // Resolve protected paths at session start
  pi.on("session_start", async (_event, ctx) => {
    protectedPaths.clear();
    
    for (const filePattern of PROTECTED_FILES) {
      // If relative path, resolve relative to current working directory
      const absolutePath = resolve(ctx.cwd, filePattern);
      protectedPaths.add(absolutePath);
      
      // Also add relative path form (for matching)
      protectedPaths.add(filePattern);
    }
    
    console.log(`[FileProtection] Loaded ${protectedPaths.size} protected files`);
  });

  // 拦截工具调用
  pi.on("tool_call", async (event, ctx) => {
    if (!PROTECTION_ENABLED) return;

    const cwd = ctx.cwd;

    // Check write tool
    if (isToolCallEventType("write", event)) {
      const filePath = resolve(cwd, event.input.path);
      if (protectedPaths.has(filePath) || protectedPaths.has(event.input.path)) {
        console.log(`[FileProtection] Blocked write: ${event.input.path}`);
        return {
          block: true,
          reason: `File is protected, cannot write: ${event.input.path}`,
          terminate: true, // Terminate current tool batch
        };
      }
    }

    // Check edit tool
    if (isToolCallEventType("edit", event)) {
      const filePath = resolve(cwd, event.input.path);
      if (protectedPaths.has(filePath) || protectedPaths.has(event.input.path)) {
        console.log(`[FileProtection] Blocked edit: ${event.input.path}`);
        return {
          block: true,
          reason: `File is protected, cannot edit: ${event.input.path}`,
          terminate: true,
        };
      }
    }

    // Check bash tool for delete commands
    if (isToolCallEventType("bash", event)) {
      const command = event.input.command;
      
      // Detect rm command
      const rmMatch = command.match(/rm\s+(?:-[a-zA-Z]+\s+)*(-f|--force)?\s+(.+)/);
      if (rmMatch) {
        const files = rmMatch[2]
          .split(/\s+/)
          .filter((f: string) => f && !f.startsWith("-"));
        
        for (const file of files) {
          const filePath = resolve(cwd, file);
          if (protectedPaths.has(filePath) || protectedPaths.has(file)) {
            console.log(`[FileProtection] Blocked delete: ${file}`);
            return {
              block: true,
              reason: `File is protected, cannot delete: ${file}`,
              terminate: true,
            };
          }
        }
      }

      // Detect mv command (move/rename)
      const mvMatch = command.match(/mv\s+(?:-[a-zA-Z]+\s+)*(.+)\s+(.+)/);
      if (mvMatch) {
        const sourceFile = mvMatch[1];
        const filePath = resolve(cwd, sourceFile);
        if (protectedPaths.has(filePath) || protectedPaths.has(sourceFile)) {
          console.log(`[FileProtection] Blocked move/rename: ${sourceFile}`);
          return {
            block: true,
            reason: `File is protected, cannot move/rename: ${sourceFile}`,
            terminate: true,
          };
        }
      }
    }

    // Check powershell tool for delete commands
    if (isToolCallEventType("powershell", event)) {
      const command = event.input.command;
      
      // Detect Remove-Item command
      if (command.match(/Remove-Item|del|erase/i)) {
        for (const filePattern of protectedPaths) {
          if (command.includes(filePattern)) {
            console.log(`[FileProtection] Blocked delete (PowerShell): ${filePattern}`);
            return {
              block: true,
              reason: `File is protected, cannot delete: ${filePattern}`,
              terminate: true,
            };
          }
        }
      }
    }
  });

  // Register a command to view protected files list
  pi.registerCommand("protected-files", {
    description: "Show the list of currently protected files",
    handler: async (_args, ctx) => {
      const entries = ctx.sessionManager.getEntries();
      const protectedList: string[] = [];

      for (const entry of entries) {
        if (entry.type === "message" && entry.message.role === "toolResult") {
          // Example only, can extract from tool call history
        }
      }

      ctx.ui.notify(
        `Protected files (${PROTECTED_FILES.length}):\n${PROTECTED_FILES.map(f => `  - ${f}`).join("\n")}`,
        "info"
      );
    },
  });

  // Register a command to temporarily disable protection
  pi.registerCommand("disable-protection", {
    description: "Temporarily disable file protection (requires confirmation)",
    handler: async (_args, ctx) => {
      const ok = await ctx.ui.confirm(
        "Disable protection?",
        "This will temporarily disable file protection, allowing AI to modify protected files. Continue?"
      );
      
      if (ok) {
        PROTECTION_ENABLED = false;
        ctx.ui.notify("File protection disabled", "warning");
        console.log("[FileProtection] Protection disabled");
      }
    },
  });

  // Register a command to enable protection
  pi.registerCommand("enable-protection", {
    description: "Re-enable file protection",
    handler: async (_args, ctx) => {
      PROTECTION_ENABLED = true;
      ctx.ui.notify("File protection enabled", "info");
      console.log("[FileProtection] Protection enabled");
    },
  });

  console.log("[FileProtection] Extension loaded");
  console.log(`[FileProtection] Protected files: ${PROTECTED_FILES.join(", ")}`);
}
