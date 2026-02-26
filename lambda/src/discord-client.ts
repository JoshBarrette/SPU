import {
  Channel,
  Client,
  GatewayIntentBits,
  SendableChannels,
} from "discord.js";
import { logger } from "./logger";
import { SpuConfig } from "./const";

export class DiscordClient {
  discordClient: Client;

  constructor() {
    this.discordClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
      ],
    });
  }

  async start() {
    return await this.discordClient.login(SpuConfig.discordToken);
  }

  async destroy() {
    return await this.discordClient.destroy();
  }

  async sendMessageToChannel(
    channelId: string,
    message: Parameters<SendableChannels["send"]>[0],
  ): Promise<ReturnType<SendableChannels["send"]> | void> {
    logger.info(
      { channelId, messageToSend: message },
      `Sending message to channel with ID: ${channelId}`,
    );

    const channel: Channel | null =
      await this.discordClient.channels.fetch(channelId);

    if (channel?.isSendable()) {
      return await channel.send(message);
    }
  }
}
