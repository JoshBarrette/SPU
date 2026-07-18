import { DateTime } from "luxon";
import { ExecutionContext } from "./execution-context";
import { SpuConfig } from "./const";
import { logger } from "./logger";
import { CounterName } from "./dynamo-client";
import { RiotMatchParticipant, RiotPlayerElo } from "./riot-client";

enum StreakIcon {
  WIN = "🟩",
  LOSE = "🟥",
}

function buildStatusCheckMessage(
  matchInfo: RiotMatchParticipant,
  streak: { count: number; didWin: boolean },
  rank?: RiotPlayerElo,
) {
  const baseMessage =
    `Spu just ${matchInfo.win ? "won" : "lost"} a ranked match as ${matchInfo.championName}, ` +
    `K/D/A: ${matchInfo.kills}/${matchInfo.deaths}/${matchInfo.assists}.`;

  let rankSuffix: string;
  if (rank) {
    rankSuffix = ` His current rank is ${rank.tier} ${rank.rank} with ${rank.leaguePoints} LP.`;
  } else {
    rankSuffix = " Spu is not currently ranked.";
  }

  const streakIcon = streak.didWin ? StreakIcon.WIN : StreakIcon.LOSE;
  const streakString = `\nCurrent streak: ${Array.from({ length: streak.count }, () => streakIcon).join("")}`;

  return baseMessage + rankSuffix + streakString;
}

export async function handleStatusCheck() {
  const { riot, discord, dynamo } = ExecutionContext.getInstance();
  const nowMillis = DateTime.now().toMillis();
  const fiveMinuteMillis = 5 * 60 * 1000;

  const spuId = SpuConfig.riotIdsToCheck[0];
  const recentMatchIds = await riot.getRecentMatchesByPlayerId(spuId);
  const lastMatch = await riot.getMatchByMatchId(recentMatchIds[0]);

  const matchWasRemake = lastMatch.info.participants.every(
    (participant) => !participant.win,
  );
  if (lastMatch.info.gameEndTimestamp < nowMillis - fiveMinuteMillis) {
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

  await discord.sendMessageToChannel(
    SpuConfig.notificationDiscordChannel,
    buildStatusCheckMessage(
      spuMatchInfo,
      { count: currentStreak, didWin: spuMatchInfo.win },
      spuRank,
    ),
  );
}
