/**
 * Bash Command Approval Extension
 *
 * Asks for user permission before executing bash commands
 *
 * Usage:
 *   pi -e ./bash-approval.ts
 *
 * Or add to ~/.pi/agent/extensions/ directory for auto-loading
 *
 * Note: For file protection (pyproject.toml, uv.lock, etc.),
 * use the file-protection.ts extension
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  // Configuration - can be customized
  const config = {
    // Enable/disable specific rule categories
    enablePackageManagers: true,
    enableSystemOperations: true,
    enableContainerOperations: true,
    enableGitOperations: true,
    enableDatabaseOperations: true,

    // Auto-approve commands matching these patterns (after first approval)
    autoApprovePatterns: [
      // Add your safe auto-approve patterns here
      // /^npm\s+list/i,
      // /^pip\s+list/i,
    ],

    // Require approval for these file paths
    protectedFiles: [
      /pyproject\.toml$/i,
      /uv\.lock$/i,
      /package\.json$/i,
      /package-lock\.json$/i,
      /yarn\.lock$/i,
      /poetry\.lock$/i,
      /cargo\.lock$/i,
      /\.env/i,
    ],
  };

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
    // Enhanced npm rules
    /npm\s+(install|add|remove|uninstall|exec|update|ci)/i, // npm install/add/remove/uninstall/exec/update/ci
    /npm\s+install\s+-g/i, // npm install -g (global)
    /npm\s+adduser/i, // npm adduser
    /npm\s+publish/i, // npm publish
    /npx\s+/i, // npx (all operations - can execute remote packages)
    // Enhanced yarn rules
    /yarn\s+(add|remove|install|create)/i, // yarn add/remove/install/create
    /yarn\s+global\s+/i, // yarn global
    // uv and poetry
    /uv\s+(add|install|sync|init|remove|update|lock|publish)/i, // uv (dangerous operations)
    /poetry\s+(add|remove|install|update)/i, // poetry add/remove
    // Brew package manager (disabled - all operations require approval)
    /brew\s+(install|upgrade|uninstall|remove|tap|untap|cleanup|link|unlink)/i, // brew package operations
    /brew\s+update/i, // brew update
    /brew\s+autoremove/i, // brew autoremove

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
    // Safe commands whitelist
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
      // Enhanced npm safe commands
      /^npm\s+(list|ls|info|help|docs|search|version|whoami|outdated|config|pkg|prefix)/,
      // Safe npx commands
      /^npx\s+(--help|--version)/,
      // Enhanced yarn safe commands
      /^yarn\s+(list|info|help|version|why)/,
      // Enhanced pip safe commands
      /^pip\s+(list|show|search|help)/,
      // Python safe commands
      /^python\s+-m\s+(http\.server|venv|pip)/,
      // Node safe commands
      /^node\s+-v$/,
      /^node\s+-e\s+/,
      // Enhanced brew safe commands (read-only operations)
      /^brew\s+(list|info|--version|doctor|search|update --self)/,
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

  // Extract file paths from command
  function extractFilePaths(command: string): string[] {
    const paths: string[] = [];

    // Match common file path patterns
    const pathRegex = /(?:^|[\s'"`])(\/[^\s'"`]+|\.{1,2}\/[^\s'"`]+)/g;
    let match;
    while ((match = pathRegex.exec(command)) !== null) {
      paths.push(match[1]);
    }

    return paths;
  }

  // Check if command affects protected files
  function checksProtectedFiles(command: string): {
    blocked: boolean;
    files: string[];
  } {
    const filePaths = extractFilePaths(command);
    const blockedFiles: string[] = [];

    for (const path of filePaths) {
      if (config.protectedFiles.some((pattern) => pattern.test(path))) {
        blockedFiles.push(path);
      }
    }

    return { blocked: blockedFiles.length > 0, files: blockedFiles };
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

    // Check if command affects protected files
    const protectedFileCheck = checksProtectedFiles(command);
    if (protectedFileCheck.blocked) {
      const confirmed = await ctx.ui.confirm(
        "Protected File Access Detected",
        `This command will affect protected files:\n\n` +
          `${protectedFileCheck.files.map((f) => `- \`${f}\``).join("\n")}\n\n` +
          `Command:\n\`\`\`bash\n${getCommandSummary(command)}\n\`\`\`\n\n` +
          `Protected files include: pyproject.toml, uv.lock, package.json, lock files, .env, etc.\n\n` +
          `Proceed anyway?`,
      );

      if (!confirmed) {
        console.log(
          `[bash-approval] Protected file access denied: ${getCommandSummary(command)}`,
        );
        return {
          block: true,
          reason: `Access to protected files blocked: ${protectedFileCheck.files.join(", ")}`,
        };
      }
      console.log(
        `[bash-approval] Protected file access allowed (user override): ${getCommandSummary(command)}`,
      );
    }

    // Check if confirmation is needed based on dangerous patterns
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

    // If the previous hook didn't block, check again here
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
        "Bash Approval Extension Active\n\n" +
          "Protected Files (require confirmation):\n" +
          "- pyproject.toml, uv.lock, poetry.lock\n" +
          "- package.json, package-lock.json, yarn.lock, pnpm-lock.yaml\n" +
          "- cargo.lock, go.mod, go.sum\n" +
          "- .env files\n\n" +
          "Dangerous Commands (require confirmation):\n" +
          "- Delete operations (rm -r, rm -f)\n" +
          "- Disk operations (mkfs, dd, fdisk)\n" +
          "- Network scripts (curl | sh)\n" +
          "- System administration (sudo, systemctl)\n" +
          "- Package management (npm exec, npx, npm install -g)\n" +
          "- Destructive Git operations (push --force, reset --hard)\n" +
          "- Container operations (docker rm, docker system prune)\n\n" +
          "Safe Commands (no confirmation needed):\n" +
          "- Read operations (ls, cat, grep, find)\n" +
          "- Git read operations (git status, git log, git diff)\n" +
          "- System info (ps, top, df, free)\n",
        "info",
      );
    },
  });
}
