import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";

const TABLE = process.env.tableName;
const KEY = "coffeeid";

const client = DynamoDBDocumentClient.from(
  new DynamoDBClient({
    maxAttempts: 3,
    requestHandler: { connectionTimeout: 1000, requestTimeout: 2000 },
  }),
);

const ifConditionFails = async (promise, fallback) => {
  try {
    return await promise;
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException || err.name === "ConditionalCheckFailedException")
      return fallback;
    throw err;
  }
};

export const getCoffee = async (id) => {
  const { Item = null } = await client.send(new GetCommand({ TableName: TABLE, Key: { [KEY]: id } }));
  return Item;
};

export const listCoffees = async ({ limit, startKey }) => {
  const { Items = [], LastEvaluatedKey } = await client.send(
    new ScanCommand({ TableName: TABLE, Limit: limit, ExclusiveStartKey: startKey }),
  );
  return { items: Items, lastKey: LastEvaluatedKey };
};

// Returns false if an item with that id already exists.
export const createCoffee = (item) =>
  ifConditionFails(
    client
      .send(new PutCommand({ TableName: TABLE, Item: item, ConditionExpression: `attribute_not_exists(${KEY})` }))
      .then(() => true),
    false,
  );

// Returns the updated item, or null if it doesn't exist.
export const updateCoffee = (id, patch) => {
  const fields = Object.keys(patch);
  return ifConditionFails(
    client
      .send(
        new UpdateCommand({
          TableName: TABLE,
          Key: { [KEY]: id },
          UpdateExpression: "SET " + fields.map((f) => `#${f} = :${f}`).join(", "),
          ExpressionAttributeNames: Object.fromEntries(fields.map((f) => [`#${f}`, f])),
          ExpressionAttributeValues: Object.fromEntries(fields.map((f) => [`:${f}`, patch[f]])),
          ConditionExpression: `attribute_exists(${KEY})`,
          ReturnValues: "ALL_NEW",
        }),
      )
      .then(({ Attributes }) => Attributes),
    null,
  );
};

// Returns false if the item didn't exist.
export const deleteCoffee = (id) =>
  ifConditionFails(
    client
      .send(new DeleteCommand({ TableName: TABLE, Key: { [KEY]: id }, ConditionExpression: `attribute_exists(${KEY})` }))
      .then(() => true),
    false,
  );
