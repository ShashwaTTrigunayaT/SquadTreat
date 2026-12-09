import type {
  HybridOption,
  SquadMember,
  TreatBrief,
  TreatEngineSnapshot,
  TreatRoom,
} from "@/types/squadtreat";
import { getRoomsCollection } from "@/lib/mongo";

type RoomListener = (room: TreatRoom) => void;

interface StoreGlobals {
  __squadtreatRooms?: Map<string, TreatRoom>;
  __squadtreatListeners?: Map<string, Set<RoomListener>>;
  __squadtreatHydration?: Promise<void>;
}

const store = globalThis as unknown as StoreGlobals;
const rooms = (store.__squadtreatRooms ??= new Map<string, TreatRoom>());
const listeners =
  (store.__squadtreatListeners ??= new Map<string, Set<RoomListener>>());

function broadcast(room: TreatRoom): void {
  const roomListeners = listeners.get(room.id);
  if (!roomListeners) return;
  for (const listener of roomListeners) {
    try {
      listener(room);
    } catch (error) {
      console.error("[squad-store] listener failed", error);
    }
  }
}

async function hydrate(): Promise<void> {
  if (store.__squadtreatHydration) return store.__squadtreatHydration;
  store.__squadtreatHydration = (async () => {
    try {
      const collection = await getRoomsCollection();
      const docs = await collection.find({}).toArray();
      for (const doc of docs) {
        const room = doc as unknown as TreatRoom;
        if (room && typeof room.id === "string") rooms.set(room.id, room);
      }
    } catch (error) {
      console.error("[squad-store] hydrate failed", error);
    }
  })();
  return store.__squadtreatHydration;
}

async function upsertRoom(room: TreatRoom): Promise<void> {
  try {
    const collection = await getRoomsCollection();
    await collection.updateOne(
      { id: room.id },
      { $set: room },
      { upsert: true }
    );
  } catch (error) {
    console.error("[squad-store] persist room failed", error);
  }
}

export interface CreateRoomInput {
  id: string;
  brief: TreatBrief;
  options: HybridOption[];
  engine: TreatEngineSnapshot;
  members: SquadMember[];
}

export async function createRoom(input: CreateRoomInput): Promise<TreatRoom> {
  await hydrate();
  const now = new Date().toISOString();
  const room: TreatRoom = {
    id: input.id,
    brief: input.brief,
    options: input.options,
    engine: input.engine,
    members: input.members,
    execution: null,
    status: "VOTING",
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
  rooms.set(room.id, room);
  await upsertRoom(room);
  return room;
}

export async function getRoom(id: string): Promise<TreatRoom | null> {
  await hydrate();
  const cached = rooms.get(id);
  if (cached) return cached;
  try {
    const collection = await getRoomsCollection();
    const doc = await collection.findOne({ id });
    if (doc) {
      const room = doc as unknown as TreatRoom;
      rooms.set(id, room);
      return room;
    }
  } catch (error) {
    console.error("[squad-store] getRoom failed", error);
  }
  return null;
}

export async function mutateRoom(
  id: string,
  mutate: (draft: TreatRoom) => void
): Promise<TreatRoom | null> {
  await hydrate();
  const current = rooms.get(id);
  if (!current) {
    // try load from db
    const loaded = await getRoom(id);
    if (!loaded) return null;
  }
  const base = rooms.get(id)!;

  const draft = structuredClone(base);
  mutate(draft);
  draft.version = base.version + 1;
  draft.updatedAt = new Date().toISOString();

  rooms.set(id, draft);
  broadcast(draft);
  await upsertRoom(draft);
  return draft;
}

export function subscribeToRoom(
  id: string,
  listener: RoomListener
): () => void {
  const roomListeners = listeners.get(id) ?? new Set<RoomListener>();
  roomListeners.add(listener);
  listeners.set(id, roomListeners);
  return () => {
    roomListeners.delete(listener);
    if (roomListeners.size === 0) listeners.delete(id);
  };
}
