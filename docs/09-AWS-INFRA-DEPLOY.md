# 09 — AWS Infrastructure & Deployment

> **Deploy something real in the first 3 hours of Day 1.** A "hello" Lambda behind the HTTP API + Cognito + an Amplify-hosted Vite page. Every later deploy is then a small diff, not a crisis.

## 1. Accounts, region, tools
- One AWS account for the team. Each member gets an **IAM Identity Center** user (or IAM user) — never share root.
- Pick **one region** and stick to it (e.g. `ap-south-1` Mumbai or `us-east-1`). Confirm all services (Amplify Hosting, Cognito, HTTP API, Lambda, DynamoDB, CloudFront) are available there.
- Install: AWS CLI v2, SAM CLI, Node 20+, Python 3.12.
- Set a **billing alarm / AWS Budget** of $10 on Day 1.

## 2. SAM template (`backend/template.yaml`)

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31
Description: EMBER FROSTBOUND backend

Parameters:
  Stage:
    Type: String
    AllowedValues: [dev, demo]
    Default: dev
  AllowedOrigins:
    Type: CommaDelimitedList
    Default: http://localhost:5173
    Description: Frontend origins for CORS (add the Amplify URL after first deploy)
  AlarmEmail:
    Type: String
    Default: ''

Conditions:
  HasAlarmEmail: !Not [!Equals [!Ref AlarmEmail, '']]
  IsDemo: !Equals [!Ref Stage, demo]

Globals:
  Function:
    Runtime: python3.12
    Architectures: [arm64]
    MemorySize: 512
    Timeout: 10
    Tracing: Active

