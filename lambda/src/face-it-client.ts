import axios, { AxiosInstance, AxiosResponse } from "axios";
import axiosRetry from "axios-retry";
import { logger } from "./logger";

export interface FinishedMatch {
  id: string;
  game: string;
  best_of: 1;
  maps_picked: {
    name: string;
  }[];
  winning_team_premade_id: string;
  factions: {
    premade_team_id: string;
    name: string;
    /**
     * If 1 map played: rounds won
     *
     * If multiple maps played: 1 of won the map 0 if list the map
     */
    match_score: number;
    won: boolean;
  }[];
  /** UTC timestamp */
  finished_time: string;
}

export interface FinishedTeamMatches {
  payload: FinishedMatch[];
}

export class FaceItClient {
  publicApiInstance: AxiosInstance;

  constructor() {
    this.publicApiInstance = axios.create();
    axiosRetry(this.publicApiInstance, {
      retries: 3,
      retryDelay: axiosRetry.exponentialDelay,
      onRetry: (retryCount, _, requestConfig) => {
        logger.warn(`Retry attempt #${retryCount} for ${requestConfig.url}`);
      },
    });
  }

  async getFinishedTeamMatches(leagueId: string, teamId: string) {
    try {
      return (
        await this.publicApiInstance.get<FinishedTeamMatches>(
          `https://www.faceit.com/api/team-leagues/v2/matches?championship_ids=${leagueId}&entityId=${teamId}&entityType=PREMADE_TEAM&status=MATCH_STATUS_FINISHED`,
        )
      ).data;
    } catch (e) {
      logger.error("Failed to get current queues for RGL pugs");
      throw e;
    }
  }

  constructMatchLink(matchId: string, gameId: string) {
    return `https://www.faceit.com/en/${gameId}/room/${matchId}/scoreboard`;
  }
}
