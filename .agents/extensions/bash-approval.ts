/**
 * Bash Command Approval Extension
 *
 * Asks for user permission before executing bash commands
 *
 * Usage:
 * 1. Place this file in ~/.pi/agent/extensions/ or .pi/extensions/
 * 2. Or load with pi -e ./bash-approval.ts
 * 3. Modify .bash-dangerous-commands.json to configure dangerous commands
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// ================= Configuration =================

// Load dangerous command patterns from external config if available
const loadDangerousPatterns = (): RegExp[] => {
  const fs = require("node:fs");
  const path = require("node:path");

  // Try to load from .pi/bash-dangerous-commands.json first
  const configPath = path.resolve(
    process.cwd(),
    ".pi",
    "bash-dangerous-commands.json",
  );
  if (fs.existsSync(configPath)) {
    try {
      const content = fs.readFileSync(configPath, "utf-8");
      const config = JSON.parse(content);
      if (
        Array.isArray(config.dangerousPatterns) &&
        config.dangerousPatterns.length > 0
      ) {
        console.log(
          `Loaded ${config.dangerousPatterns.length} dangerous command patterns from ${configPath}`,
        );
        return config.dangerousPatterns.map(
          (pattern: string) => new RegExp(pattern),
        );
      }
    } catch (error) {
      console.warn(
        `Failed to load dangerous patterns from ${configPath}:`,
        error,
      );
    }
  }

  // Try to load from project root .bash-dangerous-commands.json
  const projectConfigPath = path.resolve(
    process.cwd(),
    ".bash-dangerous-commands.json",
  );
  if (fs.existsSync(projectConfigPath)) {
    try {
      const content = fs.readFileSync(projectConfigPath, "utf-8");
      const config = JSON.parse(content);
      if (
        Array.isArray(config.dangerousPatterns) &&
        config.dangerousPatterns.length > 0
      ) {
        console.log(
          `Loaded ${config.dangerousPatterns.length} dangerous command patterns from ${projectConfigPath}`,
        );
        return config.dangerousPatterns.map(
          (pattern: string) => new RegExp(pattern),
        );
      }
    } catch (error) {
      console.warn(
        `Failed to load dangerous patterns from ${projectConfigPath}:`,
        error,
      );
    }
  }

  // Fallback to default patterns
  console.log("Using default dangerous command patterns");
  return [
    // Delete operations
    /rm\s+-[a-zA-Z]*r[a-zA-Z]*\s+/i, // rm -r, rm -rf, rm -fr
    /rm\s+-[a-zA-Z]*f[a-zA-Z]*\s+/i, // rm -f, rm -rf
    /rm\s+\/\s/, // rm /
    /rm\s+--no-preserve-root/i, // rm --no-preserve-root

    // Format operations
    /mkfs/i, // mkfs, mkfs.ext4, etc.
    /fdisk/i, // fdisk
    /dd\s+/i, // dd (may overwrite disk)

    // System operations
    /sudo\s+/i, // sudo

    // Git operations
    /git\s+push\s+--force/i, // git push --force
    /git\s+push\s+-f/i, // git push -f
    /git\s+reset\s+--hard/i, // git reset --hard
    /git\s+clean\s+-[a-zA-Z]*f/i, // git clean -f, git clean -df
  ];
};

const DANGEROUS_PATTERNS = loadDangerousPatterns();

// Whether approval is enabled
let APPROVAL_ENABLED = true;

// ================= Core Logic =================

// Check if command requires approval
function needsApproval(command: string): boolean {
  return DANGEROUS_PATTERNS.some((pattern) => pattern.test(command));
}

// Get short command summary
function getCommandSummary(command: string): string {
  const summary = command.slice(0, 100);
  return command.length > 100 ? summary + "..." : summary;
}

export default function (pi: ExtensionAPI) {
  // Listen to tool_call event, confirm before bash command execution
  pi.on("tool_call", async (event, ctx) => {
    if (!APPROVAL_ENABLED) return;

    // Only intercept bash tool
    if (event.toolName !== "bash") {
      return;
    }

    const command = event.input?.command || event.input;

    if (typeof command !== "string" || !command.trim()) {
      return;
    }

    // Check if confirmation is needed
    if (!needsApproval(command)) {
      return;
    }

    // Request confirmation from user
    const commandSummary = getCommandSummary(command);
    const approved = await ctx.ui.confirm(
      "Allow execution of this bash command?",
      `Command:\n\`\`\`bash\n${commandSummary}\n\`\`\`\n\nThis is a potentially dangerous operation`,
    );

    if (!approved) {
      return {
        block: true,
        reason: `Command execution denied by user: ${commandSummary}`,
      };
    }
  });

  // Also confirm at tool_execution_start as a fallback
  pi.on("tool_execution_start", async (event, ctx) => {
    if (!APPROVAL_ENABLED) return;

    if (event.toolName !== "bash") {
      return;
    }

    const command = event.args?.command || event.args;

    if (typeof command !== "string" || !command.trim()) {
      return;
    }

    // Check again here as a fallback
    if (needsApproval(command)) {
      console.log(
        `[bash-approval] tool_execution_start hook: ${getCommandSummary(command)}`,
      );
    }
  });

  // Register command to view dangerous patterns
  pi.registerCommand("bash-dangerous-patterns", {
    description:
      "Show the list of currently configured dangerous command patterns",
    handler: async (_args, ctx) => {
      ctx.ui.notify(
        `Dangerous command patterns (${DANGEROUS_PATTERNS.length}):\n${DANGEROUS_PATTERNS.map((p) => `  - ${p}`).join("\n")}`,
        "info",
      );
    },
  });

  // Register command to disable approval
  pi.registerCommand("disable-bash-approval", {
    description:
      "Temporarily disable bash command approval (requires confirmation)",
    handler: async (_args, ctx) => {
      const ok = await ctx.ui.confirm(
        "Disable bash approval?",
        "This will allow all bash commands without confirmation. Continue?",
      );

      if (ok) {
        APPROVAL_ENABLED = false;
        ctx.ui.notify("Bash command approval disabled", "warning");
      }
    },
  });

  // Register command to enable approval
  pi.registerCommand("enable-bash-approval", {
    description: "Re-enable bash command approval",
    handler: async (_args, ctx) => {
      APPROVAL_ENABLED = true;
      ctx.ui.notify("Bash command approval enabled", "info");
    },
  });
}
