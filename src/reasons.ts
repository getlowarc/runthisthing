// The report reasons that can't wait. Moderators get an email about these
export const urgent = ["Sexual content or a child in danger", "Threats or violence", "Self-harm or suicide"];
/** These also save a locked copy right away, in case whoever made it deletes it */
export const saved = urgent.slice(0, 2);
