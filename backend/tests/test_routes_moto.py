"""HTTP API route tests with moto — no real AWS calls."""

from __future__ import annotations

import json
import re
from datetime import UTC, datetime, timedelta
from typing import Any

import boto3
import pytest
from moto import mock_aws

TABLE = "ember-frostbound-test"
SUB = "player-1"


class LambdaContextStub:
    aws_request_id = "test-request"
    function_name = "ember-api-test"
    memory_limit_in_mb = 512
    invoked_function_arn = "arn:aws:lambda:ap-south-1:123456789012:function:ember-api-test"

    def get_remaining_time_in_millis(self) -> int:
        return 10000


def event(path: str, method: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    path_params: dict[str, str] = {}
    if match := re.match(r"^/expeditions/([^/]+)/(start|complete)$", path):
        path_params["missionId"] = match.group(1)
    if match := re.match(r"^/creatures/([^/]+)/equip$", path):
        path_params["creatureId"] = match.group(1)
    if match := re.match(r"^/structures/([^/]+)/restore$", path):
        path_params["structureId"] = match.group(1)
    return {
        "version": "2.0",
        "routeKey": f"{method} {path}",
        "rawPath": path,
        "rawQueryString": "",
        "headers": {"content-type": "application/json", "authorization": "Bearer test"},
        "pathParameters": path_params,
        "requestContext": {
            "http": {
                "method": method,
                "path": path,
                "protocol": "HTTP/1.1",
                "sourceIp": "127.0.0.1",
                "userAgent": "pytest",
            },
            "accountId": "123456789012",
            "stage": "$default",
            "requestId": "test-request",
            "apiId": "test-api",
            "authorizer": {"jwt": {"claims": {"sub": SUB}}},
        },
        "body": json.dumps(body) if body is not None else None,
        "isBase64Encoded": False,
    }


def call(app_module: Any, path: str, method: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    response = app_module.handler(event(path, method, body), LambdaContextStub())
    return {
        "status": response["statusCode"],
        "body": json.loads(response["body"]),
    }


@pytest.fixture
def api(monkeypatch):
    with mock_aws():
        monkeypatch.setenv("TABLE_NAME", TABLE)
        monkeypatch.setenv("AWS_DEFAULT_REGION", "ap-south-1")
        monkeypatch.setenv("POWERTOOLS_METRICS_NAMESPACE", "EmberFrostbound")
        monkeypatch.setenv("POWERTOOLS_SERVICE_NAME", "ember-api")
        boto3.client("dynamodb").create_table(
            TableName=TABLE,
            KeySchema=[
                {"AttributeName": "PK", "KeyType": "HASH"},
                {"AttributeName": "SK", "KeyType": "RANGE"},
            ],
            AttributeDefinitions=[
                {"AttributeName": "PK", "AttributeType": "S"},
                {"AttributeName": "SK", "AttributeType": "S"},
            ],
            BillingMode="PAY_PER_REQUEST",
        )
        import app as app_module

        yield app_module


def test_health_and_config_are_public(api) -> None:
    health = call(api, "/health", "GET")
    assert health["status"] == 200
    assert health["body"]["ok"] is True
    config = call(api, "/config", "GET")
    assert config["status"] == 200
    assert config["body"]["version"] == "2026-12-19"


def test_create_me_and_log_activity(api) -> None:
    missing = call(api, "/players/me", "GET")
    assert missing["status"] == 404
    assert missing["body"]["error"]["code"] == "PLAYER_NOT_FOUND"

    created = call(
        api,
        "/players",
        "POST",
        {"displayName": "Astra", "avatar": "guardian-1", "preferredActivities": ["walk"]},
    )
    assert created["status"] == 201
    assert created["body"]["snapshot"]["inventory"]["timber"] == 4

    duplicate_player = call(
        api,
        "/players",
        "POST",
        {"displayName": "Astra", "avatar": "guardian-1", "preferredActivities": []},
    )
    assert duplicate_player["status"] == 409

    logged = call(
        api,
        "/activities",
        "POST",
        {"clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY", "type": "walk", "durationMin": 20},
    )
    assert logged["status"] == 201
    assert logged["body"]["reward"]["xp"] == 60
    assert logged["body"]["reward"]["resources"] == {"timber": 2}
    assert logged["body"]["snapshot"]["profile"]["totalXP"] == 60
    assert logged["body"]["unlocks"][0]["id"] == "frostwood"

    repeated = call(
        api,
        "/activities",
        "POST",
        {"clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY", "type": "walk", "durationMin": 20},
    )
    assert repeated["status"] == 200
    assert repeated["body"]["duplicate"] is True
    assert repeated["body"]["snapshot"]["profile"]["totalXP"] == 60

    me = call(api, "/players/me", "GET")
    assert me["status"] == 200
    assert me["body"]["snapshot"]["profile"]["activityCount"] == 1
    assert me["body"]["snapshot"]["regions"][1]["status"] == "AVAILABLE"

    history = call(api, "/activities", "GET")
    assert history["status"] == 200
    assert len(history["body"]["items"]) == 1


def test_full_demo_loop_with_expedition_and_restoration(api, monkeypatch) -> None:
    from routes import expeditions, players

    call(
        api,
        "/players",
        "POST",
        {"displayName": "Astra", "avatar": "guardian-1", "preferredActivities": ["walk"]},
    )
    call(
        api,
        "/activities",
        "POST",
        {
            "clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY",
            "type": "walk",
            "durationMin": 20,
        },
    )

    clock = datetime(2026, 12, 18, 12, 0, tzinfo=UTC)
    monkeypatch.setattr(expeditions, "utc_now", lambda: clock)
    # Keep /players/me snapshots on the same frozen date as expedition routes.
    monkeypatch.setattr(players, "utc_now", lambda: clock)

    start = call(api, "/expeditions/rescue-trail/start", "POST")
    assert start["status"] == 201
    assert len(start["body"]["runId"]) == 26
    assert start["body"]["level"] == "rescue-trail-v1"

    too_fast = call(
        api,
        "/expeditions/rescue-trail/complete",
        "POST",
        {
            "runId": start["body"]["runId"],
            "completed": True,
            "crystalsCollected": 9,
            "suppliesCollected": 3,
            "checkpointsReached": 2,
            "clientTimeMs": 1000,
        },
    )
    assert too_fast["status"] == 409
    assert too_fast["body"]["error"]["code"] == "RUN_INVALID"

    clock += timedelta(seconds=74)
    complete = call(
        api,
        "/expeditions/rescue-trail/complete",
        "POST",
        {
            "runId": start["body"]["runId"],
            "completed": True,
            "crystalsCollected": 9,
            "suppliesCollected": 3,
            "checkpointsReached": 2,
            "clientTimeMs": 74000,
        },
    )
    assert complete["status"] == 200
    assert complete["body"]["result"] == {
        "completed": True,
        "score": 1880,
        "firstClear": True,
        "newBest": True,
        "seconds": 74,
    }
    assert complete["body"]["reward"]["xp"] == 50
    assert complete["body"]["reward"]["resources"] == {
        "warmstone": 2,
        "guildTokens": 5,
        "crystal": 9,
    }
    assert complete["body"]["discoveredCreature"]["creatureId"] == "snowfox"
    assert complete["body"]["snapshot"]["profile"]["equippedCreature"] == "snowfox"
    assert complete["body"]["snapshot"]["inventory"]["crystal"] == 9

    replay = call(
        api,
        "/expeditions/rescue-trail/complete",
        "POST",
        {
            "runId": start["body"]["runId"],
            "completed": True,
            "crystalsCollected": 9,
            "suppliesCollected": 3,
            "checkpointsReached": 2,
            "clientTimeMs": 74000,
        },
    )
    assert replay["status"] == 409
    assert replay["body"]["error"]["code"] == "ALREADY_CLAIMED"

    creatures = call(api, "/creatures", "GET")
    assert creatures["status"] == 200
    assert creatures["body"]["catalog"][0]["discovered"] is True
    assert creatures["body"]["owned"][0]["bondTier"] == "Wary"

    restore = call(api, "/structures/cabin/restore", "POST", {"expectedStage": 0})
    assert restore["status"] == 200
    assert restore["body"]["structure"]["to"] == 1
    assert restore["body"]["spent"] == {"timber": 6}
    assert restore["body"]["snapshot"]["inventory"]["timber"] == 0
    assert any(
        item["id"] == "hearthkeeper" and item["unlocked"]
        for item in restore["body"]["snapshot"]["achievements"]
    )

    stale = call(api, "/structures/cabin/restore", "POST", {"expectedStage": 0})
    assert stale["status"] == 409
    assert stale["body"]["error"]["code"] == "STAGE_CONFLICT"

    poor = call(api, "/structures/workshop/restore", "POST", {"expectedStage": 0})
    assert poor["status"] == 409
    assert poor["body"]["error"]["code"] == "INSUFFICIENT_RESOURCES"
    assert "timber" in poor["body"]["error"]["details"]["missing"]

    equipped = call(api, "/creatures/snowfox/equip", "POST")
    assert equipped["status"] == 200
    assert equipped["body"]["snapshot"]["profile"]["equippedCreature"] == "snowfox"

    clock += timedelta(seconds=30)
    abandoned_start = call(api, "/expeditions/rescue-trail/start", "POST")
    clock += timedelta(seconds=30)
    abandoned = call(
        api,
        "/expeditions/rescue-trail/complete",
        "POST",
        {
            "runId": abandoned_start["body"]["runId"],
            "completed": False,
            "crystalsCollected": 0,
            "suppliesCollected": 0,
            "checkpointsReached": 0,
            "clientTimeMs": 74000,
        },
    )
    assert abandoned["status"] == 200
    assert abandoned["body"]["result"]["completed"] is False
    assert abandoned["body"]["reward"] == {"xp": 0, "resources": {}}


def test_sleigh_rush_unlock_rewards_and_repeats(api, monkeypatch) -> None:
    from routes import expeditions, players

    call(
        api,
        "/players",
        "POST",
        {"displayName": "Astra", "avatar": "guardian-1", "preferredActivities": ["walk"]},
    )
    locked = call(api, "/expeditions/sleigh-rush/start", "POST")
    assert locked["status"] == 403
    assert locked["body"]["error"]["code"] == "LOCKED"

    call(
        api,
        "/activities",
        "POST",
        {
            "clientActivityId": "01JGX8Z5K9M3N7P2R4T6V8W0XY",
            "type": "walk",
            "durationMin": 20,
        },
    )

    clock = datetime(2026, 12, 18, 12, 0, tzinfo=UTC)
    monkeypatch.setattr(expeditions, "utc_now", lambda: clock)
    # Keep /players/me snapshots on the same frozen date as expedition routes.
    monkeypatch.setattr(players, "utc_now", lambda: clock)

    rescue_start = call(api, "/expeditions/rescue-trail/start", "POST")
    clock += timedelta(seconds=30)
    rescue_complete = call(
        api,
        "/expeditions/rescue-trail/complete",
        "POST",
        {
            "runId": rescue_start["body"]["runId"],
            "completed": True,
            "crystalsCollected": 0,
            "suppliesCollected": 0,
            "checkpointsReached": 0,
            "clientTimeMs": 30000,
        },
    )
    assert rescue_complete["status"] == 200

    me = call(api, "/players/me", "GET")
    sleigh_state = next(
        item for item in me["body"]["snapshot"]["missions"] if item["missionId"] == "sleigh-rush"
    )
    assert sleigh_state["status"] == "AVAILABLE"
    peaks = next(
        item
        for item in me["body"]["snapshot"]["regions"]
        if item["regionId"] == "blizzard-peaks"
    )
    assert peaks["status"] == "AVAILABLE"

    start = call(api, "/expeditions/sleigh-rush/start", "POST")
    assert start["status"] == 201
    assert start["body"]["level"] == "sleigh-rush-v1"

    clock += timedelta(seconds=40)
    complete = call(
        api,
        "/expeditions/sleigh-rush/complete",
        "POST",
        {
            "runId": start["body"]["runId"],
            "completed": True,
            "crystalsCollected": 8,
            "suppliesCollected": 3,
            "checkpointsReached": 2,
            "clientTimeMs": 40000,
        },
    )
    assert complete["status"] == 200
    assert complete["body"]["result"] == {
        "completed": True,
        "score": 2100,
        "firstClear": True,
        "newBest": True,
        "seconds": 40,
    }
    assert complete["body"]["reward"] == {
        "xp": 40,
        "resources": {"timber": 4, "guildTokens": 8},
    }
    assert complete["body"]["discoveredCreature"] is None
    assert complete["body"]["snapshot"]["inventory"]["guildTokens"] == 13
    assert complete["body"]["snapshot"]["inventory"]["crystal"] == 0

    repeat_start = call(api, "/expeditions/sleigh-rush/start", "POST")
    clock += timedelta(seconds=45)
    repeat = call(
        api,
        "/expeditions/sleigh-rush/complete",
        "POST",
        {
            "runId": repeat_start["body"]["runId"],
            "completed": True,
            "crystalsCollected": 8,
            "suppliesCollected": 3,
            "checkpointsReached": 2,
            "clientTimeMs": 45000,
        },
    )
    assert repeat["status"] == 200
    assert repeat["body"]["reward"] == {"xp": 12, "resources": {"guildTokens": 2}}
    assert repeat["body"]["snapshot"]["inventory"]["guildTokens"] == 15

    me = call(api, "/players/me", "GET")
    sleigh_state = next(
        item for item in me["body"]["snapshot"]["missions"] if item["missionId"] == "sleigh-rush"
    )
    assert sleigh_state["clears"] == 2
    assert sleigh_state["bestScore"] == 2100
    assert sleigh_state["rewardedRepeatsLeftToday"] == 2
