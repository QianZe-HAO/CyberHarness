import {
  type ExtensionAPI,
  isToolCallEventType,
} from "@earendil-works/pi-coding-agent";
import { resolve } from "node:path";

/**
 * File Protection Extension
 *
 * For protected files: only READ is allowed, all other operations are blocked.
 *
 * Usage:
 * 1. Place this file in ~/.pi/agent/extensions/ or .pi/extensions/
 * 2. Or load with pi -e ./file-protection.ts
 * 3. Modify the PROTECTED_FILES array to configure protected files
 */

// Edit .protected-files.json in the root of the project

// {
//   "protectedFiles": [
//     ".env",
//     ".env.local",
//     ".env.development",
//     ".env.production",
//     "package.json",
//     "tsconfig.json",
//     "pyproject.toml"
//   ]
// }

// ================= Configuration =================

// Default list of file paths to protect (relative to project root)
const DEFAULT_PROTECTED_FILES = [".env"];

// Load protected files from external config if available
const loadProtectedFiles = (): string[] => {
  const fs = require("node:fs");
  const path = require("node:path");

  // Try to load from .pi/protected-files.json first
  const configPath = path.resolve(process.cwd(), ".pi", "protected-files.json");
  if (fs.existsSync(configPath)) {
    try {
      const content = fs.readFileSync(configPath, "utf-8");
      const config = JSON.parse(content);
      if (
        Array.isArray(config.protectedFiles) &&
        config.protectedFiles.length > 0
      ) {
        console.log(
          `Loaded ${config.protectedFiles.length} protected files from ${configPath}`,
        );
        return config.protectedFiles;
      }
    } catch (error) {
      console.warn(`Failed to load protected files from ${configPath}:`, error);
    }
  }

  // Try to load from project root .protected-files.json
  const projectConfigPath = path.resolve(
    process.cwd(),
    ".protected-files.json",
  );
  if (fs.existsSync(projectConfigPath)) {
    try {
      const content = fs.readFileSync(projectConfigPath, "utf-8");
      const config = JSON.parse(content);
      if (
        Array.isArray(config.protectedFiles) &&
        config.protectedFiles.length > 0
      ) {
        console.log(
          `Loaded ${config.protectedFiles.length} protected files from ${projectConfigPath}`,
        );
        return config.protectedFiles;
      }
    } catch (error) {
      console.warn(
        `Failed to load protected files from ${projectConfigPath}:`,
        error,
      );
    }
  }

  // Fallback to default
  console.log("Using default protected files list");
  return DEFAULT_PROTECTED_FILES;
};

const PROTECTED_FILES = loadProtectedFiles();

// Whether protection is enabled
let PROTECTION_ENABLED = true;

// ================= Core Logic =================