Resources:
  # ---------- Data ----------
  GameTable:
    Type: AWS::DynamoDB::Table
    Properties:
      TableName: !Sub EmberFrostbound-${Stage}
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions:
        - { AttributeName: PK, AttributeType: S }
        - { AttributeName: SK, AttributeType: S }
      KeySchema:
        - { AttributeName: PK, KeyType: HASH }
        - { AttributeName: SK, KeyType: RANGE }
      TimeToLiveSpecification: { AttributeName: expiresAt, Enabled: true }
      PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: !If [IsDemo, true, false] }

  # ---------- Auth ----------
  UserPool:
    Type: AWS::Cognito::UserPool
    Properties:
      UserPoolName: !Sub ember-frostbound-${Stage}
      UsernameAttributes: [email]
      AutoVerifiedAttributes: [email]
      Policies:
        PasswordPolicy: { MinimumLength: 8, RequireLowercase: true, RequireNumbers: true, RequireUppercase: false, RequireSymbols: false }
      AccountRecoverySetting:
        RecoveryMechanisms: [{ Name: verified_email, Priority: 1 }]

  UserPoolClient:
    Type: AWS::Cognito::UserPoolClient
    Properties:
      UserPoolId: !Ref UserPool
      ClientName: !Sub ember-web-${Stage}
      GenerateSecret: false
      ExplicitAuthFlows: [ALLOW_USER_SRP_AUTH, ALLOW_REFRESH_TOKEN_AUTH]
      PreventUserExistenceErrors: ENABLED
      AccessTokenValidity: 1
      IdTokenValidity: 1
      RefreshTokenValidity: 30
      TokenValidityUnits: { AccessToken: hours, IdToken: hours, RefreshToken: days }

  # ---------- API ----------
  ApiAccessLogs:
    Type: AWS::Logs::LogGroup
    Properties:
      LogGroupName: !Sub /ember/${Stage}/http-api-access
      RetentionInDays: 14

  HttpApi:
    Type: AWS::Serverless::HttpApi
    Properties:
      Auth:
        DefaultAuthorizer: CognitoJwt
        Authorizers:
          CognitoJwt:
            IdentitySource: $request.header.Authorization
            JwtConfiguration:
              issuer: !Sub https://cognito-idp.${AWS::Region}.amazonaws.com/${UserPool}
              audience:
                - !Ref UserPoolClient
      CorsConfiguration:
        AllowOrigins: !Ref AllowedOrigins
        AllowHeaders: [authorization, content-type]
        AllowMethods: [GET, POST, DELETE, OPTIONS]
        MaxAge: 600
      DefaultRouteSettings:
        ThrottlingBurstLimit: 50
        ThrottlingRateLimit: 20
      AccessLogSettings:
        DestinationArn: !GetAtt ApiAccessLogs.Arn
        Format: '{"requestId":"$context.requestId","route":"$context.routeKey","status":"$context.status","latency":"$context.responseLatency","integrationError":"$context.integrationErrorMessage"}'

  ApiFunctionLogs:
    Type: AWS::Logs::LogGroup
    Properties:
      LogGroupName: !Sub /aws/lambda/ember-api-${Stage}
      RetentionInDays: 14

  ApiFunction:
    Type: AWS::Serverless::Function
    DependsOn: ApiFunctionLogs
    Properties:
      FunctionName: !Sub ember-api-${Stage}
      CodeUri: src/
      Handler: app.handler
      Environment:
        Variables:
          TABLE_NAME: !Ref GameTable
          STAGE: !Ref Stage
          POWERTOOLS_SERVICE_NAME: ember-api
          POWERTOOLS_METRICS_NAMESPACE: EmberFrostbound
          LOG_LEVEL: INFO
      Policies:
        - DynamoDBCrudPolicy: { TableName: !Ref GameTable }
      Events:
        Health:       { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /health, Method: GET, Auth: { Authorizer: NONE } } }
        Config:       { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /config, Method: GET, Auth: { Authorizer: NONE } } }
        CreatePlayer: { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /players, Method: POST } }
        GetMe:        { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /players/me, Method: GET } }
        LogActivity:  { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /activities, Method: POST } }
        ListActivity: { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /activities, Method: GET } }
        World:        { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /world, Method: GET } }
        StartRun:     { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /expeditions/{missionId}/start, Method: POST } }
        CompleteRun:  { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /expeditions/{missionId}/complete, Method: POST } }
        Creatures:    { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /creatures, Method: GET } }
        Equip:        { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /creatures/{creatureId}/equip, Method: POST } }
        Restore:      { Type: HttpApi, Properties: { ApiId: !Ref HttpApi, Path: /structures/{structureId}/restore, Method: POST } }

  # ---------- Assets ----------
  AssetsBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub ember-frostbound-assets-${Stage}-${AWS::AccountId}
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true
      CorsConfiguration:
        CorsRules:
          - { AllowedMethods: [GET, HEAD], AllowedOrigins: ['*'], AllowedHeaders: ['*'], MaxAge: 3600 }

  AssetsOAC:
    Type: AWS::CloudFront::OriginAccessControl
    Properties:
      OriginAccessControlConfig:
        Name: !Sub ember-assets-oac-${Stage}
        OriginAccessControlOriginType: s3
        SigningBehavior: always
        SigningProtocol: sigv4

  AssetsCdn:
    Type: AWS::CloudFront::Distribution
    Properties:
      DistributionConfig:
        Enabled: true
        Comment: !Sub ember-frostbound assets ${Stage}
        Origins:
          - Id: assets-s3
            DomainName: !GetAtt AssetsBucket.RegionalDomainName
            S3OriginConfig: { OriginAccessIdentity: '' }
            OriginAccessControlId: !GetAtt AssetsOAC.Id
        DefaultCacheBehavior:
          TargetOriginId: assets-s3
          ViewerProtocolPolicy: redirect-to-https
          AllowedMethods: [GET, HEAD, OPTIONS]
          CachePolicyId: 658327ea-f89d-4fab-a63d-7e88639e58f6          # Managed-CachingOptimized
          OriginRequestPolicyId: 88a5eaf4-2fd4-4709-b370-b4c650ea3fcf  # Managed-CORS-S3Origin
          ResponseHeadersPolicyId: 60669652-455b-4ae9-85a4-c4c02393f86c # Managed-SimpleCORS
        # Verify these managed policy IDs in the CloudFront console if deploy fails.

  AssetsBucketPolicy:
    Type: AWS::S3::BucketPolicy
    Properties:
      Bucket: !Ref AssetsBucket
      PolicyDocument:
        Statement:
          - Effect: Allow
            Principal: { Service: cloudfront.amazonaws.com }
            Action: s3:GetObject
            Resource: !Sub ${AssetsBucket.Arn}/*
            Condition:
              StringEquals:
                AWS:SourceArn: !Sub arn:aws:cloudfront::${AWS::AccountId}:distribution/${AssetsCdn}

  # ---------- Monitoring ----------
  AlarmTopic:
    Type: AWS::SNS::Topic
    Condition: HasAlarmEmail
    Properties:
      Subscription: [{ Protocol: email, Endpoint: !Ref AlarmEmail }]

  ApiErrorsAlarm:
    Type: AWS::CloudWatch::Alarm
    Properties:
      AlarmName: !Sub ember-api-${Stage}-errors
      Namespace: AWS/Lambda
      MetricName: Errors
      Dimensions: [{ Name: FunctionName, Value: !Ref ApiFunction }]
      Statistic: Sum
      Period: 300
      EvaluationPeriods: 1
      Threshold: 1
      ComparisonOperator: GreaterThanOrEqualToThreshold
      TreatMissingData: notBreaching
      AlarmActions: !If [HasAlarmEmail, [!Ref AlarmTopic], !Ref 'AWS::NoValue']

Outputs:
  ApiUrl:           { Value: !Sub 'https://${HttpApi}.execute-api.${AWS::Region}.amazonaws.com' }
  Region:           { Value: !Ref AWS::Region }
  UserPoolId:       { Value: !Ref UserPool }
  UserPoolClientId: { Value: !Ref UserPoolClient }
  TableName:        { Value: !Ref GameTable }
  AssetsBucketName: { Value: !Ref AssetsBucket }
  AssetsUrl:        { Value: !Sub 'https://${AssetsCdn.DomainName}' }
```

Notes:
- **One Lambda** serves all routes; explicit routes (not `ANY /{proxy+}`) keep CORS preflight and auth predictable.
- `DynamoDBCrudPolicy` covers the item actions used inside `TransactWriteItems` (there is no separate IAM action for transactions).
- `Tracing: Active` gives X-Ray traces for free debugging; remove if it causes trouble.
- Cognito's default email sender has a **small daily sending quota** — fine for a hackathon; create the judge demo account early and confirm it manually in the console if needed.

`backend/samconfig.toml`
```toml
version = 0.1
[dev.deploy.parameters]
stack_name = "ember-frostbound-dev"
resolve_s3 = true
capabilities = "CAPABILITY_IAM"
parameter_overrides = "Stage=dev AllowedOrigins=http://localhost:5173"
confirm_changeset = false

[demo.deploy.parameters]
stack_name = "ember-frostbound-demo"
resolve_s3 = true
capabilities = "CAPABILITY_IAM"
parameter_overrides = "Stage=demo AllowedOrigins=https://main.dXXXXXXXX.amplifyapp.com"
confirm_changeset = true
```
Deploy: `sam build && sam deploy --config-env dev` (or `demo`). Use `--parameter-overrides` to change `AllowedOrigins` once the Amplify URL exists.

## 3. Frontend on Amplify Hosting

`amplify.yml` (repo root — monorepo with `frontend/` as app root)
```yaml
version: 1
applications:
  - appRoot: frontend
    frontend:
      phases:
        preBuild:
          commands:
            - npm ci
        build:
          commands:
            - npm run build
      artifacts:
        baseDirectory: dist
        files:
          - '**/*'
      cache:
        paths:
          - node_modules/**/*
