import axios, { AxiosError, AxiosInstance, AxiosResponse } from "axios";
import { SpuConfig } from "./const";
import { logger } from "./logger";
import axiosRetry from "axios-retry";

interface RiotPlayer {
  puuid: string;
  gameName: string;
  tagLine: string;
}

interface RiotCurrentGame {
  gameId: number;
  gameType: string;
  gameStartTime: number;
  mapId: number;
  gameLength: number;
  platformId: string;
  gameMode: string;
  bannedChampions: unknown[];
  gameQueueConfigId: number;
  observers: unknown;
  participants: unknown[];
}

export interface RiotPlayerElo {
  leagueId: string;
  puuid: string;
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  hotStreak: boolean;
  veteran: boolean;
  freshBlood: boolean;
  inactive: boolean;
  miniSeries: unknown;
}

export interface RiotMatchParticipant {
  puuid: string;
  lane: string;
  championName: string;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
}

export interface RiotMatch {
  info: {
    endOfGameResult: string;
    gameCreation: number;
    gameDuration: number;
    gameEndTimestamp: number;
    gameId: number;
    gameMode: string;
    gameName: string;
    gameStartTimestamp: number;
    gameType: string;
    gameVersion: string;
    mapId: number;
    /** If is `420` then it is ranked solo/duo */
    queueId: number;
    participants: RiotMatchParticipant[];
  };
}

export class RiotClient {
  apiKeyInstance: AxiosInstance;

  constructor() {
    this.apiKeyInstance = axios.create({
      headers: {
        "X-Riot-Token": SpuConfig.riotApiKey,
        Accept: "application/json",
      },
    });
    axiosRetry(this.apiKeyInstance, {
      retries: 3,
      retryDelay: axiosRetry.exponentialDelay,
      retryCondition: (error) => {
        return error.status !== 404;
      },
      onRetry: (retryCount, _, requestConfig) => {
        logger.warn(`Retry attempt #${retryCount} for ${requestConfig.url}`);
      },
    });
  }

  async getCurrentGameByPlayerId(playerId: string) {
    try {
      return (
        await this.apiKeyInstance.get<RiotCurrentGame>(
          `https://na1.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${playerId}`,
        )
      ).data;
    } catch (e) {
      if ((e as AxiosError).status === 404) {
        return undefined;
      }
      logger.error("Failed to get current match by playerId");
      throw e;
    }
  }

  async getRecentMatchesByPlayerId(playerId: string) {
    try {
      return (
        await this.apiKeyInstance.get<string[]>(
          `https://americas.api.riotgames.com/lol/match/v5/matches/by-puuid/${playerId}/ids?start=0&count=1`,
        )
      ).data;
    } catch (e) {
      logger.error("Failed to get matches by playerId");
      throw e;
    }
  }

  async getMatchByMatchId(matchId: string) {
    try {
      return (
        await this.apiKeyInstance.get<RiotMatch>(
          `https://americas.api.riotgames.com/lol/match/v5/matches/${matchId}`,
        )
      ).data;
    } catch (e) {
      logger.error("Failed to get match by playerId");
      throw e;
    }
  }

  async getPlayerEloByPlayerId(playerId: string) {
    try {
      return (
        await this.apiKeyInstance.get<RiotPlayerElo[]>(
          `https://na1.api.riotgames.com/lol/league/v4/entries/by-puuid/${playerId}`,
        )
      ).data;
    } catch (e) {
      logger.error("Failed to get elo by playerId");
      throw e;
    }
  }
}
