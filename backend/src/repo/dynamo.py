"""All DynamoDB access lives here. Decimal values become Python ints/floats."""

from __future__ import annotations

import os
from dataclasses import dataclass
from decimal import Decimal
from typing import Any

import boto3
from boto3.dynamodb.conditions import Key
from boto3.dynamodb.types import TypeSerializer
from botocore.exceptions import ClientError

from domain import game_config as C
from domain.time import expires_at, parse_iso

_SERIALIZER = TypeSerializer()


class Duplicate(Exception):
    pass


class VersionConflict(Exception):
    pass


class TransactionFailed(Exception):
    def __init__(self, reasons: list[dict[str, Any]]) -> None:
        super().__init__("DynamoDB transaction cancelled")
        self.reasons = reasons


class ConditionalFailure(Exception):
    pass


class RunClaimed(Exception):
    pass


class InsufficientResources(Exception):
    pass


class StageConflict(Exception):
    pass


@dataclass
class ActivityState:
    profile: dict[str, Any] | None
    daily: dict[str, Any] | None
    creature: dict[str, Any] | None


def _pk(player_id: str) -> str:
    return f"PLAYER#{player_id}"


def _table():
    return boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])


def _value(value: Any) -> dict[str, Any]:
    # TypeSerializer wraps maps in {"M": {...}}; DynamoDB requests need the inner map.
    return _SERIALIZER.serialize(value)["M"]


def _to_python(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, dict):
        return {key: _to_python(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_to_python(item) for item in value]
    return value


def _transact(items: list[dict[str, Any]]) -> None:
    try:
        boto3.client("dynamodb").transact_write_items(TransactItems=items)
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "TransactionCanceledException":
            raise TransactionFailed(exc.response.get("CancellationReasons", [])) from exc
        raise


def get_item(player_id: str, sk: str) -> dict[str, Any] | None:
    response = _table().get_item(Key={"PK": _pk(player_id), "SK": sk})
    item = response.get("Item")
    return _to_python(item) if item else None


def load_player(player_id: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    response = _table().query(KeyConditionExpression=Key("PK").eq(_pk(player_id)))
    items.extend(response.get("Items", []))
    while "LastEvaluatedKey" in response:
        response = _table().query(
            KeyConditionExpression=Key("PK").eq(_pk(player_id)),
            ExclusiveStartKey=response["LastEvaluatedKey"],
        )
        items.extend(response.get("Items", []))
    return _to_python(items)


def load_recent_activities(player_id: str, limit: int) -> list[dict[str, Any]]:
    response = _table().query(
        KeyConditionExpression=Key("PK").eq(_pk(player_id))
        & Key("SK").begins_with("ACTIVITY#"),
        ScanIndexForward=False,
        Limit=limit,
    )
    return _to_python(response.get("Items", []))


def create_player(player_id: str, body: dict[str, Any], now: str) -> None:
    pk = _pk(player_id)
    items = [
        {
            "Put": {
                "TableName": os.environ["TABLE_NAME"],
                "Item": _value(
                    {
                        "PK": pk,
                        "SK": "PROFILE",
                        "type": "PROFILE",
                        "displayName": body["displayName"],
                        "avatar": body["avatar"],
                        "preferredActivities": body["preferredActivities"],
                        "totalXP": 0,
                        "level": 1,
                        "attributes": {
                            "exploration": 0,
                            "agility": 0,
                            "traversal": 0,
                            "construction": 0,
                            "bonding": 0,
                        },
                        "activityCount": 0,
                        "equippedCreature": None,
                        "createdAt": now,
                        "updatedAt": now,
                        "lastSeenAt": now,
                    }
                ),
                "ConditionExpression": "attribute_not_exists(PK)",
            }
        },
        {
            "Put": {
                "TableName": os.environ["TABLE_NAME"],
                "Item": _value(
                    {
                        "PK": pk,
                        "SK": "INVENTORY",
                        "type": "INVENTORY",
                        **C.STARTER_INVENTORY,
                    }
                ),
            }
        },
    ]
    for structure in C.STRUCTURES:
        items.append(
            {
                "Put": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Item": _value(
                        {
                            "PK": pk,
                            "SK": f"STRUCTURE#{structure['id']}",
                            "type": "STRUCTURE",
                            "structureId": structure["id"],
                            "stage": 0,
                        }
                    ),
                }
            }
        )

    try:
        _transact(items)
    except TransactionFailed as exc:
        if exc.reasons and exc.reasons[0].get("Code") == "ConditionalCheckFailed":
            raise Duplicate from exc
        raise ConditionalFailure from exc