export default function (pi: ExtensionAPI) {
  const protectedPaths = new Set<string>();

  // Resolve protected paths at session start
  pi.on("session_start", async (_event, ctx) => {
    protectedPaths.clear();

    for (const filePattern of PROTECTED_FILES) {
      const absolutePath = resolve(ctx.cwd, filePattern);
      protectedPaths.add(absolutePath);
      protectedPaths.add(filePattern);
      protectedPaths.add(
        resolve(ctx.cwd, filePattern).replace(ctx.cwd + "/", ""),
      );
    }
  });

  // Helper function to check if a path is protected
  const isProtected = (path: string, cwd: string): boolean => {
    const absolutePath = resolve(cwd, path);
    return (
      protectedPaths.has(absolutePath) ||
      protectedPaths.has(path) ||
      protectedPaths.has(absolutePath.replace(cwd + "/", ""))
    );
  };

  // Helper function to block with reason
  const block = (reason: string) => ({
    block: true as const,
    reason,
    terminate: true as const,
  });

  // Intercept all tool calls
  pi.on("tool_call", async (event, ctx) => {
    if (!PROTECTION_ENABLED) return;

    const cwd = ctx.cwd;

    // === WRITE tool: always block protected files ===
    if (isToolCallEventType("write", event)) {
      if (isProtected(event.input.path, cwd)) {
        return block(`File is protected, cannot write: ${event.input.path}`);
      }
    }

    // === EDIT tool: always block protected files ===
    if (isToolCallEventType("edit", event)) {
      if (isProtected(event.input.path, cwd)) {
        return block(`File is protected, cannot edit: ${event.input.path}`);
      }
    }

    // === BASH tool: block any command that modifies protected files ===
    if (isToolCallEventType("bash", event)) {
      const command = event.input.command;

      // Block rm (delete)
      const rmMatch = command.match(/rm\s+(?:-[a-zA-Z]+\s+)*([^|;&]+)/g);
      if (rmMatch) {
        for (const match of rmMatch) {
          const files = match
            .replace(/rm\s+(?:-[a-zA-Z]+\s+)*/, "")
            .trim()
            .split(/\s+/);
          for (const file of files) {
            if (file && !file.startsWith("-") && isProtected(file, cwd)) {
              return block(`File is protected, cannot delete: ${file}`);
            }
          }
        }
      }

      // Block mv (move/rename)
      const mvMatch = command.match(
        /mv\s+(?:-[a-zA-Z]+\s+)*([^|;&]+)\s+([^|;&]+)/,
      );
      if (mvMatch) {
        const destFile = mvMatch[2].trim();
        if (isProtected(destFile, cwd)) {
          return block(`File is protected, cannot move/rename: ${destFile}`);
        }
      }

      // Block sed -i (in-place edit)
      if (command.includes("sed") && command.includes("-i")) {
        // Extract the file path (last argument that's not a flag or pattern)
        const sedArgs = command.replace(/^sed\s+/, "").trim();
        const args = sedArgs.split(/\s+/);
        // Find the file (last non-pattern argument)
        for (let i = args.length - 1; i >= 0; i--) {
          const arg = args[i];
          if (
            !arg.startsWith("-") &&
            !arg.includes("s/") &&
            !arg.startsWith("'") &&
            !arg.startsWith('"')
          ) {
            if (isProtected(arg, cwd)) {
              return block(`File is protected, cannot modify with sed: ${arg}`);
            }
            break;
          }
        }
      }

      // Block output redirection (> and >>)
      const redirectMatch = command.match(/>>?\s*([^|;&\s]+)/);
      if (redirectMatch) {
        const targetFile = redirectMatch[1].trim();
        if (targetFile && isProtected(targetFile, cwd)) {
          return block(
            `File is protected, cannot write via redirection: ${targetFile}`,
          );
        }
      }

      // Block tee command
      const teeMatch = command.match(/tee\s+(?:-[a-zA-Z]+\s+)*([^|;&]+)/);
      if (teeMatch) {
        const targetFile = teeMatch[1].trim();
        if (isProtected(targetFile, cwd)) {
          return block(
            `File is protected, cannot write via tee: ${targetFile}`,
          );
        }
      }

      // Block cp (copy into protected file)
      const cpMatch = command.match(
        /cp\s+(?:-[a-zA-Z]+\s+)*([^|;&]+)\s+([^|;&]+)/,
      );
      if (cpMatch) {
        const destFile = cpMatch[2].trim();
        if (isProtected(destFile, cwd)) {
          return block(
            `File is protected, cannot overwrite with cp: ${destFile}`,
          );
        }
      }

      // Block cat with redirection
      const catRedirectMatch = command.match(/cat\s+[^|;&]+\s*>>?\s*([^|;&]+)/);
      if (catRedirectMatch) {
        const targetFile = catRedirectMatch[1].trim();
        if (isProtected(targetFile, cwd)) {
          return block(
            `File is protected, cannot write via cat: ${targetFile}`,
          );
        }
      }

      // Block echo with redirection
      const echoRedirectMatch = command.match(
        /echo\s+[^|;&]+\s*>>?\s*([^|;&]+)/,
      );
      if (echoRedirectMatch) {
        const targetFile = echoRedirectMatch[1].trim();
        if (isProtected(targetFile, cwd)) {
          return block(
            `File is protected, cannot write via echo: ${targetFile}`,
          );
        }
      }
    }

    // === POWERSHELL tool: block delete/write operations ===
    if (isToolCallEventType("powershell", event)) {
      const command = event.input.command;

      if (command.match(/Remove-Item|del|erase/i)) {
        for (const filePattern of PROTECTED_FILES) {
          if (command.includes(filePattern)) {
            return block(`File is protected, cannot delete: ${filePattern}`);
          }
        }
      }
    }

    // === Note: READ tool is NOT blocked (read-only access allowed) ===
  });

  // Register command to view protected files
  pi.registerCommand("protected-files", {
    description: "Show the list of currently protected files",
    handler: async (_args, ctx) => {
      ctx.ui.notify(
        `Protected files (${PROTECTED_FILES.length}):\n${PROTECTED_FILES.map((f) => `  - ${f}`).join("\n")}`,
        "info",
      );
    },
  });

  // Register command to disable protection
  pi.registerCommand("disable-protection", {
    description: "Temporarily disable file protection (requires confirmation)",
    handler: async (_args, ctx) => {
      const ok = await ctx.ui.confirm(
        "Disable protection?",
        "This will allow AI to modify protected files. Continue?",
      );

      if (ok) {
        PROTECTION_ENABLED = false;
        ctx.ui.notify("File protection disabled", "warning");
      }
    },
  });

  // Register command to enable protection
  pi.registerCommand("enable-protection", {
    description: "Re-enable file protection",
    handler: async (_args, ctx) => {
      PROTECTION_ENABLED = true;
      ctx.ui.notify("File protection enabled", "info");
    },
  });
}
