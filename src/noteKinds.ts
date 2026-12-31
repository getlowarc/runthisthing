/** Every kind of notification, and what Settings calls it */
export const noteKinds = {
  comment: "Comments", reply: "Replies", answer: "Picked answers", mention: "Mentions", follow: "Follows", fork: "Forks", suggest: "Suggested changes", invite: "Program invites", owner: "Offers to be the owner",
  team: "Team invites", "team-lead": "Offers to lead a team", "team-ask": "Team requests", "team-in": "Getting into a team", switch: "Account invites", removed: "Moderators",
};
/** What can be turned off: "fork" is the bell, and "pop-fork" is it popping up. Moderators always stay in the bell, since that's how you find out why something's gone */
export const canTurnOff = Object.keys(noteKinds).flatMap(kind => kind === "removed" ? ["pop-removed"] : [kind, "pop-" + kind]);
/** Everything News says people did, and what Settings calls it */
export const newsKinds = { program: "New programs", fork: "Forks", follow: "Follows", team: "Joining teams", "team-program": "Programs added to teams" };
