/** Every kind of notification, and what Settings calls it */
export const noteKinds = {
  comment: "Comments", reply: "Replies", follow: "Follows", fork: "Forks", suggest: "Suggested changes", invite: "Program invites", owner: "Offers to be the owner",
  team: "Team invites", "team-ask": "Team requests", "team-in": "Getting into a team", removed: "Moderators",
};
/** What can be turned off: "fork" is the bell, and "pop-fork" is it popping up. Moderators always stay in the bell, since that's how you find out why something's gone */
export const canTurnOff = Object.keys(noteKinds).flatMap(kind => kind === "removed" ? ["pop-removed"] : [kind, "pop-" + kind]);
