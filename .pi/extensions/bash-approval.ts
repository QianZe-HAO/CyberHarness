/**
 * Bash Command Approval Extension
 *
 * Asks for user permission before executing bash commands
 *
 * Usage:
 *   pi -e ./bash-approval.ts
 *
 * Or add to ~/.pi/agent/extensions/ directory for auto-loading
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  // Command patterns requiring confirmation
  const dangerousPatterns = [
    // Delete operations
    /rm\s+-[a-zA-Z]*r[a-zA-Z]*\s+/i, // rm -r, rm -rf, rm -fr
    /rm\s+-[a-zA-Z]*f[a-zA-Z]*\s+/i, // rm -f, rm -rf
    /rm\s+\/\s/, // rm /
    /rm\s+--no-preserve-root/i, // rm --no-preserve-root

    // Format operations
    /mkfs/i, // mkfs, mkfs.ext4, etc.
    /fdisk/i, // fdisk
    /dd\s+/i, // dd (may overwrite disk)

    // Network operations
    /curl.*\|\s*(ba)?sh/i, // curl | sh
    /wget.*\|\s*(ba)?sh/i, // wget | sh
    /chmod\s+[0-7]*777/i, // chmod 777
    /chown\s+.*:.*\s+\/\s/i, // chown user:group /

    // System operations
    /sudo\s+/i, // sudo
    /systemctl\s+/i, // systemctl
    /apt\s+/i, // apt (all operations)
    /apt-get\s+/i, // apt-get (all operations)
    /apt-cache\s+/i, // apt-cache (all operations)
    /yum\s+/i, // yum (all operations)
    /dnf\s+/i, // dnf (all operations)
    /pip\s+(install|uninstall|remove)/i, // pip install/uninstall
    /pip3\s+(install|uninstall|remove)/i, // pip3 install/uninstall
    /npm\s+(install|add|remove|uninstall)/i, // npm install/add/remove
    /yarn\s+(add|remove|install)/i, // yarn add/remove
    /uv\s+(add|install|sync|init|remove|update|lock|publish)/i, // uv (dangerous operations)
    /uv\s+pip\s+(install|uninstall|remove|freeze)/i, // uv pip (dangerous operations)
    /poetry\s+(add|remove|install|update)/i, // poetry add/remove

    // NVM operations - all commands
    /nvm\s+/i, // nvm (all operations: install, use, uninstall, etc.)

    // Homebrew operations - all commands
    /brew\s+/i, // brew (all operations: install, uninstall, update, upgrade, etc.)

    // Container operations
    /docker\s+rm\s+/i, // docker rm
    /docker\s+rmi\s+/i, // docker rmi
    /docker\s+volume\s+rm/i, // docker volume rm
    /docker\s+system\s+prune/i, // docker system prune

    // Git operations
    /git\s+push\s+--force/i, // git push --force
    /git\s+push\s+-f/i, // git push -f
    /git\s+reset\s+--hard/i, // git reset --hard
    /git\s+clean\s+-[a-zA-Z]*f/i, // git clean -f, git clean -df

    // Database operations
    /mysql\s+.*-e\s+.*DROP/i, // mysql ... -e ... DROP
    /psql\s+.*DROP/i, // psql ... DROP
    /mongo.*drop/i, // mongo ... drop
  ];

  // Check if command requires approval
  function needsApproval(command: string): boolean {
    // Safe command whitelist
    const safeCommands = [
      /^ls\s/,
      /^cat\s/,
      /^echo\s/,
      /^pwd\s/,
      /^cd\s/,
      /^pwd$/,
      /^whoami$/,
      /^date$/,
      /^hostname$/,
      /^uname\s/,
      /^ps\s/,
      /^top\s/,
      /^htop\s/,
      /^df\s/,
      /^du\s/,
      /^free\s/,
      /^grep\s/,
      /^find\s/,
      /^which\s/,
      /^type\s/,
      /^head\s/,
      /^tail\s/,
      /^wc\s/,
      /^sort\s/,
      /^uniq\s/,
      /^diff\s/,
      /^cmp\s/,
      /^file\s/,
      /^stat\s/,
      /^tree\s/,
      /^mkdir\s+(!?[^/]|\/[^/])/, // mkdir (excluding mkdir /)
      /^touch\s/,
      /^cp\s+(!?[^/]|\/[^/])/, // cp (excluding cp /)
      /^mv\s+(!?[^/]|\/[^/])/, // mv (excluding mv /)
      /^chmod\s+[0-7]+\s+(!?[^/]|\/[^/])/, // chmod (excluding chmod ... /)
      /^git\s+(status|log|diff|branch|checkout|pull|fetch|merge)/,
      /^npm\s+(list|ls|info|help|docs|search|version|whoami|outdated)/,
      /^yarn\s+(list|info|help|version|why)/,
      /^pip\s+(list|show|search|help)/,
      /^python\s+-m\s+(http\.server|venv|pip)/,
      /^node\s+-v$/,
      /^node\s+-e\s+/,
    ];

    // First check whitelist
    if (safeCommands.some((pattern) => pattern.test(command))) {
      return false;
    }

    // Then check dangerous patterns
    return dangerousPatterns.some((pattern) => pattern.test(command));
  }

  // Get short command summary
  function getCommandSummary(command: string): string {
    // Truncate to first 100 characters
    const summary = command.slice(0, 100);
    return command.length > 100 ? summary + "..." : summary;
  }

  // Listen to tool_call event, confirm before bash command execution
  pi.on("tool_call", async (event, ctx) => {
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
      console.log(`[bash-approval] Command denied: ${commandSummary}`);
      return {
        block: true,
        reason: `Command execution denied by user: ${commandSummary}`,
      };
    }

    console.log(`[bash-approval] Command approved: ${commandSummary}`);
  });

  // Also confirm at tool_execution_start as a fallback
  pi.on("tool_execution_start", async (event, ctx) => {
    if (event.toolName !== "bash") {
      return;
    }

    const command = event.args?.command || event.args;

    if (typeof command !== "string" || !command.trim()) {
      return;
    }

    // If the previous hook didn't block, chck again here
    if (needsApproval(command)) {
      console.log(
        `[bash-approval] tool_execution_start hook: ${getCommandSummary(command)}`,
      );
      // Note: tool_execution_start typically cannot block execution, only log
    }
  });

  // Register a command to manage the approval list
  pi.registerCommand("bash-approval-status", {
    description: "Show status of bash command approval extension",
    handler: async (_args, ctx) => {
      ctx.ui.notify(
        "Bash approval extension is active\n\n" +
          "The following command types will require confirmation:\n" +
          "- Delete operations (rm -r, rm -f)\n" +
          "- Disk operations (mkfs, dd, fdisk)\n" +
          "- Network scripts (curl | sh)\n" +
          "- System administration (sudo, systemctl)\n" +
          "- Destructive Git operations (push --force, reset --hard)\n" +
          "- And other dangerous operations\n\n" +
          "Safe commands (ls, cat, git status, etc.) do not require confirmation.",
        "info",
      );
    },
  });
}
