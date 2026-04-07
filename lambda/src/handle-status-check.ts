import { DateTime } from "luxon";
import { ExecutionContext } from "./execution-context";
import { SpuConfig } from "./const";
import { logger } from "./logger";
import { CounterName } from "./dynamo-client";

export async function handleStatusCheck() {
  const { riot, discord, dynamo } = ExecutionContext.getInstance();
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
  await dynamo.writeFinishedMatch(spuMatchInfo);
  const currentStreak = await dynamo.incrementStreakCounters(
    spuMatchInfo.puuid,
    spuMatchInfo.win,
  );
  logger.info(
    `Current ${spuMatchInfo.win ? CounterName.WIN : CounterName.LOSE} streak is ${currentStreak}`,
  );

  const baseMessage =
    `Spu just ${spuMatchInfo.win ? "won" : "lost"} a ranked match as ${spuMatchInfo.championName}, ` +
    `K/D/A: ${spuMatchInfo.kills}/${spuMatchInfo.deaths}/${spuMatchInfo.assists}.`;
  let rankSuffix: string;
  if (spuRank) {
    rankSuffix = ` His current rank is ${spuRank.tier} ${spuRank.rank} with ${spuRank.leaguePoints} LP.`;
  } else {
    rankSuffix = " Spu is not currently ranked.";
  }

  await discord.sendMessageToChannel(
    SpuConfig.notificationDiscordChannel,
    baseMessage + rankSuffix,
  );
}