def load_for_activity(player_id: str, today: str, equipped_id: str | None) -> ActivityState:
    return ActivityState(
        profile=get_item(player_id, "PROFILE"),
        daily=get_item(player_id, f"DAILY#{today}"),
        creature=get_item(player_id, f"CREATURE#{equipped_id}") if equipped_id else None,
    )


def get_activity_by_client_id(player_id: str, client_activity_id: str) -> dict[str, Any] | None:
    guard = get_item(player_id, f"IDEMP#ACT#{client_activity_id}")
    if not guard:
        return None
    return get_item(player_id, guard["activitySK"])


def update_last_seen(player_id: str, now: str) -> None:
    _table().update_item(
        Key={"PK": _pk(player_id), "SK": "PROFILE"},
        UpdateExpression="SET lastSeenAt = :now",
        ExpressionAttributeValues={":now": now},
    )


def commit_activity(
    player_id: str,
    body: dict[str, Any],
    reward: Any,
    state: ActivityState,
    *,
    today: str,
    now: str,
    new_level: int,
    new_bond: int,
    activity_sk: str,
) -> None:
    pk = _pk(player_id)
    now_dt = parse_iso(now)
    resource_values = {
        ":timber": reward.resources.get("timber", 0),
        ":crystal": reward.resources.get("crystal", 0),
        ":warmstone": reward.resources.get("warmstone", 0),
        ":guildTokens": reward.resources.get("guildTokens", 0),
    }

    transact_items: list[dict[str, Any]] = [
        {
            "Put": {
                "TableName": os.environ["TABLE_NAME"],
                "Item": _value(
                    {
                        "PK": pk,
                        "SK": f"IDEMP#ACT#{body['clientActivityId']}",
                        "type": "IDEMP",
                        "activitySK": activity_sk,
                        "expiresAt": expires_at(30, now_dt),
                    }
                ),
                "ConditionExpression": "attribute_not_exists(PK)",
            }
        },
        {
            "Put": {
                "TableName": os.environ["TABLE_NAME"],
                "Item": _value(
                    {
                        "PK": pk,
                        "SK": activity_sk,
                        "type": "ACTIVITY",
                        "activityId": body["clientActivityId"],
                        "activityType": body["type"],
                        "durationMin": body["durationMin"],
                        "distanceKm": body.get("distanceKm"),
                        "note": body.get("note"),
                        "source": "manual",
                        "rawXP": reward.raw_xp,
                        "awardedXP": reward.xp,
                        "resources": reward.resources,
                        "bond": {
                            "creatureId": state.creature["creatureId"] if state.creature else None,
                            "points": reward.bond_points,
                        },
                        "capped": reward.capped,
                        "createdAt": now,
                    }
                ),
            }
        },
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": _value({"PK": pk, "SK": "PROFILE"}),
                "UpdateExpression": (
                    "ADD totalXP :xp, activityCount :one, attributes.#attr :minutes "
                    "SET #level = :level, updatedAt = :now, lastSeenAt = :now"
                ),
                "ExpressionAttributeNames": {"#attr": reward.attribute, "#level": "level"},
                "ExpressionAttributeValues": _value(
                    {
                        ":xp": reward.xp,
                        ":one": 1,
                        ":minutes": reward.attribute_minutes,
                        ":level": new_level,
                        ":now": now,
                    }
                ),
                "ConditionExpression": "attribute_exists(PK)",
            }
        },
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": _value({"PK": pk, "SK": "INVENTORY"}),
                "UpdateExpression": (
                    "ADD timber :timber, crystal :crystal, warmstone :warmstone, "
                    "guildTokens :guildTokens"
                ),
                "ExpressionAttributeValues": _value(resource_values),
                "ConditionExpression": "attribute_exists(PK)",
            }
        },
    ]

    if state.daily:
        transact_items.append(
            {
                "Update": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Key": _value({"PK": pk, "SK": f"DAILY#{today}"}),
                    "UpdateExpression": (
                        "SET activityXP = :xp, activities = :count, version = :version, "
                        "expiresAt = :expiry"
                    ),
                    "ExpressionAttributeValues": _value(
                        {
                            ":xp": int(state.daily.get("activityXP", 0)) + reward.xp,
                            ":count": int(state.daily.get("activities", 0)) + 1,
                            ":version": int(state.daily.get("version", 0)) + 1,
                            ":expiry": expires_at(7, now_dt),
                            ":oldVersion": int(state.daily.get("version", 0)),
                        }
                    ),
                    "ConditionExpression": "version = :oldVersion",
                }
            }
        )
    else:
        transact_items.append(
            {
                "Put": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Item": _value(
                        {
                            "PK": pk,
                            "SK": f"DAILY#{today}",
                            "type": "DAILY",
                            "date": today,
                            "activityXP": reward.xp,
                            "activities": 1,
                            "missionRewardedRepeats": 0,
                            "version": 1,
                            "expiresAt": expires_at(7, now_dt),
                        }
                    ),
                    "ConditionExpression": "attribute_not_exists(PK)",
                }
            }
        )

    if state.creature and new_bond > int(state.creature.get("bondPoints", 0)):
        transact_items.append(
            {
                "Update": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Key": _value(
                        {"PK": pk, "SK": f"CREATURE#{state.creature['creatureId']}"}
                    ),
                    "UpdateExpression": "SET bondPoints = :bond",
                    "ExpressionAttributeValues": _value({":bond": new_bond}),
                    "ConditionExpression": "attribute_exists(PK)",
                }
            }
        )

    try:
        _transact(transact_items)
    except TransactionFailed as exc:
        reasons = exc.reasons
        if reasons and reasons[0].get("Code") == "ConditionalCheckFailed":
            raise Duplicate from exc
        if len(reasons) > 4 and reasons[4].get("Code") == "ConditionalCheckFailed":
            raise VersionConflict from exc
        raise ConditionalFailure from exc


