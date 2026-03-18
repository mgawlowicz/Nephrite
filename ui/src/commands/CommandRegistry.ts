import { Command } from "./types";

class CommandRegistry {
    private commands = new Map<string, Command>();

    register(command: Command) {
        if (this.commands.has(command.id)) {
            console.warn(`Command override: ${command.id}`);
        }
        this.commands.set(command.id, command);
    }

    get(id: string): Command | undefined {
        return this.commands.get(id);
    }

    getAll(): Command[] {
        return Array.from(this.commands.values());
    }

    execute(id: string, context: Parameters<Command["execute"]>[0]) {
        const cmd = this.get(id);
        if (cmd) {
            if (cmd.isEnabled && !cmd.isEnabled(context)) {
                return;
            }
            void cmd.execute(context);
        } else {
            console.warn(`Command not found: ${id}`);
        }
    }
}

export const commandRegistry = new CommandRegistry();
