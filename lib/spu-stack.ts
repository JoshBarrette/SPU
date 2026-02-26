import { Duration, SecretValue, Stack, StackProps } from "aws-cdk-lib";
import { Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { CfnSchedule } from "aws-cdk-lib/aws-scheduler";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import { config } from "dotenv";
import path = require("path");
config();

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

    const spuFunction = new NodejsFunction(
      this,
      `SpuLambda${environmentPascal}`,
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
          DISCORD_TOKEN_SECRET_NAME: discordSecret.secretName,
          RIOT_API_KEY_SECRET_NAME: riotSecret.secretName,
          STACK_ENV: environment,
        },
      },
    );
    discordSecret.grantRead(spuFunction);
    riotSecret.grantRead(spuFunction);

    const spuSchedulerRole = new Role(
      this,
      `SchedulerInvokeSpuFunctionRole${environmentPascal}`,
      {
        assumedBy: new ServicePrincipal("scheduler.amazonaws.com"),
      },
    );
    spuFunction.grantInvoke(spuSchedulerRole);

    new CfnSchedule(this, `SpuFunctionSchedule${environmentPascal}`, {
      flexibleTimeWindow: {
        mode: "OFF",
      },
      scheduleExpression: "cron(0/5 * * * ? *)",
      target: {
        arn: spuFunction.functionArn,
        roleArn: spuSchedulerRole.roleArn,
      },
    });
  }
}