# --- Expeditions -----------------------------------------------------------


def start_run(player_id: str, run_id: str, mission_id: str, started_at: str) -> None:
    boto3.client("dynamodb").put_item(
        TableName=os.environ["TABLE_NAME"],
        Item=_value(
            {
                "PK": _pk(player_id),
                "SK": f"RUN#{run_id}",
                "type": "RUN",
                "missionId": mission_id,
                "status": "STARTED",
                "startedAt": started_at,
                "expiresAt": expires_at(1, parse_iso(started_at)),
            }
        ),
        ConditionExpression="attribute_not_exists(PK)",
    )


def get_run(player_id: str, run_id: str) -> dict[str, Any] | None:
    return get_item(player_id, f"RUN#{run_id}")


def abandon_run(player_id: str, run_id: str, mission_id: str, now: str) -> None:
    try:
        boto3.client("dynamodb").update_item(
            TableName=os.environ["TABLE_NAME"],
            Key=_value({"PK": _pk(player_id), "SK": f"RUN#{run_id}"}),
            UpdateExpression="SET #status = :abandoned, abandonedAt = :now",
            ExpressionAttributeNames={"#status": "status"},
            ExpressionAttributeValues=_value(
                {
                    ":started": "STARTED",
                    ":mid": mission_id,
                    ":abandoned": "ABANDONED",
                    ":now": now,
                }
            ),
            ConditionExpression="#status = :started AND missionId = :mid",
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise RunClaimed from exc
        raise


def commit_run_completion(
    player_id: str,
    run_id: str,
    mission_id: str,
    *,
    now: str,
    score: int,
    seconds: int,
    stats: dict[str, Any],
    mission_exists: bool,
    clears: int,
    best_score: int,
    first_clear: bool,
    reward_xp: int,
    reward_resources: dict[str, int],
    new_level: int,
    discovered_creature: str | None,
    auto_equip_creature: bool,
    increment_repeat: bool,
    updated_repeats_by_mission: dict[str, int],
    daily: dict[str, Any] | None,
    today: str,
) -> None:
    pk = _pk(player_id)
    now_dt = parse_iso(now)

    transact_items: list[dict[str, Any]] = [
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": _value({"PK": pk, "SK": f"RUN#{run_id}"}),
                "UpdateExpression": (
                    "SET #status = :claimed, score = :score, seconds = :seconds, "
                    "completed = :completed, crystals = :crystals, supplies = :supplies, "
                    "checkpointsReached = :checkpoints, claimedAt = :now"
                ),
                "ExpressionAttributeNames": {"#status": "status"},
                "ExpressionAttributeValues": _value(
                    {
                        ":started": "STARTED",
                        ":mid": mission_id,
                        ":claimed": "CLAIMED",
                        ":score": score,
                        ":seconds": seconds,
                        ":completed": True,
                        ":crystals": int(stats["crystalsCollected"]),
                        ":supplies": int(stats["suppliesCollected"]),
                        ":checkpoints": int(stats["checkpointsReached"]),
                        ":now": now,
                    }
                ),
                "ConditionExpression": "#status = :started AND missionId = :mid",
            }
        }
    ]

    mission_key = _value({"PK": pk, "SK": f"MISSION#{mission_id}"})
    if mission_exists:
        transact_items.append(
            {
                "Update": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Key": mission_key,
                    "UpdateExpression": (
                        "ADD clears :one SET bestScore = :best, lastClearAt = :now, "
                        "firstClearAt = if_not_exists(firstClearAt, :now)"
                    ),
                    "ExpressionAttributeValues": _value(
                        {":one": 1, ":best": best_score, ":now": now}
                    ),
                    "ConditionExpression": "attribute_exists(PK)",
                }
            }
        )
    else:
        transact_items.append(
            {
                "Put": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Item": _value(
                        {
                            "PK": pk,
                            "SK": f"MISSION#{mission_id}",
                            "type": "MISSION",
                            "missionId": mission_id,
                            "clears": 1,
                            "bestScore": best_score,
                            "firstClearAt": now,
                            "lastClearAt": now,
                        }
                    ),
                    "ConditionExpression": "attribute_not_exists(PK)",
                }
            }
        )

    transact_items.append(
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": _value({"PK": pk, "SK": "INVENTORY"}),
                "UpdateExpression": (
                    "ADD timber :timber, crystal :crystal, warmstone :warmstone, "
                    "guildTokens :guildTokens"
                ),
                "ExpressionAttributeValues": _value(
                    {
                        ":timber": reward_resources.get("timber", 0),
                        ":crystal": reward_resources.get("crystal", 0),
                        ":warmstone": reward_resources.get("warmstone", 0),
                        ":guildTokens": reward_resources.get("guildTokens", 0),
                    }
                ),
                "ConditionExpression": "attribute_exists(PK)",
            }
        }
    )

    profile_set = "#level = :level, updatedAt = :now, lastSeenAt = :now"
    profile_values: dict[str, Any] = {
        ":xp": reward_xp,
        ":level": new_level,
        ":now": now,
    }
    if auto_equip_creature and discovered_creature:
        profile_set += ", equippedCreature = :creature"
        profile_values[":creature"] = discovered_creature
    transact_items.append(
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": _value({"PK": pk, "SK": "PROFILE"}),
                "UpdateExpression": f"ADD totalXP :xp SET {profile_set}",
                "ExpressionAttributeNames": {"#level": "level"},
                "ExpressionAttributeValues": _value(profile_values),
                "ConditionExpression": "attribute_exists(PK)",
            }
        }
    )

    if first_clear and discovered_creature:
        transact_items.append(
            {
                "Put": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Item": _value(
                        {
                            "PK": pk,
                            "SK": f"CREATURE#{discovered_creature}",
                            "type": "CREATURE",
                            "creatureId": discovered_creature,
                            "discoveredAt": now,
                            "bondPoints": 0,
                        }
                    ),
                    "ConditionExpression": "attribute_not_exists(PK)",
                }
            }
        )

    if increment_repeat:
        if daily:
            transact_items.append(
                {
                    "Update": {
                        "TableName": os.environ["TABLE_NAME"],
                        "Key": _value({"PK": pk, "SK": f"DAILY#{today}"}),
                        "UpdateExpression": (
                            "SET missionRewardedRepeatsById = :repeats, "
                            "missionRewardedRepeats = :legacy, version = :version, "
                            "expiresAt = :expiry"
                        ),
                        "ExpressionAttributeValues": _value(
                            {
                                ":repeats": updated_repeats_by_mission,
                                ":legacy": updated_repeats_by_mission.get("rescue-trail", 0),
                                ":version": int(daily.get("version", 0)) + 1,
                                ":expiry": expires_at(7, now_dt),
                                ":oldVersion": int(daily.get("version", 0)),
                            }
                        ),
                        "ConditionExpression": "version = :oldVersion",
                    }
                }
            )
        else:
            transact_items.append(
                {
                    "Put": {
                        "TableName": os.environ["TABLE_NAME"],
                        "Item": _value(
                            {
                                "PK": pk,
                                "SK": f"DAILY#{today}",
                                "type": "DAILY",
                                "date": today,
                                "activityXP": 0,
                                "activities": 0,
                                "missionRewardedRepeatsById": updated_repeats_by_mission,
                                "missionRewardedRepeats": updated_repeats_by_mission.get("rescue-trail", 0),
                                "version": 1,
                                "expiresAt": expires_at(7, now_dt),
                            }
                        ),
                        "ConditionExpression": "attribute_not_exists(PK)",
                    }
                }
            )

    try:
        _transact(transact_items)
    except TransactionFailed as exc:
        reasons = exc.reasons
        if reasons and reasons[0].get("Code") == "ConditionalCheckFailed":
            raise RunClaimed from exc
        creature_index = 4
        if (
            first_clear
            and discovered_creature
            and len(reasons) > creature_index
            and reasons[creature_index].get("Code") == "ConditionalCheckFailed"
        ):
            raise ConditionalFailure from exc
        if reasons and reasons[-1].get("Code") == "ConditionalCheckFailed" and increment_repeat:
            raise VersionConflict from exc
        raise ConditionalFailure from exc