```

Console steps:
1. Amplify → **Create new app** → **Host web app** → GitHub → pick repo + `main`.
2. Tick "My app is a monorepo", app root `frontend` (Amplify sets `AMPLIFY_MONOREPO_APP_ROOT=frontend`).
3. **Environment variables:** `VITE_API_URL`, `VITE_AWS_REGION`, `VITE_USER_POOL_ID`, `VITE_USER_POOL_CLIENT_ID`, `VITE_ASSET_BASE_URL` (from SAM outputs for the **demo** stack on `main`; dev stack on preview branches).
4. **Rewrites and redirects** (SPA routing — required or deep links 404):
   - Source: `</^[^.]+$|\.(?!(css|gif|ico|jpg|jpeg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|mp3|ogg|wav)$)([^.]+$)/>`
   - Target: `/index.html` · Type: `200 (Rewrite)`
5. Save & deploy. Copy the `https://main.<id>.amplifyapp.com` URL → add to `AllowedOrigins` → `sam deploy`.

> Vite inlines `VITE_*` at **build time**. Changing an env var in Amplify requires a **redeploy**.

## 4. Uploading game assets to S3
```bash
BUCKET=$(aws cloudformation describe-stacks --stack-name ember-frostbound-dev \
  --query "Stacks[0].Outputs[?OutputKey=='AssetsBucketName'].OutputValue" --output text)
aws s3 sync assets/game s3://$BUCKET/game --delete --cache-control "public,max-age=86400"
```
Set `VITE_ASSET_BASE_URL` to the `AssetsUrl` output + `/`. After re-uploading a file with the same name, either rename it (`crystal.v2.png`) or create a CloudFront invalidation: `aws cloudfront create-invalidation --distribution-id <id> --paths "/game/*"`.

**Fallback (if CloudFront/CORS bites on Day 2):** set `VITE_ASSET_BASE_URL=/` and ship assets from `frontend/public/game/`. Keep S3 for structure/creature art only. Document whichever you used.

## 5. CloudWatch — what to watch during the demo
| Where | What |
|---|---|
| Logs → `/aws/lambda/ember-api-<stage>` | Structured JSON; filter `{ $.level = "ERROR" }` |
| Logs → `/ember/<stage>/http-api-access` | Every request: route, status, latency |
| Metrics → `EmberFrostbound` namespace | ActivitiesLogged, MissionsCompleted, RestorationsCompleted… |
| Alarms → `ember-api-<stage>-errors` | Any Lambda error in 5 min |
| Optional dashboard | 4 widgets: Lambda errors, p95 duration, HTTP API 4xx/5xx, custom metrics. Screenshot it for the submission. |

Logs Insights query for the demo slide:
```
fields @timestamp, route, status, latency
| filter status >= 400
| sort @timestamp desc
| limit 50
```
(run against the access log group)

## 6. Day-1 deployment checklist
- [ ] `sam deploy --config-env dev` succeeds; `curl $ApiUrl/health` → `{"ok":true}`
- [ ] Sign up in the local app → `GET /players/me` returns 404 `PLAYER_NOT_FOUND` (auth works!)
- [ ] Amplify app connected; landing page live at `amplifyapp.com`
- [ ] Amplify URL in `AllowedOrigins`; no CORS errors in browser console
- [ ] Budget alarm created

## 7. Teardown after judging
```bash
aws s3 rm s3://<assets-bucket> --recursive
sam delete --stack-name ember-frostbound-dev
# keep demo stack until results are announced, then delete it the same way
```
Delete the Amplify app from the console when done.
