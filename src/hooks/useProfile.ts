import { useSyncExternalStore } from "react";

import { getProfileState, ProfileState, subscribeProfile } from "../lib/profileStore";

/** The person's saved name and theme choice. Re-renders the screen when they change. */
export function useProfile(): ProfileState {
    return useSyncExternalStore(subscribeProfile, getProfileState, getProfileState);
}
