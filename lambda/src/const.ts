import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

const isProduction = process.env.STACK_ENV === "prod";

export const SpuConfig = {
  riotIdsToCheck: [
    "DaqH7Hc3MxZg9Rqm_t_OLLtIXo_loCsodCGI7Mn9XSPhm43-ubI2VZaJMreQulVYY7UMb3vl6eMEtg", // pajaro#6408
  ],
  faceItTeam: {
    leagueId: "9588d514-014c-431d-aba4-5d0763d16aa6",
    teamId: "b325c6a8-d023-44b7-b63a-0e23b9b17711",
  },
  discordTokenSecretName: process.env.DISCORD_TOKEN_SECRET_NAME!,
  riotApiKeySecretName: process.env.RIOT_API_KEY_SECRET_NAME!,
  discordToken: "replaced",
  riotApiKey: "replaced",
  notificationDiscordChannel: isProduction
    ? "1378176849732960307" // GC general
    : "621134150140821516", // aaa general
  dynamo: {
    matchHistoryTableName: process.env.MATCH_HISTORY_TABLE_NAME!,
    matchStreakTableName: process.env.MATCH_STREAK_TABLE_NAME!,
  },
};

export async function initConfig() {
  const client = new SecretsManagerClient();
  const discordToken = await client.send(
    new GetSecretValueCommand({ SecretId: SpuConfig.discordTokenSecretName }),
  );
  const riotItApiKey = await client.send(
    new GetSecretValueCommand({ SecretId: SpuConfig.riotApiKeySecretName }),
  );

  SpuConfig.discordToken = discordToken.SecretString!;
  SpuConfig.riotApiKey = riotItApiKey.SecretString!;
}
