import { DateTime } from "luxon";
import { ExecutionContext } from "./execution-context";
import { SpuConfig } from "./const";
import { logger } from "./logger";

const FIVE_MINUTES_SECONDS = 60 * 5;

export async function handleFaceItLeagueStatus() {
  const { discord, faceIt } = ExecutionContext.getInstance();

  const recentMatches = await faceIt.getFinishedTeamMatches(
    SpuConfig.faceItTeam.leagueId,
    SpuConfig.faceItTeam.teamId,
  );
  const recentMatch = recentMatches.payload[0];
  const matchEndTime = DateTime.fromISO(recentMatch.finished_time);
  const diffSeconds = matchEndTime.diffNow().as("seconds");
  if (diffSeconds < FIVE_MINUTES_SECONDS) {
    logger.info("No recent FaceIT matches, returning...");
    return;
  }

  const didWin =
    recentMatch.winning_team_premade_id === SpuConfig.faceItTeam.teamId;
  const maps = recentMatch.maps_picked.map((m) => m.name);
  let mapsString: string;
  if (maps.length === 1) {
    mapsString = maps[0];
  } else {
    mapsString =
      maps.slice(0, maps.length - 1).join(", ") +
      `, and ${maps[maps.length - 1]}`;
  }
  const teamScore = recentMatch.factions.find(
    (f) => f.premade_team_id === SpuConfig.faceItTeam.teamId,
  )!.match_score;
  const opponentScore = recentMatch.factions.find(
    (f) => f.premade_team_id !== SpuConfig.faceItTeam.teamId,
  )!.match_score;

  let message = `LockIn Syndrome just ${didWin ? "won" : "lost"} a match ${teamScore}-${opponentScore} on ${mapsString}`;
  message += `\nMatch page: ${faceIt.constructMatchLink(recentMatch.id, recentMatch.game)}`;

  await discord.sendMessageToChannel(
    SpuConfig.notificationDiscordChannel,
    message,
  );
}
