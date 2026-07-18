import { DateTime } from "luxon";
import { ExecutionContext } from "./execution-context";
import { QueueName } from "./rgl-client";
import { SpuConfig } from "./const";

const FIVE_MINUTES_SECONDS = 60 * 5;

export async function handleRglPug() {
  const now = DateTime.now();
  const { rgl, discord } = ExecutionContext.getInstance();
  const queues = await rgl.getCurrentQueues();

  // const currentCaptainPug = queues.currentPugs.find(
  //   (item) => item.queueName === QueueName.HL_CAPTAIN && !item.endAt,
  // );
  // const currentOpenPug = queues.currentPugs.find(
  //   (item) => item.queueName === QueueName.HL_OPEN && !item.endAt,
  // );
  const currentExperiencedPug = queues.currentPugs.find(
    (item) => item.queueName === QueueName.HL_EXPERIENCED && !item.endAt,
  );

  for (const pug of [
    // currentCaptainPug,
    // currentOpenPug,
    currentExperiencedPug,
  ]) {
    if (!pug || !pug.ipport || !pug.password) continue;
    const timeDifference = DateTime.fromISO(pug.gameStartAt)
      .diff(now)
      .as("seconds");
    if (timeDifference * -1 >= FIVE_MINUTES_SECONDS) {
      continue;
    }

    await discord.sendMessageToChannel(
      SpuConfig.notificationDiscordChannel,
      `An ${pug.queueName} RGL pug has started, connect info: connect ${pug.ipport}; password ${pug.password};`,
    );
  }
}
