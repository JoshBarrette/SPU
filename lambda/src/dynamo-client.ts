import {
  ConditionalCheckFailedException,
  DynamoDB,
} from "@aws-sdk/client-dynamodb";
import { DynamoDBDocument } from "@aws-sdk/lib-dynamodb";
import { DateTime } from "luxon";
import { RiotMatchParticipant } from "./riot-client";
import { SpuConfig } from "./const";
import { logger } from "./logger";

export interface RecentMatchItem {
  /** Partition key */
  match_date: string;
  /** Sort key */
  created: string;
  player_id: string;
  kills: number;
  assists: number;
  deaths: number;
  lane: string;
  champion_name: string;
}

export interface MatchStreakItem {
  /** Partition key */
  player_id: string;
  /** Sort key */
  counter_name: string;
  counter_value: number;
}

export enum CounterName {
  WIN = "win",
  LOSE = "lose",
}

export class SpuDynamo {
  dynamo: DynamoDBDocument;

  constructor() {
    this.dynamo = DynamoDBDocument.from(new DynamoDB({ region: "us-east-1" }));
  }

  async writeFinishedMatch(player: RiotMatchParticipant) {
    const currentDate = DateTime.now().setZone("UTC-5").toFormat("yyyy/MM/dd");
    const nowIsoString = DateTime.now().toUTC().toISO();

    try {
      await this.dynamo.put({
        TableName: SpuConfig.dynamo.matchHistoryTableName,
        Item: {
          match_date: currentDate,
          slug: `${player.puuid}#${nowIsoString}`,
          created: nowIsoString,
          player_id: player.puuid,
          kills: player.kills,
          assists: player.assists,
          deaths: player.deaths,
          lane: player.lane,
          champion_name: player.championName,
        },
      });
      logger.info(
        `Successfully stored finished match for player: ${player.puuid}`,
      );
    } catch (e) {
      logger.error(
        { errorMessage: (e as Error).message, errorName: (e as Error).name },
        `Failed to store finished match for player: ${player.puuid}`,
      );
    }
  }

  async getFinishedMatchesByDate(playerId: string, date: DateTime) {
    const queryDate = date.setZone("UTC-6").toFormat("yyyy/MM/dd");

    try {
      const items =
        (
          await this.dynamo.query({
            TableName: SpuConfig.dynamo.matchHistoryTableName,
            KeyConditionExpression:
              "match_date = :matchDate AND begins_with(slug, :playerId)",
            ExpressionAttributeValues: {
              ":matchDate": queryDate,
              ":playerId": playerId,
            },
          })
        ).Items ?? [];

      return items as RecentMatchItem[];
    } catch (e) {
      const errorMessage = `Failed to get matches for date: ${queryDate}`;
      logger.error(
        { errorMessage: (e as Error).message, errorName: (e as Error).name },
        errorMessage,
      );
      throw new Error(errorMessage);
    }
  }

  private async seedStreakCounterValues(playerId: string) {
    try {
      await this.dynamo.put({
        TableName: SpuConfig.dynamo.matchStreakTableName,
        Item: {
          player_id: playerId,
          counter_name: CounterName.WIN,
          counter_value: 0,
        },
        ConditionExpression:
          "attribute_not_exists(player_id) AND attribute_not_exists(counter_name)",
      });
    } catch (e) {
      if (!(e instanceof ConditionalCheckFailedException)) {
        const errorMessage = `Failed to seed win streak atomic counter for playerId: ${playerId}`;
        logger.error(
          { errorMessage: (e as Error).message, errorName: (e as Error).name },
          errorMessage,
        );
        throw new Error(errorMessage);
      }
    }

    try {
      await this.dynamo.put({
        TableName: SpuConfig.dynamo.matchStreakTableName,
        Item: {
          player_id: playerId,
          counter_name: CounterName.LOSE,
          counter_value: 0,
        },
        ConditionExpression:
          "attribute_not_exists(player_id) AND attribute_not_exists(counter_name)",
      });
    } catch (e) {
      if (!(e instanceof ConditionalCheckFailedException)) {
        const errorMessage = `Failed to seed lose streak atomic counter for playerId: ${playerId}`;
        logger.error(
          { errorMessage: (e as Error).message, errorName: (e as Error).name },
          errorMessage,
        );
        throw new Error(errorMessage);
      }
    }
  }

  async incrementStreakCounters(playerId: string, didWin: boolean) {
    await this.seedStreakCounterValues(playerId);

    let incrementCounter: CounterName;
    let resetCounter: CounterName;
    if (didWin) {
      incrementCounter = CounterName.WIN;
      resetCounter = CounterName.LOSE;
    } else {
      incrementCounter = CounterName.LOSE;
      resetCounter = CounterName.WIN;
    }

    try {
      await this.dynamo.update({
        TableName: SpuConfig.dynamo.matchStreakTableName,
        Key: {
          player_id: playerId,
          counter_name: resetCounter,
        },
        UpdateExpression: "SET counter_value = :zero",
        ExpressionAttributeValues: {
          ":zero": 0,
        },
      });
    } catch (e) {
      const errorMessage = `Failed to reset ${resetCounter} streak atomic counter for playerId: ${playerId}`;
      logger.error(
        { errorMessage: (e as Error).message, errorName: (e as Error).name },
        errorMessage,
      );
      throw new Error(errorMessage);
    }

    try {
      const updateResult = await this.dynamo.update({
        TableName: SpuConfig.dynamo.matchStreakTableName,
        Key: {
          player_id: playerId,
          counter_name: incrementCounter,
        },
        UpdateExpression: "ADD counter_value :inc",
        ExpressionAttributeValues: {
          ":inc": 1,
        },
        ReturnValues: "UPDATED_NEW",
      });

      return (updateResult.Attributes as MatchStreakItem).counter_value;
    } catch (e) {
      const errorMessage = `Failed to increment ${incrementCounter} streak atomic counter for playerId: ${playerId}`;
      logger.error(
        { errorMessage: (e as Error).message, errorName: (e as Error).name },
        errorMessage,
      );
      throw new Error(errorMessage);
    }
  }
}
