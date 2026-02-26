import { initConfig } from "./const";
import { DiscordClient } from "./discord-client";
import { RiotClient } from "./riot-client";

export class ExecutionContext {
  private static instance: ExecutionContext | undefined;
  discord: DiscordClient;
  riot: RiotClient;

  private constructor() {
    this.discord = new DiscordClient();

    this.riot = new RiotClient();
  }

  static async initialize() {
    await initConfig();
    this.instance = new ExecutionContext();
    await this.instance.discord.start();
  }

  static async destroy() {
    if (!this.instance) {
      return;
    }

    await this.instance.discord.destroy();
  }

  static getInstance() {
    if (!this.instance) {
      throw new Error("Execution context not initialized!");
    }

    return this.instance;
  }
}
