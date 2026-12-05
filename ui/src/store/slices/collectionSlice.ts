import { StateCreator } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { addCollectionItems, removeCollectionItem } from "../../ipc/commands";
import { AppState, CollectionSlice, CollectionEntry } from "../types";

export const createCollectionSlice: StateCreator<AppState, [], [], CollectionSlice> = (set) => ({
    collections: [],

    setCollections: (list) => { set({ collections: list }); },

    loadCollections: async () => {
        const result = await invoke<CollectionEntry[]>("load_collections");
        set({ collections: result });
    },

    addToCollections: async (entry) => {
        const updated = await invoke<CollectionEntry[]>("add_collection", { entry });
        set({ collections: updated });
    },

    removeFromCollections: async (id) => {
        const updated = await invoke<CollectionEntry[]>("remove_collection", { id });
        set({ collections: updated });
    },

    addItemsToCollection: async (collectionId, items) => {
        const updated = await addCollectionItems(collectionId, items);
        set({ collections: updated });
    },

    removeItemFromCollection: async (collectionId, uri) => {
        const updated = await removeCollectionItem(collectionId, uri);
        set({ collections: updated });
    },
});
