/**
 * @module utils/die-faces
 * @description The faces behind an exploded die. A Roll & Keep die that explodes is one die with one total (L5R4Die,
 * module/services/dice/roll-keep-die.js), which is what the chat card shows and what keeping compares; a 3D die can
 * only show a face it has, so it needs each roll of that die on its own.
 * game-rules/26_special_dice_rules.md, p.77
 */

/**
 * A die's results with each exploded die split into the faces it rolled, in the order core's own exploding dice use:
 * every die's first roll, then every second roll, and so on. Each face but a die's last is marked exploded, and each
 * is kept or dropped as its die was, so the total of the active results stays the same.
 * @param {(import("./kept-dice.js").DieResult & {rolled?: number[]})[]} results - The term's results; `rolled` holds an
 *   exploded die's faces in order
 * @returns {object[]} New result objects
 */
export function buildFaceResults(results) {
  const dice = results.map(({ rolled, ...result }) => ({
    result,
    faces: rolled ?? [result.result]
  }));
  const rolls = Math.max(0, ...dice.map(({ faces }) => faces.length));
  return Array.from({ length: rolls }, (_, i) =>
    dice
      .filter(({ faces }) => i < faces.length)
      .map(({ result, faces }) =>
        faces.length > 1
          ? { ...result, result: faces[i], exploded: i < faces.length - 1 }
          : { ...result }
      )
  ).flat();
}