# --- Creatures and settlement ----------------------------------------------


def equip_creature(player_id: str, creature_id: str, now: str) -> None:
    """Equip an owned creature. Ownership is checked by the route before this call."""
    boto3.client("dynamodb").update_item(
        TableName=os.environ["TABLE_NAME"],
        Key=_value({"PK": _pk(player_id), "SK": "PROFILE"}),
        UpdateExpression="SET equippedCreature = :id, updatedAt = :now, lastSeenAt = :now",
        ExpressionAttributeValues=_value({":id": creature_id, ":now": now}),
        ConditionExpression="attribute_exists(PK)",
    )


def restore_structure(
    player_id: str,
    structure_id: str,
    expected_stage: int,
    next_stage: int,
    cost: dict[str, int],
    *,
    now: str,
    discovered_creature: str | None,
    auto_equip: bool,
) -> None:
    pk = _pk(player_id)
    inventory_values = {
        name: int(cost.get(name, 0))
        for name in ("timber", "crystal", "warmstone", "guildTokens")
    }
    inventory_key = _value({"PK": pk, "SK": "INVENTORY"})
    transact_items: list[dict[str, Any]] = [
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": inventory_key,
                "UpdateExpression": (
                    "SET timber = timber - :timber, crystal = crystal - :crystal, "
                    "warmstone = warmstone - :warmstone, "
                    "guildTokens = guildTokens - :guildTokens"
                ),
                "ExpressionAttributeValues": _value(
                    {f":{name}": amount for name, amount in inventory_values.items()}
                ),
                "ConditionExpression": (
                    "timber >= :timber AND crystal >= :crystal AND "
                    "warmstone >= :warmstone AND guildTokens >= :guildTokens"
                ),
            }
        },
        {
            "Update": {
                "TableName": os.environ["TABLE_NAME"],
                "Key": _value({"PK": pk, "SK": f"STRUCTURE#{structure_id}"}),
                "UpdateExpression": "SET #stage = :next, restoredAt = :now",
                "ExpressionAttributeNames": {"#stage": "stage"},
                "ExpressionAttributeValues": _value(
                    {
                        ":expected": expected_stage,
                        ":next": next_stage,
                        ":now": now,
                    }
                ),
                "ConditionExpression": "#stage = :expected",
            }
        },
    ]

    if discovered_creature:
        transact_items.append(
            {
                "Put": {
                    "TableName": os.environ["TABLE_NAME"],
                    "Item": _value(
                        {
                            "PK": pk,
                            "SK": f"CREATURE#{discovered_creature}",
                            "type": "CREATURE",
                            "creatureId": discovered_creature,
                            "discoveredAt": now,
                            "bondPoints": 0,
                        }
                    ),
                    "ConditionExpression": "attribute_not_exists(PK)",
                }
            }
        )
        if auto_equip:
            transact_items.append(
                {
                    "Update": {
                        "TableName": os.environ["TABLE_NAME"],
                        "Key": _value({"PK": pk, "SK": "PROFILE"}),
                        "UpdateExpression": (
                            "SET equippedCreature = :id, updatedAt = :now, lastSeenAt = :now"
                        ),
                        "ExpressionAttributeValues": _value(
                            {
                                ":id": discovered_creature,
                                ":none": None,
                                ":now": now,
                            }
                        ),
                        "ConditionExpression": (
                            "attribute_not_exists(equippedCreature) OR equippedCreature = :none"
                        ),
                    }
                }
            )

    try:
        _transact(transact_items)
    except TransactionFailed as exc:
        reasons = exc.reasons
        if reasons and reasons[0].get("Code") == "ConditionalCheckFailed":
            raise InsufficientResources from exc
        if len(reasons) > 1 and reasons[1].get("Code") == "ConditionalCheckFailed":
            raise StageConflict from exc
        raise ConditionalFailure from exc
