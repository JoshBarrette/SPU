import { Handler } from "aws-lambda";
import { logger } from "./logger";
import { ExecutionContext } from "./execution-context";
import { SpuConfig } from "./const";
import { DateTime } from "luxon";

enum HandlerName {
  STATUS_CHECK = "STATUS_CHECK",
  DAILY_SUMMARY = "DAILY_SUMMARY",
}

async function handleStatusCheck() {
  const { riot, discord } = ExecutionContext.getInstance();
  const now = DateTime.now().toMillis();
  const fiveMinuteMillis = 5 * 60 * 1000;
  const spuId = SpuConfig.riotIdsToCheck[0];

  const recentMatchIds = await riot.getRecentMatchesByPlayerId(spuId);
  const lastMatch = await riot.getMatchByMatchId(recentMatchIds[0]);
  const matchWasRemake = lastMatch.info.participants.every(
    (participant) => !participant.win,
  );
  if (lastMatch.info.gameEndTimestamp < now - fiveMinuteMillis) {
    logger.info("No recent matches, exiting...");
    return;
  } else if (lastMatch.info.queueId !== 420) {
    logger.info("Recent match is not a ranked match, exiting...");
    return;
  } else if (matchWasRemake) {
    logger.info("Recent ranked match was a remake, exiting...");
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
}

export const handler: Handler = async () => {
  const handlerName = process.env.HANDLER_NAME;
  logger.info(`Starting handling for ${handlerName} handler`);
  try {
    await ExecutionContext.initialize();

    switch (handlerName as HandlerName) {
      case HandlerName.STATUS_CHECK: {
        await handleStatusCheck();
        break;
      }
      case HandlerName.DAILY_SUMMARY:
      default:
        logger.error(`Unknown handler received: ${handlerName}`);
    }
  } catch (e) {
    logger.error(
      { message: (e as Error).message, errorName: (e as Error).name },
      "Encountered an error",
    );
  } finally {
    logger.info(`Finalizing handling of ${handlerName} handler`);
    await ExecutionContext.destroy();
  }
};
