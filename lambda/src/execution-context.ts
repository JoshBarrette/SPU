import { initConfig } from "./const";
import { DiscordClient } from "./discord-client";
import { SpuDynamo } from "./dynamo-client";
import { RiotClient } from "./riot-client";

export class ExecutionContext {
  private static instance: ExecutionContext | undefined;

  private constructor(
    public readonly discord: DiscordClient,
    public readonly riot: RiotClient,
    public readonly dynamo: SpuDynamo,
  ) {}

  static async initialize() {
    await initConfig();
    this.instance = new ExecutionContext(
      new DiscordClient(),
      new RiotClient(),
      new SpuDynamo(),
    );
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
