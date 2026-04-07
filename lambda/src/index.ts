import { Handler } from "aws-lambda";
import { logger } from "./logger";
import { ExecutionContext } from "./execution-context";
import { handleStatusCheck } from "./handle-status-check";

enum HandlerName {
  STATUS_CHECK = "STATUS_CHECK",
  DAILY_SUMMARY = "DAILY_SUMMARY",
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
