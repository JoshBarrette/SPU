import axios, { AxiosInstance } from "axios";
import axiosRetry from "axios-retry";
import { logger } from "./logger";

export enum QueueName {
  HL_CAPTAIN = "HL Captain",
  HL_OPEN = "HL Open",
  HL_EXPERIENCED = "HL Experienced",
}

interface CurrentPug {
  queueName: QueueName | string;
  gameStartAt: string;
  ipport?: string;
  password?: string;
  endAt?: string;
}

interface QueuesResponse {
  currentPugs: CurrentPug[];
}

export class RglClient {
  axiosInstance: AxiosInstance;

  constructor() {
    this.axiosInstance = axios.create({
      headers: {
        Accept: "application/json",
      },
    });
    axiosRetry(this.axiosInstance, {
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

  async getCurrentQueues() {
    try {
      return (
        await this.axiosInstance.get<QueuesResponse>(
          "https://rglpug-api-2.tf.plus/api/queues",
        )
      ).data;
    } catch (e) {
      logger.error("Failed to get current queues for RGL pugs");
      throw e;
    }
  }
}
