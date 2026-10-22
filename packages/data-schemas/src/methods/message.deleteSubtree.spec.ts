import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { IMessage } from '..';
import { createMessageMethods } from './message';
import { createModels } from '../models';

jest.mock('~/config/winston', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
}));

let mongoServer: InstanceType<typeof MongoMemoryServer>;
let Message: mongoose.Model<IMessage>;
let deleteMessageSubtree: ReturnType<typeof createMessageMethods>['deleteMessageSubtree'];

const user = 'user-1';
const otherUser = 'user-2';
const conversationId = 'convo-1';
const otherConversationId = 'convo-2';

async function createMessage(
  messageId: string,
  parentMessageId: string | null,
  overrides: Partial<IMessage> = {},
): Promise<void> {
  await Message.create({
    messageId,
    parentMessageId,
    conversationId,
    user,
    text: messageId,
    ...overrides,
  });
}

async function remainingMessageIds(): Promise<string[]> {
  return (await Message.distinct('messageId', { conversationId })) as string[];
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();

  const models = createModels(mongoose);
  Object.assign(mongoose.models, models);
  Message = mongoose.models.Message;

  const methods = createMessageMethods(mongoose);
  deleteMessageSubtree = methods.deleteMessageSubtree;

  await mongoose.connect(mongoUri);
  await Message.createIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Message.deleteMany({});
});

describe('deleteMessageSubtree', () => {
  it('deletes the message and every branch below it, keeping ancestors and siblings', async () => {
    await createMessage('root', null);
    await createMessage('a1', 'root');
    await createMessage('a2', 'a1');
    await createMessage('a3', 'a2');
    await createMessage('alt3', 'a2');
    await createMessage('alt2', 'a1');
    await createMessage('b1', 'root');

    const deleted = await deleteMessageSubtree({ user, conversationId, messageId: 'a1' });

    expect(deleted).toEqual(expect.arrayContaining(['a1', 'a2', 'a3', 'alt3', 'alt2']));
    expect(deleted).toHaveLength(5);
    expect(await remainingMessageIds()).toEqual(expect.arrayContaining(['root', 'b1']));
    expect(await remainingMessageIds()).toHaveLength(2);
  });

  it('deletes the entire conversation tree when the root is removed', async () => {
    await createMessage('root', null);
    await createMessage('a1', 'root');
    await createMessage('b1', 'root');
    await createMessage('a2', 'a1');

    const deleted = await deleteMessageSubtree({ user, conversationId, messageId: 'root' });

    expect(deleted).toEqual(expect.arrayContaining(['root', 'a1', 'b1', 'a2']));
    expect(await remainingMessageIds()).toHaveLength(0);
  });

  it('returns null and deletes nothing when the message belongs to another user', async () => {
    await createMessage('root', null, { user: otherUser });

    const deleted = await deleteMessageSubtree({ user, conversationId, messageId: 'root' });

    expect(deleted).toBeNull();
    expect(await remainingMessageIds()).toEqual(['root']);
  });

  it('returns null when the message belongs to another conversation', async () => {
    await createMessage('root', null, { conversationId: otherConversationId });

    const deleted = await deleteMessageSubtree({ user, conversationId, messageId: 'root' });

    expect(deleted).toBeNull();
    expect(await Message.countDocuments({ conversationId: otherConversationId })).toBe(1);
  });

  it("does not delete another user's message that hangs below a deleted one", async () => {
    await createMessage('root', null);
    await createMessage('a1', 'root');
    await createMessage('foreign', 'a1', { user: otherUser });

    const deleted = await deleteMessageSubtree({ user, conversationId, messageId: 'root' });

    expect(deleted).toEqual(expect.arrayContaining(['root', 'a1']));
    expect(deleted).not.toContain('foreign');
    expect(await remainingMessageIds()).toEqual(['foreign']);
  });

  it('terminates on a malformed parent cycle', async () => {
    await createMessage('a', 'b');
    await createMessage('b', 'a');

    const deleted = await deleteMessageSubtree({ user, conversationId, messageId: 'a' });

    expect(deleted).toEqual(expect.arrayContaining(['a', 'b']));
    expect(await remainingMessageIds()).toHaveLength(0);
  });
});
