import {
  Duration,
  RemovalPolicy,
  SecretValue,
  Stack,
  StackProps,
} from "aws-cdk-lib";
import { AttributeType, Table } from "aws-cdk-lib/aws-dynamodb";
import { Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { CfnSchedule } from "aws-cdk-lib/aws-scheduler";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import { config } from "dotenv";
import path = require("path");
config();

enum HandlerName {
  STATUS_CHECK = "STATUS_CHECK",
  DAILY_SUMMARY = "DAILY_SUMMARY",
}

export class SpuStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const environment =
      this.node.tryGetContext("env") === "prod" ? "prod" : "non";
    const environmentPascal =
      this.node.tryGetContext("env") === "prod" ? "Prod" : "Non";

    const discordSecret = new Secret(
      this,
      `SpuDiscordSecret${environmentPascal}`,
      {
        secretName: `spu-discord-token-${environment}`,
        secretStringValue: SecretValue.unsafePlainText(
          process.env.DISCORD_TOKEN!,
        ),
      },
    );
    const riotSecret = new Secret(this, `SpuRiotSecret${environmentPascal}`, {
      secretName: `spu-riot-api-key-${environment}`,
      secretStringValue: SecretValue.unsafePlainText(process.env.RIOT_API_KEY!),
    });

    const matchHistoryTable = new Table(
      this,
      `SpuMatchHistoryTable${environmentPascal}`,
      {
        tableName: `SpuMatchHistoryTable${environmentPascal}`,
        partitionKey: {
          name: "match_date",
          type: AttributeType.STRING,
        },
        sortKey: {
          name: "created",
          type: AttributeType.STRING,
        },
        maxReadRequestUnits: 5,
        maxWriteRequestUnits: 5,
        removalPolicy: RemovalPolicy.DESTROY,
      },
    );

    const matchStreakTable = new Table(
      this,
      `SpuMatchStreakTable${environmentPascal}`,
      {
        tableName: `SpuMatchStreakTable${environmentPascal}`,
        partitionKey: {
          name: "player_id",
          type: AttributeType.STRING,
        },
        sortKey: {
          name: "counter_name",
          type: AttributeType.STRING,
        },
        maxReadRequestUnits: 5,
        maxWriteRequestUnits: 5,
        removalPolicy: RemovalPolicy.DESTROY,
      },
    );

    const spuStatusCheckFunction = new NodejsFunction(
      this,
      `SpuLambdaStatusCheck${environmentPascal}`,
      {
        entry: path.join(__dirname, "../lambda/src/index.ts"),
        handler: "handler",
        runtime: Runtime.NODEJS_22_X,
        bundling: {
          minify: true,
          sourceMap: true,
          target: "es2022",
        },
        timeout: Duration.seconds(10),
        environment: {
          HANDLER_NAME: HandlerName.STATUS_CHECK,
          DISCORD_TOKEN_SECRET_NAME: discordSecret.secretName,
          RIOT_API_KEY_SECRET_NAME: riotSecret.secretName,
          MATCH_HISTORY_TABLE_NAME: matchHistoryTable.tableName,
          MATCH_STREAK_TABLE_NAME: matchStreakTable.tableName,
          STACK_ENV: environment,
        },
      },
    );
    discordSecret.grantRead(spuStatusCheckFunction);
    riotSecret.grantRead(spuStatusCheckFunction);
    matchHistoryTable.grantReadWriteData(spuStatusCheckFunction);
    matchStreakTable.grantReadWriteData(spuStatusCheckFunction);

    const spuStatusCheckSchedulerRole = new Role(
      this,
      `SchedulerInvokeSpuStatusCheckFunctionRole${environmentPascal}`,
      {
        assumedBy: new ServicePrincipal("scheduler.amazonaws.com"),
      },
    );
    spuStatusCheckFunction.grantInvoke(spuStatusCheckSchedulerRole);

    new CfnSchedule(
      this,
      `SpuStatusCheckFunctionSchedule${environmentPascal}`,
      {
        flexibleTimeWindow: {
          mode: "OFF",
        },
        scheduleExpression: "cron(0/5 * * * ? *)",
        target: {
          arn: spuStatusCheckFunction.functionArn,
          roleArn: spuStatusCheckSchedulerRole.roleArn,
        },
      },
    );
  }
}
