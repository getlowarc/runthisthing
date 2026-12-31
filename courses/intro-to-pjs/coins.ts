import { says, type Goal } from "../../src/goals.ts";

export default [
  ["Make it say how many coins you have", ran => says({ ...ran, said: ran.drewWords }, 7), `for (const name of find("number", "coins")) again({ [name]: 7 })`],
] satisfies Goal[];
