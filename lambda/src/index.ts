import { Handler } from "aws-lambda";
import { logger } from "./logger";
import { ExecutionContext } from "./execution-context";
import { SpuConfig } from "./const";
import { DateTime } from "luxon";

export const handler: Handler = async () => {
  logger.info("Starting");
  try {
    const now = DateTime.now().toMillis();
    const fiveMinuteMillis = 5 * 60 * 1000;
    await ExecutionContext.initialize();
    const { riot, discord } = ExecutionContext.getInstance();
    const spuId = SpuConfig.riotIdsToCheck[0];

    const recentMatchIds = await riot.getRecentMatchesByPlayerId(spuId);
    const lastMatch = await riot.getMatchByMatchId(recentMatchIds[0]);
    if (lastMatch.info.gameEndTimestamp < now - fiveMinuteMillis) {
      logger.info("No recent matches");
      return;
    } else if (lastMatch.info.queueId !== 420) {
      logger.info("Recent match is not a ranked match");
      return;
    }

    const spuMatchInfo = lastMatch.info.participants.find(
      (participant) => participant.puuid === spuId,
    )!;
    const spuRank = (await riot.getPlayerEloByPlayerId(spuId)).find(
      (rankItem) => rankItem.queueType === "RANKED_SOLO_5x5",
    );
    const baseMessage =
      `Spu just ${spuMatchInfo.win ? "won" : "lost"} a ranked match as ${spuMatchInfo.championName}, ` +
      `K/D/A: ${spuMatchInfo.kills}/${spuMatchInfo.deaths}/${spuMatchInfo.assists}.`;
    const messageToSend =
      baseMessage +
      (spuRank
        ? ` His current rank is ${spuRank.tier} ${spuRank.rank} with ${spuRank.leaguePoints} LP.`
        : " He is not currently ranked");
    await discord.sendMessageToChannel(
      SpuConfig.notificationDiscordChannel,
      messageToSend,
    );

    // const currentMatch = await riot.getCurrentGameByPlayerId(spuId);
    // if (!currentMatch) {
    //   logger.info("No in progress match exiting");
    //   return;
    // } else if (currentMatch.gameStartTime > now - fiveMinuteMillis) {
    //   logger.info("Started a game recently");
    //   await discord.sendMessageToChannel(
    //     SpuConfig.notificationDiscordChannel,
    //     `Match Finished!`,
    //   );
    // }
  } catch (e) {
    logger.error(
      { message: (e as Error).message, errorName: (e as Error).name },
      "Encountered an error",
    );
  } finally {
    logger.info("Finalizing");
    await ExecutionContext.destroy();
  }
};
