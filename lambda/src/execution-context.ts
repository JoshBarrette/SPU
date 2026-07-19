import { initConfig } from "./const";
import { DiscordClient } from "./discord-client";
import { SpuDynamo } from "./dynamo-client";
import { FaceItClient } from "./face-it-client";
import { RglClient } from "./rgl-client";
import { RiotClient } from "./riot-client";

export class ExecutionContext {
  private static instance: ExecutionContext | undefined;

  private constructor(
    public readonly discord: DiscordClient,
    public readonly riot: RiotClient,
    public readonly dynamo: SpuDynamo,
    public readonly rgl: RglClient,
    public readonly faceIt: FaceItClient,
  ) {}

  static async initialize() {
    await initConfig();
    this.instance = new ExecutionContext(
      new DiscordClient(),
      new RiotClient(),
      new SpuDynamo(),
      new RglClient(),
      new FaceItClient(),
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
